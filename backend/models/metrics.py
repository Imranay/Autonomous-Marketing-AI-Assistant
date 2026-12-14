from __future__ import annotations
import uuid
from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, JSON, ForeignKey, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column
import enum

from backend.database import Base


class MetricPeriod(str, enum.Enum):
    HOURLY = "hourly"
    DAILY = "daily"
    WEEKLY = "weekly"


class PerformanceMetric(Base):
    """Time-series performance snapshot for any entity (campaign, ad_set, ad)."""
    __tablename__ = "performance_metrics"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)   # "campaign" | "ad_set" | "ad"
    entity_id: Mapped[str] = mapped_column(String, nullable=False)
    period: Mapped[str] = mapped_column(SAEnum(MetricPeriod), default=MetricPeriod.DAILY)
    recorded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    impressions: Mapped[int] = mapped_column(Integer, default=0)
    clicks: Mapped[int] = mapped_column(Integer, default=0)
    conversions: Mapped[int] = mapped_column(Integer, default=0)
    spend: Mapped[float] = mapped_column(Float, default=0.0)
    revenue: Mapped[float] = mapped_column(Float, default=0.0)
    ctr: Mapped[float] = mapped_column(Float, default=0.0)
    cvr: Mapped[float] = mapped_column(Float, default=0.0)
    cpc: Mapped[float] = mapped_column(Float, default=0.0)
    cpa: Mapped[float] = mapped_column(Float, default=0.0)
    roas: Mapped[float] = mapped_column(Float, default=0.0)


class AgentDecision(Base):
    """Log of every decision the AI agent makes."""
    __tablename__ = "agent_decisions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    campaign_id: Mapped[str | None] = mapped_column(String, nullable=True)
    decision_type: Mapped[str] = mapped_column(String(100), nullable=False)
    insight: Mapped[str] = mapped_column(String(2000), nullable=False)
    action: Mapped[str] = mapped_column(String(2000), nullable=False)
    expected_impact: Mapped[str] = mapped_column(String(1000), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    metrics_used: Mapped[dict] = mapped_column(JSON, default=list)
    executed: Mapped[bool] = mapped_column(default=False)
    requires_human_approval: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class CampaignPattern(Base):
    """Learned patterns from successful campaigns."""
    __tablename__ = "campaign_patterns"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    pattern_type: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(String(2000), nullable=False)
    conditions: Mapped[dict] = mapped_column(JSON, default=dict)
    outcome: Mapped[dict] = mapped_column(JSON, default=dict)
    success_rate: Mapped[float] = mapped_column(Float, default=0.0)
    times_applied: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
