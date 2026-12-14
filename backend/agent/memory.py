"""
Agent Memory — stores and retrieves learned campaign patterns.
"""
from __future__ import annotations
from datetime import datetime
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from backend.models.metrics import CampaignPattern, AgentDecision
from backend.config import get_settings

settings = get_settings()


class AgentMemory:
    def __init__(self, db: Session):
        self.db = db

    def store_decision(
        self,
        decision: dict,
        campaign_id: Optional[str] = None,
        executed: bool = False,
    ) -> AgentDecision:
        requires_human = decision.get("confidence", 100) < (settings.confidence_threshold * 100)
        record = AgentDecision(
            campaign_id=campaign_id,
            decision_type=decision.get("decision_type", "general"),
            insight=decision.get("insight", ""),
            action=decision.get("action", ""),
            expected_impact=decision.get("expected_impact", ""),
            confidence=decision.get("confidence", 0) / 100.0,
            metrics_used=decision.get("metrics_used", []),
            executed=executed and not requires_human,
            requires_human_approval=requires_human,
        )
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def store_pattern(
        self,
        pattern_type: str,
        description: str,
        conditions: dict,
        outcome: dict,
        success_rate: float,
    ) -> CampaignPattern:
        pattern = CampaignPattern(
            pattern_type=pattern_type,
            description=description,
            conditions=conditions,
            outcome=outcome,
            success_rate=success_rate,
        )
        self.db.add(pattern)
        self.db.commit()
        self.db.refresh(pattern)
        return pattern

    def get_relevant_patterns(self, context: dict, limit: int = 5) -> List[dict]:
        """Retrieve the most successful patterns relevant to current context."""
        stmt = (
            select(CampaignPattern)
            .order_by(desc(CampaignPattern.success_rate), desc(CampaignPattern.times_applied))
            .limit(limit)
        )
        patterns = self.db.execute(stmt).scalars().all()
        return [
            {
                "type": p.pattern_type,
                "description": p.description,
                "conditions": p.conditions,
                "outcome": p.outcome,
                "success_rate": p.success_rate,
                "times_applied": p.times_applied,
            }
            for p in patterns
        ]

    def get_recent_decisions(self, campaign_id: Optional[str] = None, limit: int = 20) -> List[AgentDecision]:
        stmt = select(AgentDecision).order_by(desc(AgentDecision.created_at)).limit(limit)
        if campaign_id:
            stmt = stmt.where(AgentDecision.campaign_id == campaign_id)
        return list(self.db.execute(stmt).scalars().all())

    def mark_decision_executed(self, decision_id: str) -> None:
        decision = self.db.get(AgentDecision, decision_id)
        if decision:
            decision.executed = True
            self.db.commit()

    def increment_pattern_usage(self, pattern_id: str, success: bool) -> None:
        pattern = self.db.get(CampaignPattern, pattern_id)
        if pattern:
            pattern.times_applied += 1
            # Rolling average success rate
            pattern.success_rate = (
                (pattern.success_rate * (pattern.times_applied - 1) + (1.0 if success else 0.0))
                / pattern.times_applied
            )
            self.db.commit()
