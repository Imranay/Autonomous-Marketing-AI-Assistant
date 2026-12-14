from __future__ import annotations
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict
from backend.models.experiment import ExperimentStatus


class ExperimentCreate(BaseModel):
    campaign_id: str
    name: str
    hypothesis: str
    metric_to_optimize: str = "ctr"
    min_impressions_required: int = 100
    ad_ids: List[str]  # exactly 2+ ads to compare


class ExperimentVariantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    experiment_id: str
    ad_id: str
    name: str
    is_control: bool
    impressions: int
    clicks: int
    conversions: int
    spend: float
    ctr: float
    cvr: float


class ExperimentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    campaign_id: str
    name: str
    hypothesis: str
    metric_to_optimize: str
    status: str
    winner_variant_id: Optional[str]
    confidence_level: Optional[float]
    p_value: Optional[float]
    min_impressions_required: int
    started_at: datetime
    completed_at: Optional[datetime]
    variants: List[ExperimentVariantResponse] = []


class ExperimentEvaluationResult(BaseModel):
    experiment_id: str
    status: str
    winner_variant_id: Optional[str]
    p_value: Optional[float]
    confidence_level: Optional[float]
    sufficient_data: bool
    message: str
