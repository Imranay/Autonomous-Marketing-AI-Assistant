"""Experiment management endpoints."""
from __future__ import annotations
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.database import get_db
from backend.models.campaign import Ad
from backend.models.experiment import Experiment, ExperimentVariant, ExperimentStatus
from backend.schemas.experiment import ExperimentCreate, ExperimentResponse, ExperimentEvaluationResult
from backend.agent.experiment_engine import ExperimentEngine

router = APIRouter(prefix="/experiments", tags=["experiments"])


@router.post("/", response_model=ExperimentResponse, status_code=201)
def create_experiment(payload: ExperimentCreate, db: Session = Depends(get_db)):
    if len(payload.ad_ids) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 ads for an A/B test")

    # Verify all ads exist
    ads = []
    for ad_id in payload.ad_ids:
        ad = db.get(Ad, ad_id)
        if not ad:
            raise HTTPException(status_code=404, detail=f"Ad {ad_id} not found")
        ads.append(ad)

    experiment = Experiment(
        campaign_id=payload.campaign_id,
        name=payload.name,
        hypothesis=payload.hypothesis,
        metric_to_optimize=payload.metric_to_optimize,
        min_impressions_required=payload.min_impressions_required,
    )
    db.add(experiment)
    db.flush()

    for i, ad in enumerate(ads):
        variant = ExperimentVariant(
            experiment_id=experiment.id,
            ad_id=ad.id,
            name="Control" if i == 0 else f"Variant {'ABCDE'[i]}",
            is_control=(i == 0),
        )
        db.add(variant)

    db.commit()
    db.refresh(experiment)
    return experiment


@router.get("/", response_model=List[ExperimentResponse])
def list_experiments(campaign_id: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Experiment).order_by(Experiment.started_at.desc())
    if campaign_id:
        stmt = stmt.where(Experiment.campaign_id == campaign_id)
    return list(db.execute(stmt).scalars().all())


@router.get("/{experiment_id}", response_model=ExperimentResponse)
def get_experiment(experiment_id: str, db: Session = Depends(get_db)):
    exp = db.get(Experiment, experiment_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return exp


@router.post("/{experiment_id}/evaluate", response_model=ExperimentEvaluationResult)
def evaluate_experiment(experiment_id: str, db: Session = Depends(get_db)):
    exp = db.get(Experiment, experiment_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    engine = ExperimentEngine(db)
    return engine.evaluate_experiment(exp)


@router.post("/{experiment_id}/pause")
def pause_experiment(experiment_id: str, db: Session = Depends(get_db)):
    exp = db.get(Experiment, experiment_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    exp.status = ExperimentStatus.PAUSED
    db.commit()
    return {"status": "paused"}
