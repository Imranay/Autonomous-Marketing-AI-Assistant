from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field, ConfigDict
from backend.models.campaign import CampaignStatus, CampaignGoal, Platform, AdType


# ─── Ad Schemas ───────────────────────────────────────────────────────────────

class AdCreate(BaseModel):
    name: str
    headline: str
    body_copy: str
    cta: str
    ad_type: AdType = AdType.IMAGE
    image_prompt: Optional[str] = None
    budget_allocated: float = 0.0


class AdResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ad_set_id: str
    name: str
    headline: str
    body_copy: str
    cta: str
    ad_type: str
    image_prompt: Optional[str]
    budget_allocated: float
    status: str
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
    ts_alpha: float
    ts_beta: float
    created_at: datetime


# ─── AdSet Schemas ────────────────────────────────────────────────────────────

class AdSetCreate(BaseModel):
    name: str
    audience_segment: str
    budget_allocated: float = 0.0
    targeting_criteria: Optional[dict] = None


class AdSetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    campaign_id: str
    name: str
    audience_segment: str
    budget_allocated: float
    targeting_criteria: Optional[dict]
    status: str
    created_at: datetime
    ads: List[AdResponse] = []


# ─── Campaign Schemas ─────────────────────────────────────────────────────────

class CampaignCreate(BaseModel):
    name: str
    product_description: str
    target_audience: str
    usp: str
    pricing: str
    goal: CampaignGoal
    platform: Platform
    total_budget: float = Field(gt=0)
    daily_budget: float = Field(gt=0)
    branding_guidelines: Optional[str] = None


class CampaignUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[CampaignStatus] = None
    total_budget: Optional[float] = None
    daily_budget: Optional[float] = None
    branding_guidelines: Optional[str] = None


class CampaignResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    product_description: str
    target_audience: str
    usp: str
    pricing: str
    goal: str
    platform: str
    total_budget: float
    daily_budget: float
    status: str
    branding_guidelines: Optional[str]
    ai_strategy: Optional[dict]
    created_at: datetime
    updated_at: datetime
    ad_sets: List[AdSetResponse] = []


class CampaignSummary(BaseModel):
    """Lightweight summary for list views."""
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    goal: str
    platform: str
    total_budget: float
    daily_budget: float
    status: str
    created_at: datetime
    total_impressions: int = 0
    total_clicks: int = 0
    total_conversions: int = 0
    total_spend: float = 0.0
    total_revenue: float = 0.0
    overall_roas: float = 0.0
    overall_ctr: float = 0.0
    overall_cpa: float = 0.0
