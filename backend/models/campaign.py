from __future__ import annotations
import uuid
from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, JSON, ForeignKey, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum

from backend.database import Base


class CampaignStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class CampaignGoal(str, enum.Enum):
    TRAFFIC = "traffic"
    CONVERSIONS = "conversions"
    AWARENESS = "awareness"
    LEADS = "leads"


class Platform(str, enum.Enum):
    META = "meta"
    GOOGLE = "google"
    TIKTOK = "tiktok"
    EMAIL = "email"


class Campaign(Base):
    __tablename__ = "campaigns"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    product_description: Mapped[str] = mapped_column(String(2000), nullable=False)
    target_audience: Mapped[str] = mapped_column(String(1000), nullable=False)
    usp: Mapped[str] = mapped_column(String(1000), nullable=False)
    pricing: Mapped[str] = mapped_column(String(255), nullable=False)
    goal: Mapped[str] = mapped_column(SAEnum(CampaignGoal), nullable=False)
    platform: Mapped[str] = mapped_column(SAEnum(Platform), nullable=False)
    total_budget: Mapped[float] = mapped_column(Float, nullable=False)
    daily_budget: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(SAEnum(CampaignStatus), default=CampaignStatus.DRAFT)
    branding_guidelines: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    ai_strategy: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    ad_sets: Mapped[list[AdSet]] = relationship("AdSet", back_populates="campaign", cascade="all, delete-orphan")


class AdSet(Base):
    __tablename__ = "ad_sets"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    campaign_id: Mapped[str] = mapped_column(String, ForeignKey("campaigns.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    audience_segment: Mapped[str] = mapped_column(String(1000), nullable=False)
    budget_allocated: Mapped[float] = mapped_column(Float, default=0.0)
    targeting_criteria: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(SAEnum(CampaignStatus), default=CampaignStatus.ACTIVE)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    campaign: Mapped[Campaign] = relationship("Campaign", back_populates="ad_sets")
    ads: Mapped[list[Ad]] = relationship("Ad", back_populates="ad_set", cascade="all, delete-orphan")


class AdType(str, enum.Enum):
    IMAGE = "image"
    VIDEO = "video"
    CAROUSEL = "carousel"
    TEXT = "text"


class Ad(Base):
    __tablename__ = "ads"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    ad_set_id: Mapped[str] = mapped_column(String, ForeignKey("ad_sets.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    headline: Mapped[str] = mapped_column(String(255), nullable=False)
    body_copy: Mapped[str] = mapped_column(String(2000), nullable=False)
    cta: Mapped[str] = mapped_column(String(100), nullable=False)
    ad_type: Mapped[str] = mapped_column(SAEnum(AdType), default=AdType.IMAGE)
    image_prompt: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    budget_allocated: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(SAEnum(CampaignStatus), default=CampaignStatus.ACTIVE)

    # Thompson Sampling beta distribution parameters
    ts_alpha: Mapped[float] = mapped_column(Float, default=1.0)  # successes + 1
    ts_beta: Mapped[float] = mapped_column(Float, default=1.0)   # failures + 1

    # Cumulative performance
    impressions: Mapped[int] = mapped_column(Integer, default=0)
    clicks: Mapped[int] = mapped_column(Integer, default=0)
    conversions: Mapped[int] = mapped_column(Integer, default=0)
    spend: Mapped[float] = mapped_column(Float, default=0.0)
    revenue: Mapped[float] = mapped_column(Float, default=0.0)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    ad_set: Mapped[AdSet] = relationship("AdSet", back_populates="ads")

    @property
    def ctr(self) -> float:
        return self.clicks / self.impressions if self.impressions > 0 else 0.0

    @property
    def cvr(self) -> float:
        return self.conversions / self.clicks if self.clicks > 0 else 0.0

    @property
    def cpc(self) -> float:
        return self.spend / self.clicks if self.clicks > 0 else 0.0

    @property
    def cpa(self) -> float:
        return self.spend / self.conversions if self.conversions > 0 else 0.0

    @property
    def roas(self) -> float:
        return self.revenue / self.spend if self.spend > 0 else 0.0
