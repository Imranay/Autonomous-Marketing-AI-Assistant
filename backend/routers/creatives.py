"""
Creatives router — generate, view, and manage ad copy variants.
"""
from __future__ import annotations
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from backend.database import get_db
from backend.models.campaign import Campaign, Ad, AdSet, CampaignStatus
from backend.agent import creative_generator

router = APIRouter(prefix="/creatives", tags=["creatives"])


@router.get("/ads/{campaign_id}")
def get_campaign_ads(campaign_id: str, db: Session = Depends(get_db)):
    """Get all ads for a campaign with full copy details."""
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(404, "Campaign not found")

    ads = []
    for ad_set in campaign.ad_sets:
        for ad in ad_set.ads:
            ads.append({
                "id": ad.id,
                "name": ad.name,
                "status": ad.status,
                "ad_set_name": ad_set.name,
                "headline": ad.headline,
                "body_copy": ad.body_copy,
                "cta": ad.cta,
                "image_prompt": ad.image_prompt,
                "impressions": ad.impressions,
                "clicks": ad.clicks,
                "conversions": ad.conversions,
                "spend": round(ad.spend, 2),
                "revenue": round(ad.revenue, 2),
                "ctr": round(ad.ctr, 4),
                "cvr": round(ad.cvr, 4),
                "cpa": round(ad.cpa, 2),
                "roas": round(ad.roas, 2),
                "ts_score": round(ad.ts_alpha / (ad.ts_alpha + ad.ts_beta), 3),
                "ts_alpha": ad.ts_alpha,
                "ts_beta": ad.ts_beta,
                "budget_allocated": round(ad.budget_allocated, 2),
                "created_at": ad.created_at.isoformat() if ad.created_at else None,
            })
    return ads


@router.post("/generate/{campaign_id}")
async def generate_creatives(
    campaign_id: str,
    num_variants: int = Query(default=2, ge=1, le=4),
    db: Session = Depends(get_db),
):
    """Generate new AI ad copy variants for a campaign."""
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(404, "Campaign not found")

    variants = await creative_generator.generate_ad_variants(
        product_description=campaign.product_description,
        target_audience=campaign.target_audience,
        usp=campaign.usp,
        goal=campaign.goal,
        platform=campaign.platform,
        branding_guidelines=campaign.branding_guidelines or "",
        num_variants=num_variants,
    )

    # Save variants to DB under first ad_set
    ad_set = campaign.ad_sets[0] if campaign.ad_sets else None
    if not ad_set:
        # Create a default ad set
        ad_set = AdSet(
            campaign_id=campaign.id,
            name="Auto-Generated Ad Set",
            audience_segment=campaign.target_audience,
            budget_allocated=campaign.daily_budget * 0.8,
        )
        db.add(ad_set)
        db.flush()

    saved = []
    for v in variants:
        ad = Ad(
            ad_set_id=ad_set.id,
            name=v.get("variant_name", "AI Variant"),
            headline=v.get("headline", ""),
            body_copy=v.get("body_copy", ""),
            cta=v.get("cta", "Learn More"),
            image_prompt=v.get("image_prompt", ""),
            budget_allocated=campaign.daily_budget * 0.10,
        )
        db.add(ad)
        db.flush()
        saved.append({
            "id": ad.id,
            "name": ad.name,
            "headline": ad.headline,
            "body_copy": ad.body_copy,
            "cta": ad.cta,
            "image_prompt": ad.image_prompt,
            "angle": v.get("angle", ""),
            "rationale": v.get("rationale", ""),
        })

    db.commit()
    return {"generated": len(saved), "variants": saved}


@router.delete("/ads/{ad_id}")
def delete_ad(ad_id: str, db: Session = Depends(get_db)):
    """Delete (hard delete) an ad variant."""
    ad = db.get(Ad, ad_id)
    if not ad:
        raise HTTPException(404, "Ad not found")
    db.delete(ad)
    db.commit()
    return {"status": "deleted", "ad_id": ad_id}


@router.post("/ads/{ad_id}/pause")
def pause_ad(ad_id: str, db: Session = Depends(get_db)):
    """Pause an ad variant."""
    ad = db.get(Ad, ad_id)
    if not ad:
        raise HTTPException(404, "Ad not found")
    ad.status = CampaignStatus.PAUSED
    db.commit()
    return {"status": "paused", "ad_id": ad_id}


@router.post("/ads/{ad_id}/activate")
def activate_ad(ad_id: str, db: Session = Depends(get_db)):
    """Reactivate a paused ad."""
    ad = db.get(Ad, ad_id)
    if not ad:
        raise HTTPException(404, "Ad not found")
    ad.status = CampaignStatus.ACTIVE
    db.commit()
    return {"status": "active", "ad_id": ad_id}
