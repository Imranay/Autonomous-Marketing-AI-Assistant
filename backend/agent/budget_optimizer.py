"""
Thompson Sampling Multi-Armed Bandit Budget Optimizer.

Each ad is treated as an arm. We maintain a Beta distribution
Beta(alpha, beta) for each ad representing its conversion probability.
At optimization time we:
  1. Sample from each arm's distribution
  2. Rank ads by sample score
  3. Allocate budget proportionally (80% exploitation / 20% exploration)
"""
from __future__ import annotations
import numpy as np
from typing import List, Tuple
from sqlalchemy.orm import Session

from backend.models.campaign import Ad, AdSet, Campaign, CampaignStatus
from backend.config import get_settings

settings = get_settings()


class ThompsonSamplingOptimizer:
    def __init__(self, db: Session):
        self.db = db

    def sample_score(self, alpha: float, beta: float) -> float:
        """Draw a sample from Beta(alpha, beta)."""
        return float(np.random.beta(alpha, beta))

    def update_arm(self, ad: Ad, new_conversions: int, new_non_conversions: int) -> None:
        """Update Beta distribution parameters after observing new data."""
        ad.ts_alpha += new_conversions
        ad.ts_beta += new_non_conversions
        self.db.commit()

    def optimize_campaign_budget(self, campaign: Campaign) -> List[dict]:
        """
        Reallocate budget across all active ads in a campaign using Thompson Sampling.
        Returns a list of budget allocation decisions.
        """
        results = []
        total_budget = campaign.daily_budget
        exploration_reserve = total_budget * settings.exploration_budget_pct
        exploitation_budget = total_budget - exploration_reserve

        # Gather all active ads across all ad sets
        active_ads: List[Ad] = []
        for ad_set in campaign.ad_sets:
            if ad_set.status == CampaignStatus.ACTIVE:
                for ad in ad_set.ads:
                    if ad.status == CampaignStatus.ACTIVE:
                        active_ads.append(ad)

        if not active_ads:
            return results

        # Sample from each ad's beta distribution
        scores: List[Tuple[Ad, float]] = []
        for ad in active_ads:
            score = self.sample_score(ad.ts_alpha, ad.ts_beta)
            scores.append((ad, score))

        # Sort by score descending
        scores.sort(key=lambda x: x[1], reverse=True)

        # Softmax-weighted budget allocation for exploitation pool
        score_values = np.array([s for _, s in scores])
        # Temperature scaling to avoid winner-takes-all
        temp = 0.5
        exp_scores = np.exp(score_values / temp)
        weights = exp_scores / exp_scores.sum()

        for i, (ad, score) in enumerate(scores):
            allocated = round(float(weights[i] * exploitation_budget), 2)
            old_budget = ad.budget_allocated
            ad.budget_allocated = allocated

            results.append({
                "ad_id": ad.id,
                "ad_name": ad.name,
                "old_budget": old_budget,
                "new_budget": allocated,
                "ts_score": round(score, 4),
                "ctr": ad.ctr,
                "cvr": ad.cvr,
                "roas": ad.roas,
                "reason": self._generate_reason(ad, score, weights[i]),
            })

        # Note exploration reserve (for new creatives)
        results.append({
            "ad_id": None,
            "ad_name": "🔬 Exploration Reserve",
            "old_budget": 0,
            "new_budget": exploration_reserve,
            "ts_score": None,
            "reason": f"20% budget reserved for new creative testing",
        })

        self.db.commit()
        return results

    def identify_underperformers(self, campaign: Campaign, cpa_threshold_multiplier: float = 2.0) -> List[Ad]:
        """Identify ads performing significantly worse than campaign average."""
        all_ads = [
            ad for ad_set in campaign.ad_sets for ad in ad_set.ads
            if ad.status == CampaignStatus.ACTIVE and ad.clicks > 10
        ]
        if not all_ads:
            return []

        avg_cpa = np.mean([ad.cpa for ad in all_ads if ad.cpa > 0]) if any(a.cpa > 0 for a in all_ads) else None
        avg_ctr = np.mean([ad.ctr for ad in all_ads])

        underperformers = []
        for ad in all_ads:
            is_bad_cpa = avg_cpa and ad.cpa > avg_cpa * cpa_threshold_multiplier
            is_bad_ctr = ad.ctr < avg_ctr * 0.5 and ad.impressions > 50
            if is_bad_cpa or is_bad_ctr:
                underperformers.append(ad)

        return underperformers

    def _generate_reason(self, ad: Ad, score: float, weight: float) -> str:
        reasons = []
        if ad.roas > 3:
            reasons.append(f"high ROAS ({ad.roas:.1f}x)")
        if ad.ctr > 0.05:
            reasons.append(f"strong CTR ({ad.ctr:.1%})")
        if ad.cvr > 0.1:
            reasons.append(f"excellent CVR ({ad.cvr:.1%})")
        if not reasons:
            reasons.append(f"TS score {score:.3f} — exploring potential")
        return f"Allocated {weight:.1%} of exploitation budget — " + ", ".join(reasons)
