"""Analytics and reporting endpoints."""
from __future__ import annotations
from typing import List
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from backend.database import get_db
from backend.models.campaign import Campaign, CampaignStatus
from backend.models.metrics import AgentDecision, PerformanceMetric
from backend.schemas.metrics import AgentDecisionResponse, DailyInsightResponse, BudgetAllocationResponse
from backend.agent.budget_optimizer import ThompsonSamplingOptimizer

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/insights", response_model=DailyInsightResponse)
def get_daily_insights(db: Session = Depends(get_db)):
    """Generate aggregate daily insight report."""
    stmt = select(Campaign).where(Campaign.status == CampaignStatus.ACTIVE)
    campaigns = list(db.execute(stmt).scalars().all())

    all_ads = [ad for c in campaigns for ad_set in c.ad_sets for ad in ad_set.ads]

    total_spend = sum(a.spend for a in all_ads)
    total_revenue = sum(a.revenue for a in all_ads)
    total_conv = sum(a.conversions for a in all_ads)
    total_clicks = sum(a.clicks for a in all_ads)
    total_impressions = sum(a.impressions for a in all_ads)

    avg_ctr = total_clicks / total_impressions if total_impressions > 0 else 0.0
    avg_roas = total_revenue / total_spend if total_spend > 0 else 0.0
    avg_cpa = total_spend / total_conv if total_conv > 0 else 0.0

    # Top performer
    top_ad = max(all_ads, key=lambda a: a.roas, default=None)
    # Underperformers
    avg_ctr_val = avg_ctr
    underperforming = [a.name for a in all_ads if a.ctr < avg_ctr_val * 0.5 and a.impressions > 50]

    # Recent decisions
    decisions_stmt = select(AgentDecision).order_by(desc(AgentDecision.created_at)).limit(10)
    recent_decisions = list(db.execute(decisions_stmt).scalars().all())

    # Recommendations
    recs = _generate_recommendations(avg_roas, avg_ctr, avg_cpa, total_spend)

    return DailyInsightResponse(
        date=datetime.utcnow().strftime("%Y-%m-%d"),
        total_spend=round(total_spend, 2),
        total_revenue=round(total_revenue, 2),
        total_roas=round(avg_roas, 2),
        total_conversions=total_conv,
        avg_ctr=round(avg_ctr, 4),
        avg_cpa=round(avg_cpa, 2),
        top_performing_ad=top_ad.name if top_ad else None,
        underperforming_ads=underperforming[:5],
        agent_decisions=recent_decisions,
        recommendations=recs,
    )


@router.get("/decisions", response_model=List[AgentDecisionResponse])
def get_agent_decisions(
    campaign_id: str | None = None,
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
):
    stmt = select(AgentDecision).order_by(desc(AgentDecision.created_at)).limit(limit)
    if campaign_id:
        stmt = stmt.where(AgentDecision.campaign_id == campaign_id)
    return list(db.execute(stmt).scalars().all())


@router.post("/decisions/{decision_id}/approve")
def approve_decision(decision_id: str, db: Session = Depends(get_db)):
    decision = db.get(AgentDecision, decision_id)
    if not decision:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Decision not found")
    decision.executed = True
    decision.requires_human_approval = False
    db.commit()
    return {"status": "approved", "decision_id": decision_id}


@router.get("/budget-allocation/{campaign_id}", response_model=BudgetAllocationResponse)
def get_budget_allocation(campaign_id: str, db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Campaign not found")

    from backend.config import get_settings
    settings = get_settings()

    allocations = []
    exploration_reserve = campaign.daily_budget * settings.exploration_budget_pct

    for ad_set in campaign.ad_sets:
        for ad in ad_set.ads:
            allocations.append({
                "ad_id": ad.id,
                "ad_name": ad.name,
                "ad_set": ad_set.name,
                "budget": ad.budget_allocated,
                "pct_of_total": round(ad.budget_allocated / campaign.daily_budget * 100, 1) if campaign.daily_budget > 0 else 0,
                "ctr": round(ad.ctr, 4),
                "roas": round(ad.roas, 2),
                "ts_score": round(ad.ts_alpha / (ad.ts_alpha + ad.ts_beta), 3),
                "status": ad.status,
            })

    return BudgetAllocationResponse(
        campaign_id=campaign_id,
        campaign_name=campaign.name,
        total_budget=campaign.daily_budget,
        allocations=allocations,
        exploration_reserve=exploration_reserve,
    )


@router.get("/timeseries/{campaign_id}")
def get_timeseries(campaign_id: str, days: int = Query(default=7, le=90), db: Session = Depends(get_db)):
    """Return simulated time-series data for charts."""
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        from fastapi import HTTPException
        raise HTTPException(404, "Campaign not found")

    import random, math
    data = []
    base_date = datetime.utcnow() - timedelta(days=days)

    for i in range(days):
        day = base_date + timedelta(days=i)
        # Simulate growing performance over time
        growth = 1 + (i / days) * 0.3
        noise = random.gauss(1, 0.1)
        data.append({
            "date": day.strftime("%Y-%m-%d"),
            "spend": round(random.uniform(80, 150) * noise * growth, 2),
            "revenue": round(random.uniform(200, 500) * noise * growth, 2),
            "conversions": int(random.uniform(5, 25) * noise * growth),
            "clicks": int(random.uniform(100, 400) * noise * growth),
            "impressions": int(random.uniform(5000, 20000) * noise),
            "ctr": round(random.uniform(0.01, 0.05) * noise, 4),
            "roas": round(random.uniform(2, 6) * noise * growth, 2),
            "cpa": round(random.uniform(8, 35) / growth, 2),
        })
    return {"campaign_id": campaign_id, "data": data}


def _generate_recommendations(roas: float, ctr: float, cpa: float, spend: float) -> List[str]:
    recs = []
    if roas < 2:
        recs.append("🔴 ROAS below 2x — review audience targeting and creative angles immediately")
    elif roas > 4:
        recs.append("🟢 Excellent ROAS! Consider scaling budget by 20-30% to maximize returns")
    if ctr < 0.01:
        recs.append("⚠️ CTR below 1% — test new headlines and visual creatives urgently")
    if cpa > 0 and cpa > 50:
        recs.append("💡 High CPA — pause bottom performers and redirect budget to proven ads")
    if spend < 50:
        recs.append("📈 Low spend signals — increase budget or broaden audience targeting")
    if not recs:
        recs.append("✅ Performance metrics are healthy — continue current optimization strategy")
    return recs
