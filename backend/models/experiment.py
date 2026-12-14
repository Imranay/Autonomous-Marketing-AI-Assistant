from __future__ import annotations
import uuid
from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, JSON, ForeignKey, Boolean, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum

from backend.database import Base


class ExperimentStatus(str, enum.Enum):
    RUNNING = "running"
    COMPLETED = "completed"
    PAUSED = "paused"


class Experiment(Base):
    __tablename__ = "experiments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    campaign_id: Mapped[str] = mapped_column(String, ForeignKey("campaigns.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    hypothesis: Mapped[str] = mapped_column(String(1000), nullable=False)
    metric_to_optimize: Mapped[str] = mapped_column(String(50), default="ctr")  # ctr | cvr | cpa | roas
    status: Mapped[str] = mapped_column(SAEnum(ExperimentStatus), default=ExperimentStatus.RUNNING)
    winner_variant_id: Mapped[str | None] = mapped_column(String, nullable=True)
    confidence_level: Mapped[float | None] = mapped_column(Float, nullable=True)
    p_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    min_impressions_required: Mapped[int] = mapped_column(Integer, default=100)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    variants: Mapped[list[ExperimentVariant]] = relationship(
        "ExperimentVariant", back_populates="experiment", cascade="all, delete-orphan"
    )


class ExperimentVariant(Base):
    __tablename__ = "experiment_variants"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    experiment_id: Mapped[str] = mapped_column(String, ForeignKey("experiments.id"), nullable=False)
    ad_id: Mapped[str] = mapped_column(String, ForeignKey("ads.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # "Control" | "Variant A" etc.
    is_control: Mapped[bool] = mapped_column(Boolean, default=False)
    impressions: Mapped[int] = mapped_column(Integer, default=0)
    clicks: Mapped[int] = mapped_column(Integer, default=0)
    conversions: Mapped[int] = mapped_column(Integer, default=0)
    spend: Mapped[float] = mapped_column(Float, default=0.0)

    experiment: Mapped[Experiment] = relationship("Experiment", back_populates="variants")

    @property
    def ctr(self) -> float:
        return self.clicks / self.impressions if self.impressions > 0 else 0.0

    @property
    def cvr(self) -> float:
        return self.conversions / self.clicks if self.clicks > 0 else 0.0
