"""
Main Agent Orchestration Loop.

Ties together: Reasoner → Budget Optimizer → Experiment Engine → Memory.
This is the brain of the autonomous marketing system.
"""
from __future__ import annotations
import asyncio
from datetime import datetime
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.models.campaign import Campaign, Ad, CampaignStatus
from backend.models.experiment import Experiment, ExperimentStatus
from backend.models.metrics import PerformanceMetric
from backend.agent import reasoner, creative_generator
from backend.agent.budget_optimizer import ThompsonSamplingOptimizer
from backend.agent.experiment_engine import ExperimentEngine
from backend.agent.memory import AgentMemory
from backend.config import get_settings
from backend.adapters.base import get_adapter

settings = get_settings()


class AgentLoop:
    """
    The main decision loop. One loop cycle = one optimization pass.
    Can be triggered manually or via the scheduler.
    """

    def __init__(self, db: Session, broadcast_fn=None):
        self.db = db
        self.optimizer = ThompsonSamplingOptimizer(db)
        self.experiment_engine = ExperimentEngine(db)
        self.memory = AgentMemory(db)
        self.broadcast_fn = broadcast_fn  # WebSocket broadcast function

    async def run_full_loop(self, campaign_id: Optional[str] = None) -> dict:
        """
        Full autonomous optimization cycle:
        1. Collect fresh metrics from platform adapters
        2. Evaluate running experiments
        3. Run LLM reasoning
        4. Execute budget optimization
        5. Generate new creatives if needed
        6. Log all decisions
        """
        results = {
            "timestamp": datetime.utcnow().isoformat(),
            "campaigns_processed": 0,
            "decisions": [],
            "budget_changes": [],
            "experiments_evaluated": [],
            "new_creatives_generated": 0,
        }

        await self._broadcast("🤖 Agent loop starting...")

        # Get active campaigns
        stmt = select(Campaign).where(Campaign.status == CampaignStatus.ACTIVE)
        if campaign_id:
            stmt = stmt.where(Campaign.id == campaign_id)
        campaigns = list(self.db.execute(stmt).scalars().all())

        for campaign in campaigns:
            await self._broadcast(f"📊 Analyzing campaign: {campaign.name}")

            # Step 1: Collect metrics
            await self._collect_metrics(campaign)

            # Step 2: Evaluate experiments
            exp_results = await self._evaluate_experiments(campaign)
            results["experiments_evaluated"].extend(exp_results)

            # Step 3: Build context for LLM
            context = self._build_context(campaign)

            # Step 4: LLM Reasoning
            await self._broadcast(f"🧠 Running AI reasoning for {campaign.name}...")
            decision = await reasoner.reason(context)

            # Step 5: Store decision
            stored = self.memory.store_decision(decision, campaign_id=campaign.id)
            results["decisions"].append({
                "campaign": campaign.name,
                "decision": decision,
                "requires_approval": stored.requires_human_approval,
            })

            # Step 6: Execute budget optimization (always autonomous)
            if stored.confidence >= settings.confidence_threshold or \
               decision.get("decision_type") == "budget_optimization":
                await self._broadcast(f"💰 Optimizing budgets for {campaign.name}...")
                budget_changes = self.optimizer.optimize_campaign_budget(campaign)
                results["budget_changes"].extend(budget_changes)
                self.memory.mark_decision_executed(stored.id)

            # Step 7: Kill underperformers
            await self._kill_underperformers(campaign, results)

            # Step 8: Generate new creatives if needed
            if self._should_generate_creatives(campaign):
                await self._broadcast(f"✨ Generating new ad variants for {campaign.name}...")
                new_count = await self._generate_new_creatives(campaign)
                results["new_creatives_generated"] += new_count

            results["campaigns_processed"] += 1

        await self._broadcast(
            f"✅ Agent loop complete — {results['campaigns_processed']} campaigns, "
            f"{len(results['decisions'])} decisions, {results['new_creatives_generated']} new creatives"
        )
        return results

    async def _collect_metrics(self, campaign: Campaign) -> None:
        """Pull fresh metrics from platform adapter and update ad stats."""
        adapter = get_adapter(campaign.platform, self.db)
        for ad_set in campaign.ad_sets:
            for ad in ad_set.ads:
                if ad.status == CampaignStatus.ACTIVE:
                    metrics = await adapter.get_ad_metrics(ad.id)
                    if metrics:
                        # Accumulate metrics
                        ad.impressions += metrics.get("impressions", 0)
                        ad.clicks += metrics.get("clicks", 0)
                        ad.conversions += metrics.get("conversions", 0)
                        ad.spend += metrics.get("spend", 0.0)
                        ad.revenue += metrics.get("revenue", 0.0)

                        # Update Thompson Sampling
                        new_conversions = metrics.get("conversions", 0)
                        new_non_conversions = max(0, metrics.get("clicks", 0) - new_conversions)
                        self.optimizer.update_arm(ad, new_conversions, new_non_conversions)

                        # Also update experiment variants if applicable
                        await self._update_experiment_variants(ad, metrics)

        self.db.commit()

    async def _update_experiment_variants(self, ad: Ad, metrics: dict) -> None:
        """Sync fresh metrics into running experiment variants for this ad."""
        from backend.models.experiment import ExperimentVariant
        stmt = select(ExperimentVariant).where(ExperimentVariant.ad_id == ad.id)
        variants = list(self.db.execute(stmt).scalars().all())
        for v in variants:
            v.impressions += metrics.get("impressions", 0)
            v.clicks += metrics.get("clicks", 0)
            v.conversions += metrics.get("conversions", 0)
            v.spend += metrics.get("spend", 0.0)

    async def _evaluate_experiments(self, campaign: Campaign) -> List[dict]:
        """Evaluate all running experiments for this campaign."""
        stmt = (
            select(Experiment)
            .where(Experiment.campaign_id == campaign.id)
            .where(Experiment.status == ExperimentStatus.RUNNING)
        )
        experiments = list(self.db.execute(stmt).scalars().all())
        results = []
        for exp in experiments:
            result = self.experiment_engine.evaluate_experiment(exp)
            results.append(result.model_dump())
            if result.winner_variant_id:
                await self._broadcast(
                    f"🏆 Experiment '{exp.name}' winner declared! Confidence: {result.confidence_level:.1%}"
                )
        return results

    def _build_context(self, campaign: Campaign) -> dict:
        """Build comprehensive context dict for LLM reasoning."""
        all_ads = [ad for ad_set in campaign.ad_sets for ad in ad_set.ads]
        active_ads = [ad for ad in all_ads if ad.status == CampaignStatus.ACTIVE]

        avg_roas = sum(a.roas for a in active_ads) / len(active_ads) if active_ads else 0
        avg_ctr = sum(a.ctr for a in active_ads) / len(active_ads) if active_ads else 0
        avg_cpa = sum(a.cpa for a in active_ads if a.cpa > 0) / len([a for a in active_ads if a.cpa > 0]) if any(a.cpa > 0 for a in active_ads) else 0
        total_spend = sum(a.spend for a in active_ads)
        total_revenue = sum(a.revenue for a in active_ads)

        patterns = self.memory.get_relevant_patterns({})

        return {
            "campaign": {
                "id": campaign.id,
                "name": campaign.name,
                "goal": campaign.goal,
                "platform": campaign.platform,
                "total_budget": campaign.total_budget,
                "daily_budget": campaign.daily_budget,
                "product": campaign.product_description,
                "usp": campaign.usp,
            },
            "metrics": {
                "total_ads": len(all_ads),
                "active_ads": len(active_ads),
                "total_spend": round(total_spend, 2),
                "total_revenue": round(total_revenue, 2),
                "avg_roas": round(avg_roas, 2),
                "avg_ctr": round(avg_ctr, 4),
                "avg_cpa": round(avg_cpa, 2),
                "ad_breakdown": [
                    {
                        "name": ad.name,
                        "impressions": ad.impressions,
                        "ctr": round(ad.ctr, 4),
                        "cvr": round(ad.cvr, 4),
                        "cpa": round(ad.cpa, 2),
                        "roas": round(ad.roas, 2),
                        "spend": round(ad.spend, 2),
                    }
                    for ad in active_ads
                ],
            },
            "constraints": {
                "max_daily_budget": campaign.daily_budget,
                "total_budget_remaining": campaign.total_budget - total_spend,
                "exploration_budget_pct": settings.exploration_budget_pct,
            },
            "patterns": patterns,
        }

    async def _kill_underperformers(self, campaign: Campaign, results: dict) -> None:
        """Pause ads that are statistically confirmed underperformers."""
        underperformers = self.optimizer.identify_underperformers(campaign)
        for ad in underperformers:
            ad.status = CampaignStatus.PAUSED
            decision = {
                "insight": f"Ad '{ad.name}' is significantly underperforming (CTR: {ad.ctr:.2%}, CPA: ${ad.cpa:.2f})",
                "action": f"Paused ad '{ad.name}' to stop budget waste",
                "expected_impact": f"Save ~${ad.budget_allocated:.2f}/day, reallocate to top performers",
                "confidence": 85,
                "metrics_used": ["ctr", "cpa", "spend"],
                "decision_type": "kill_ad",
            }
            self.memory.store_decision(decision, campaign_id=campaign.id, executed=True)
            await self._broadcast(f"🛑 Paused underperforming ad: {ad.name}")
        self.db.commit()

    def _should_generate_creatives(self, campaign: Campaign) -> bool:
        """Determine if we need fresh creative variants."""
        active_ads = [
            ad for ad_set in campaign.ad_sets
            for ad in ad_set.ads
            if ad.status == CampaignStatus.ACTIVE
        ]
        # Generate new creatives if fewer than 2 active ads
        return len(active_ads) < 2

    async def _generate_new_creatives(self, campaign: Campaign) -> int:
        """Generate and store new ad creative variants."""
        from backend.models.campaign import Ad, AdSet
        variants = await creative_generator.generate_ad_variants(
            product_description=campaign.product_description,
            target_audience=campaign.target_audience,
            usp=campaign.usp,
            goal=campaign.goal,
            platform=campaign.platform,
            branding_guidelines=campaign.branding_guidelines or "",
            num_variants=2,
        )

        # Find or create a default ad set
        ad_set = campaign.ad_sets[0] if campaign.ad_sets else None
        if not ad_set:
            return 0

        count = 0
        for v in variants:
            new_ad = Ad(
                ad_set_id=ad_set.id,
                name=v.get("variant_name", f"Auto-Generated {count+1}"),
                headline=v.get("headline", ""),
                body_copy=v.get("body_copy", ""),
                cta=v.get("cta", "Learn More"),
                image_prompt=v.get("image_prompt", ""),
                budget_allocated=campaign.daily_budget * settings.exploration_budget_pct / 2,
            )
            self.db.add(new_ad)
            count += 1

        self.db.commit()
        return count

    async def _broadcast(self, message: str) -> None:
        """Send message to WebSocket clients."""
        if self.broadcast_fn:
            try:
                await self.broadcast_fn({"type": "agent_log", "message": message, "timestamp": datetime.utcnow().isoformat()})
            except Exception:
                pass
