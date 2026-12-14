from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict


class MetricSnapshotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    entity_type: str
    entity_id: str
    period: str
    recorded_at: datetime
    impressions: int
    clicks: int
    conversions: int
    spend: float
    revenue: float
    ctr: float
    cvr: float
    cpc: float
    cpa: float
    roas: float


class AgentDecisionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    campaign_id: Optional[str]
    decision_type: str
    insight: str
    action: str
    expected_impact: str
    confidence: float
    metrics_used: Any
    executed: bool
    requires_human_approval: bool
    created_at: datetime


class DailyInsightResponse(BaseModel):
    date: str
    total_spend: float
    total_revenue: float
    total_roas: float
    total_conversions: int
    avg_ctr: float
    avg_cpa: float
    top_performing_ad: Optional[str]
    underperforming_ads: List[str]
    agent_decisions: List[AgentDecisionResponse]
    recommendations: List[str]


class BudgetAllocationResponse(BaseModel):
    campaign_id: str
    campaign_name: str
    total_budget: float
    allocations: List[dict]
    exploration_reserve: float
