"""Settings persistence endpoint."""
from __future__ import annotations
from typing import Optional
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/settings", tags=["settings"])

# In-memory settings store (persisted to .env would require restart;
# runtime override is stored here and used next agent loop)
_runtime_overrides: dict = {}


class SettingsUpdate(BaseModel):
    llm_provider: Optional[str] = None
    llm_model: Optional[str] = None
    openai_api_key: Optional[str] = None
    gemini_api_key: Optional[str] = None
    anthropic_api_key: Optional[str] = None
    agent_loop_interval_hours: Optional[int] = None
    exploration_budget_pct: Optional[float] = None
    confidence_threshold: Optional[float] = None
    stat_significance_threshold: Optional[float] = None
    meta_access_token: Optional[str] = None
    google_ads_developer_token: Optional[str] = None
    tiktok_access_token: Optional[str] = None


@router.get("/")
def get_settings_view():
    """Return current runtime settings (keys masked for security)."""
    from backend.config import get_settings
    s = get_settings()
    return {
        "llm_provider": s.llm_provider,
        "llm_model": s.llm_model,
        "has_openai_key": bool(s.openai_api_key),
        "has_gemini_key": bool(s.gemini_api_key),
        "has_anthropic_key": bool(s.anthropic_api_key),
        "agent_loop_interval_hours": s.agent_loop_interval_hours,
        "exploration_budget_pct": s.exploration_budget_pct,
        "confidence_threshold": s.confidence_threshold,
        "stat_significance_threshold": s.stat_significance_threshold,
        "use_simulated_platform": s.use_simulated_platform,
        "has_meta_token": bool(s.meta_access_token),
        "has_google_token": bool(s.google_ads_developer_token),
        "has_tiktok_token": bool(s.tiktok_access_token),
        "runtime_overrides": list(_runtime_overrides.keys()),
    }


@router.post("/")
def update_settings(payload: SettingsUpdate):
    """
    Apply runtime settings overrides.
    Non-empty values are applied immediately via environment variables
    (persisted for the life of the process).
    """
    import os
    updates = payload.model_dump(exclude_none=True)

    field_to_env = {
        "llm_provider": "LLM_PROVIDER",
        "llm_model": "LLM_MODEL",
        "openai_api_key": "OPENAI_API_KEY",
        "gemini_api_key": "GEMINI_API_KEY",
        "anthropic_api_key": "ANTHROPIC_API_KEY",
        "meta_access_token": "META_ACCESS_TOKEN",
        "google_ads_developer_token": "GOOGLE_ADS_DEVELOPER_TOKEN",
        "tiktok_access_token": "TIKTOK_ACCESS_TOKEN",
    }

    applied = []
    for field, value in updates.items():
        if value is not None and str(value).strip():
            env_key = field_to_env.get(field)
            if env_key:
                os.environ[env_key] = str(value)
            _runtime_overrides[field] = value
            applied.append(field)

    # Clear LRU cache so next call gets updated settings
    from backend.config import get_settings
    get_settings.cache_clear()

    return {"status": "saved", "applied": applied}
