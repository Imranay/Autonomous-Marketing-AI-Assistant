"""
Statistical A/B Experiment Engine.

Uses:
- Chi-squared test for CTR comparison
- Z-test (proportions) for CVR comparison
- Auto-declares winner at >= 95% confidence
- Guards against premature stopping (minimum sample requirement)
"""
from __future__ import annotations
from datetime import datetime
from typing import Optional, Tuple
import numpy as np
from scipy import stats
from sqlalchemy.orm import Session

from backend.models.experiment import Experiment, ExperimentVariant, ExperimentStatus
from backend.models.campaign import Ad, CampaignStatus
from backend.schemas.experiment import ExperimentEvaluationResult
from backend.config import get_settings

settings = get_settings()


class ExperimentEngine:
    def __init__(self, db: Session):
        self.db = db

    def evaluate_experiment(self, experiment: Experiment) -> ExperimentEvaluationResult:
        """
        Statistically evaluate an experiment. Declare winner if we have
        sufficient data and p < 0.05 (95% confidence).
        """
        variants = experiment.variants
        if len(variants) < 2:
            return ExperimentEvaluationResult(
                experiment_id=experiment.id,
                status=experiment.status,
                winner_variant_id=None,
                p_value=None,
                confidence_level=None,
                sufficient_data=False,
                message="Need at least 2 variants to evaluate.",
            )

        # Check minimum sample size
        min_impressions = min(v.impressions for v in variants)
        if min_impressions < experiment.min_impressions_required:
            remaining = experiment.min_impressions_required - min_impressions
            return ExperimentEvaluationResult(
                experiment_id=experiment.id,
                status=experiment.status,
                winner_variant_id=None,
                p_value=None,
                confidence_level=None,
                sufficient_data=False,
                message=f"Need {remaining} more impressions per variant before declaring significance.",
            )

        # Select statistical test based on metric
        metric = experiment.metric_to_optimize
        if metric in ("ctr", "cvr"):
            winner_id, p_value = self._run_proportion_test(variants, metric)
        else:
            winner_id, p_value = self._run_proportion_test(variants, "ctr")  # fallback

        if p_value is None:
            return ExperimentEvaluationResult(
                experiment_id=experiment.id,
                status=experiment.status,
                winner_variant_id=None,
                p_value=None,
                confidence_level=None,
                sufficient_data=True,
                message="Could not compute statistics — check data validity.",
            )

        confidence_level = 1.0 - p_value
        significance_threshold = settings.stat_significance_threshold

        if confidence_level >= significance_threshold and winner_id:
            # Declare winner
            experiment.status = ExperimentStatus.COMPLETED
            experiment.winner_variant_id = winner_id
            experiment.confidence_level = confidence_level
            experiment.p_value = p_value
            experiment.completed_at = datetime.utcnow()
            self.db.commit()

            # Pause losing variants
            self._pause_losers(experiment, winner_id)

            return ExperimentEvaluationResult(
                experiment_id=experiment.id,
                status=ExperimentStatus.COMPLETED,
                winner_variant_id=winner_id,
                p_value=round(p_value, 4),
                confidence_level=round(confidence_level, 4),
                sufficient_data=True,
                message=f"Winner declared with {confidence_level:.1%} confidence (p={p_value:.4f}).",
            )
        else:
            return ExperimentEvaluationResult(
                experiment_id=experiment.id,
                status=experiment.status,
                winner_variant_id=None,
                p_value=round(p_value, 4) if p_value else None,
                confidence_level=round(confidence_level, 4) if confidence_level else None,
                sufficient_data=True,
                message=f"No significant winner yet. Confidence: {confidence_level:.1%} (need {significance_threshold:.0%}).",
            )

    def _run_proportion_test(
        self, variants: list[ExperimentVariant], metric: str
    ) -> Tuple[Optional[str], Optional[float]]:
        """Chi-squared test across all variants for a proportion metric."""
        if metric == "ctr":
            successes = [v.clicks for v in variants]
            trials = [v.impressions for v in variants]
        elif metric == "cvr":
            successes = [v.conversions for v in variants]
            trials = [v.clicks for v in variants]
        else:
            return None, None

        # Build contingency table
        failures = [t - s for s, t in zip(successes, trials)]
        if any(t == 0 for t in trials):
            return None, None

        table = np.array([successes, failures])
        chi2, p_value, _, _ = stats.chi2_contingency(table)

        # Find the best-performing variant
        rates = [s / t if t > 0 else 0 for s, t in zip(successes, trials)]
        best_idx = int(np.argmax(rates))
        winner_id = variants[best_idx].id if p_value < (1 - settings.stat_significance_threshold) else None

        return winner_id, float(p_value)

    def _pause_losers(self, experiment: Experiment, winner_variant_id: str) -> None:
        """Pause all losing variant ads."""
        for variant in experiment.variants:
            if variant.id != winner_variant_id:
                ad = self.db.get(Ad, variant.ad_id)
                if ad:
                    ad.status = CampaignStatus.PAUSED
        self.db.commit()

    def get_experiment_summary(self, experiment: Experiment) -> dict:
        """Get a human-readable summary of experiment state."""
        variants_data = []
        for v in experiment.variants:
            variants_data.append({
                "name": v.name,
                "is_control": v.is_control,
                "impressions": v.impressions,
                "clicks": v.clicks,
                "conversions": v.conversions,
                "ctr": round(v.ctr, 4),
                "cvr": round(v.cvr, 4),
                "is_winner": v.id == experiment.winner_variant_id,
            })
        return {
            "id": experiment.id,
            "name": experiment.name,
            "hypothesis": experiment.hypothesis,
            "status": experiment.status,
            "metric": experiment.metric_to_optimize,
            "confidence": experiment.confidence_level,
            "variants": variants_data,
        }
