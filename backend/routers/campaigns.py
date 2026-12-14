"""Campaign CRUD and strategy endpoints."""
from __future__ import annotations
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from backend.database import get_db
from backend.models.campaign import Campaign, AdSet, Ad, CampaignStatus
from backend.schemas.campaign import (
    CampaignCreate, CampaignUpdate, CampaignResponse, CampaignSummary,
    AdSetCreate, AdSetResponse, AdCreate, AdResponse,
)
from backend.agent import creative_generator

router = APIRouter(prefix="/campaigns", tags=["campaigns"])


@router.post("/", response_model=CampaignResponse, status_code=201)
async def create_campaign(payload: CampaignCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    campaign = Campaign(**payload.model_dump())
    db.add(campaign)
    db.commit()
    db.refresh(campaign)

    # Auto-generate initial ad creatives in background
    background_tasks.add_task(_auto_create_initial_ads, campaign.id)
    return campaign


@router.get("/", response_model=List[CampaignSummary])
def list_campaigns(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    stmt = select(Campaign).offset(skip).limit(limit).order_by(Campaign.created_at.desc())
    campaigns = list(db.execute(stmt).scalars().all())

    summaries = []
    for c in campaigns:
        all_ads = [ad for ad_set in c.ad_sets for ad in ad_set.ads]
        total_impressions = sum(a.impressions for a in all_ads)
        total_clicks = sum(a.clicks for a in all_ads)
        total_conv = sum(a.conversions for a in all_ads)
        total_spend = sum(a.spend for a in all_ads)
        total_revenue = sum(a.revenue for a in all_ads)

        summaries.append(CampaignSummary(
            id=c.id,
            name=c.name,
            goal=c.goal,
            platform=c.platform,
            total_budget=c.total_budget,
            daily_budget=c.daily_budget,
            status=c.status,
            created_at=c.created_at,
            total_impressions=total_impressions,
            total_clicks=total_clicks,
            total_conversions=total_conv,
            total_spend=round(total_spend, 2),
            total_revenue=round(total_revenue, 2),
            overall_roas=round(total_revenue / total_spend, 2) if total_spend > 0 else 0.0,
            overall_ctr=round(total_clicks / total_impressions, 4) if total_impressions > 0 else 0.0,
            overall_cpa=round(total_spend / total_conv, 2) if total_conv > 0 else 0.0,
        ))
    return summaries


@router.get("/{campaign_id}", response_model=CampaignResponse)
def get_campaign(campaign_id: str, db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign


@router.patch("/{campaign_id}", response_model=CampaignResponse)
def update_campaign(campaign_id: str, payload: CampaignUpdate, db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(campaign, field, value)
    db.commit()
    db.refresh(campaign)
    return campaign


@router.delete("/{campaign_id}", status_code=204)
def delete_campaign(campaign_id: str, db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    db.delete(campaign)
    db.commit()


# ─── Ad Set Endpoints ─────────────────────────────────────────────────────────

@router.post("/{campaign_id}/ad-sets", response_model=AdSetResponse, status_code=201)
def create_ad_set(campaign_id: str, payload: AdSetCreate, db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    ad_set = AdSet(campaign_id=campaign_id, **payload.model_dump())
    db.add(ad_set)
    db.commit()
    db.refresh(ad_set)
    return ad_set


@router.post("/{campaign_id}/ad-sets/{ad_set_id}/ads", response_model=AdResponse, status_code=201)
def create_ad(campaign_id: str, ad_set_id: str, payload: AdCreate, db: Session = Depends(get_db)):
    ad_set = db.get(AdSet, ad_set_id)
    if not ad_set or ad_set.campaign_id != campaign_id:
        raise HTTPException(status_code=404, detail="Ad set not found")
    ad = Ad(ad_set_id=ad_set_id, **payload.model_dump())
    db.add(ad)
    db.commit()
    db.refresh(ad)
    return ad


async def _auto_create_initial_ads(campaign_id: str):
    """Background task: generate initial ad variants for a new campaign."""
    from backend.database import SessionLocal
    db = SessionLocal()
    try:
        campaign = db.get(Campaign, campaign_id)
        if not campaign:
            return

        # Create default ad set
        ad_set = AdSet(
            campaign_id=campaign_id,
            name=f"Primary Audience",
            audience_segment=campaign.target_audience,
            budget_allocated=campaign.daily_budget * 0.8,
        )
        db.add(ad_set)
        db.commit()
        db.refresh(ad_set)

        # Generate 2 initial creative variants
        variants = await creative_generator.generate_ad_variants(
            product_description=campaign.product_description,
            target_audience=campaign.target_audience,
            usp=campaign.usp,
            goal=campaign.goal,
            platform=campaign.platform,
            branding_guidelines=campaign.branding_guidelines or "",
            num_variants=2,
        )

        for v in variants:
            ad = Ad(
                ad_set_id=ad_set.id,
                name=v.get("variant_name", "Auto Ad"),
                headline=v.get("headline", ""),
                body_copy=v.get("body_copy", ""),
                cta=v.get("cta", "Learn More"),
                image_prompt=v.get("image_prompt", ""),
                budget_allocated=ad_set.budget_allocated / len(variants),
            )
            db.add(ad)

        # Update campaign status to active
        campaign.status = CampaignStatus.ACTIVE
        db.commit()
    finally:
        db.close()
