from __future__ import annotations
import sys
import io
# Force UTF-8 output on Windows to support emoji in logs
if sys.stdout.encoding != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

"""
FastAPI Application Entry Point.

Wires together: routers, database, WebSocket, scheduler, CORS.
"""
import json
import asyncio
from contextlib import asynccontextmanager
from typing import Set
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from backend.config import get_settings
from backend.database import create_all_tables
from backend.scheduler import start_scheduler, stop_scheduler
from backend.routers import campaigns, experiments, analytics, agent, creatives, settings as settings_router

settings = get_settings()

# ─── WebSocket Manager ────────────────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, data: dict):
        dead = set()
        for ws in self.active_connections:
            try:
                await ws.send_text(json.dumps(data))
            except Exception:
                dead.add(ws)
        self.active_connections -= dead


manager = ConnectionManager()


# ─── Lifespan ─────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    create_all_tables()
    await _seed_demo_data_if_empty()
    start_scheduler()
    yield
    # Shutdown
    stop_scheduler()


# ─── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Autonomous Marketing AI Agent",
    description="Production-grade autonomous marketing system with LLM reasoning, RL budget optimization, and A/B testing",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(campaigns.router)
app.include_router(experiments.router)
app.include_router(analytics.router)
app.include_router(agent.router)
app.include_router(creatives.router)
app.include_router(settings_router.router)


# ─── WebSocket ───────────────────────────────────────────────────────────────

@app.websocket("/ws/agent")
async def websocket_agent(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()  # Keep alive
    except WebSocketDisconnect:
        manager.disconnect(websocket)


# Expose broadcast function to agent router
agent.manager = manager


# ─── Root ─────────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {
        "name": "Autonomous Marketing AI Agent",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "ok"}


# ─── Demo Data Seeder ─────────────────────────────────────────────────────────

async def _seed_demo_data_if_empty():
    """Seed a demo SaaS campaign on first run so the dashboard has data."""
    from backend.database import SessionLocal
    from backend.models.campaign import Campaign, AdSet, Ad, CampaignStatus, CampaignGoal, Platform
    from sqlalchemy import select
    import random

    db = SessionLocal()
    try:
        existing = db.execute(select(Campaign)).scalars().first()
        if existing:
            return  # Already seeded

        print("[SEED] Seeding demo campaign data...")

        campaign = Campaign(
            name="SaaS Growth Spring 2025",
            product_description="AI-powered project management tool that reduces team meetings by 40% using smart automation and async workflows.",
            target_audience="SaaS startup founders and engineering managers aged 28-45",
            usp="Reduce meeting overhead by 40% with AI-powered async workflow automation",
            pricing="$29/month per team, free 14-day trial",
            goal=CampaignGoal.CONVERSIONS,
            platform=Platform.META,
            total_budget=5000.0,
            daily_budget=200.0,
            status=CampaignStatus.ACTIVE,
            branding_guidelines="Modern, professional tone. Dark navy + electric blue palette. No hustle culture messaging.",
        )
        db.add(campaign)
        db.flush()

        ad_set = AdSet(
            campaign_id=campaign.id,
            name="SaaS Founders — Primary",
            audience_segment="Startup founders, CTOs, Engineering managers with teams 5-50",
            budget_allocated=160.0,
            targeting_criteria={
                "age_range": "28-45",
                "interests": ["startup", "productivity", "SaaS", "project management"],
                "job_titles": ["Founder", "CTO", "Engineering Manager", "Head of Product"],
            },
        )
        db.add(ad_set)
        db.flush()

        # Create 4 ads with varying performance profiles
        ad_configs = [
            {
                "name": "Variant A — Curiosity Hook",
                "headline": "Why 10,000 Teams Quit Meetings",
                "body_copy": "AI automation handles status updates, standups & blockers — so your team ships 2x faster. Try free.",
                "cta": "Start Free Trial",
                "ts_alpha": 12.0, "ts_beta": 4.0,  # High performer
                "impressions": 8500, "clicks": 340, "conversions": 28, "spend": 510.0, "revenue": 2100.0,
            },
            {
                "name": "Variant B — Urgency",
                "headline": "40% Fewer Meetings. Guaranteed.",
                "body_copy": "Our AI eliminates unnecessary meetings automatically. 14-day free trial, no credit card needed.",
                "cta": "Claim My Free Trial",
                "ts_alpha": 8.0, "ts_beta": 6.0,
                "impressions": 7200, "clicks": 216, "conversions": 15, "spend": 432.0, "revenue": 1125.0,
            },
            {
                "name": "Variant C — Social Proof",
                "headline": '"Best tool we\'ve ever used" — Y Combinator W24',
                "body_copy": "★★★★★ Rated #1 for async teams. Join 10,000+ startups running leaner, shipping faster.",
                "cta": "See Why Teams Love It",
                "ts_alpha": 6.0, "ts_beta": 8.0,
                "impressions": 6100, "clicks": 122, "conversions": 8, "spend": 305.0, "revenue": 600.0,
            },
            {
                "name": "Variant D — ROI Focus",
                "headline": "Save $3,200/month in wasted meeting time",
                "body_copy": "The average 10-person team wastes 23hrs/week in unnecessary meetings. We fix that automatically.",
                "cta": "Calculate My Savings",
                "ts_alpha": 3.0, "ts_beta": 12.0,  # Low performer — will be killed
                "impressions": 4800, "clicks": 48, "conversions": 2, "spend": 240.0, "revenue": 150.0,
            },
        ]

        for cfg in ad_configs:
            ad = Ad(
                ad_set_id=ad_set.id,
                name=cfg["name"],
                headline=cfg["headline"],
                body_copy=cfg["body_copy"],
                cta=cfg["cta"],
                ts_alpha=cfg["ts_alpha"],
                ts_beta=cfg["ts_beta"],
                impressions=cfg["impressions"],
                clicks=cfg["clicks"],
                conversions=cfg["conversions"],
                spend=cfg["spend"],
                revenue=cfg["revenue"],
                budget_allocated=40.0,
                image_prompt=f"Professional dark-mode SaaS dashboard screenshot with electric blue accents, showing '{cfg['headline']}' concept",
            )
            db.add(ad)

        db.commit()
        print("[SEED] Demo campaign seeded successfully!")
    except Exception as e:
        print(f"[SEED] Warning - Demo seeding skipped: {e}")
        db.rollback()
    finally:
        db.close()
