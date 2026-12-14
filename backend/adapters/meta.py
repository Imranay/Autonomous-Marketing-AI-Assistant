"""Meta Ads adapter stub."""
from backend.adapters.base import PlatformAdapter
from sqlalchemy.orm import Session


class MetaAdapter(PlatformAdapter):
    def __init__(self, db: Session):
        super().__init__(db)
        from backend.config import get_settings
        settings = get_settings()
        self.access_token = settings.meta_access_token
        self.ad_account_id = settings.meta_ad_account_id

    async def get_ad_metrics(self, ad_id: str) -> dict:
        # TODO: Implement Meta Ads Insights API call
        # GET /{ad-id}/insights?fields=impressions,clicks,conversions,spend,action_values
        raise NotImplementedError("Meta Ads API integration pending credentials")

    async def push_budget_change(self, ad_id: str, new_budget: float) -> bool:
        # TODO: PATCH /{ad-id} with new budget
        raise NotImplementedError

    async def pause_ad(self, ad_id: str) -> bool:
        # TODO: POST /{ad-id} with status=PAUSED
        raise NotImplementedError

    async def create_ad(self, ad_data: dict) -> dict:
        raise NotImplementedError
