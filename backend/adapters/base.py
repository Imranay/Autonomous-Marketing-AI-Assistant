"""
Abstract base platform adapter and factory.
"""
from __future__ import annotations
import random
import math
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session


class PlatformAdapter(ABC):
    """Abstract interface every platform adapter must implement."""

    def __init__(self, db: Session):
        self.db = db

    @abstractmethod
    async def get_ad_metrics(self, ad_id: str) -> dict:
        """Return incremental metrics since last pull: impressions, clicks, conversions, spend, revenue."""
        ...

    @abstractmethod
    async def push_budget_change(self, ad_id: str, new_budget: float) -> bool:
        """Push a new budget allocation to the platform."""
        ...

    @abstractmethod
    async def pause_ad(self, ad_id: str) -> bool:
        """Pause an ad on the platform."""
        ...

    @abstractmethod
    async def create_ad(self, ad_data: dict) -> dict:
        """Create a new ad on the platform and return the platform's ad ID."""
        ...


class SimulatedAdapter(PlatformAdapter):
    """
    Realistic data simulator. Generates metrics with:
    - Natural CTR/CVR distributions
    - Daily seasonality pattern
    - Performance tiers (top/mid/bottom performers)
    - Random noise
    """

    def __init__(self, db: Session, platform_name: str = "simulated"):
        super().__init__(db)
        self.platform_name = platform_name

    async def get_ad_metrics(self, ad_id: str) -> dict:
        from backend.models.campaign import Ad
        ad = self.db.get(Ad, ad_id)
        if not ad:
            return {}

        # Simulate hourly metrics based on ad's current performance profile
        # Ads with higher TS score get better simulated results (consistent behavior)
        ts_quality = ad.ts_alpha / (ad.ts_alpha + ad.ts_beta)

        # Hourly impressions (100–500 range with noise)
        base_impressions = int(random.gauss(250, 80))
        impressions = max(10, base_impressions)

        # Hour-of-day seasonality multiplier (peak 12-15h, off-peak 2-5h)
        hour = datetime.utcnow().hour
        seasonality = 0.6 + 0.8 * math.sin(math.pi * (hour - 6) / 18) if 6 <= hour <= 24 else 0.4

        # CTR: base 1-5%, quality-adjusted
        base_ctr = 0.01 + (ts_quality * 0.04) + random.gauss(0, 0.005)
        ctr = max(0.002, min(0.15, base_ctr * seasonality))

        clicks = int(impressions * ctr)

        # CVR: base 2-8%, quality-adjusted
        base_cvr = 0.02 + (ts_quality * 0.06) + random.gauss(0, 0.01)
        cvr = max(0.005, min(0.25, base_cvr))
        conversions = int(clicks * cvr)

        # CPC: $0.20–$3.00
        cpc = round(max(0.20, 2.50 - ts_quality * 1.80 + random.gauss(0, 0.2)), 2)
        spend = round(clicks * cpc, 2)

        # Revenue: assume avg order value $30–$150
        avg_order = random.uniform(30, 150)
        revenue = round(conversions * avg_order, 2)

        return {
            "impressions": impressions,
            "clicks": clicks,
            "conversions": conversions,
            "spend": spend,
            "revenue": revenue,
        }

    async def push_budget_change(self, ad_id: str, new_budget: float) -> bool:
        return True  # Simulated — always succeeds

    async def pause_ad(self, ad_id: str) -> bool:
        return True

    async def create_ad(self, ad_data: dict) -> dict:
        import uuid
        fake_id = str(uuid.uuid4())[:8]
        return {"platform_ad_id": f"sim_{fake_id}", "status": "active"}


def get_adapter(platform: str, db: Session) -> PlatformAdapter:
    """Factory function — returns real or simulated adapter based on credentials."""
    from backend.config import get_settings
    settings = get_settings()

    if settings.use_simulated_platform:
        return SimulatedAdapter(db, platform_name=platform)

    # Real adapters (stubbed — implement when credentials are available)
    if platform == "meta":
        from backend.adapters.meta import MetaAdapter
        return MetaAdapter(db)
    elif platform == "google":
        from backend.adapters.google import GoogleAdsAdapter
        return GoogleAdsAdapter(db)
    elif platform == "tiktok":
        from backend.adapters.tiktok import TikTokAdapter
        return TikTokAdapter(db)
    else:
        return SimulatedAdapter(db, platform_name=platform)
