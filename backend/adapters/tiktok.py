"""TikTok Ads adapter stub."""
from backend.adapters.base import PlatformAdapter
from sqlalchemy.orm import Session


class TikTokAdapter(PlatformAdapter):
    def __init__(self, db: Session):
        super().__init__(db)
        from backend.config import get_settings
        settings = get_settings()
        self.access_token = settings.tiktok_access_token

    async def get_ad_metrics(self, ad_id: str) -> dict:
        # TODO: TikTok Ads API — /open_api/v1.3/report/integrated/get/
        raise NotImplementedError("TikTok Ads API integration pending credentials")

    async def push_budget_change(self, ad_id: str, new_budget: float) -> bool:
        raise NotImplementedError

    async def pause_ad(self, ad_id: str) -> bool:
        raise NotImplementedError

    async def create_ad(self, ad_data: dict) -> dict:
        raise NotImplementedError
