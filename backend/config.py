from pydantic_settings import BaseSettings
from pydantic import Field
from functools import lru_cache


class Settings(BaseSettings):
    # LLM
    llm_provider: str = Field(default="openai", alias="LLM_PROVIDER")
    llm_model: str = Field(default="gpt-4o", alias="LLM_MODEL")
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    anthropic_api_key: str = Field(default="", alias="ANTHROPIC_API_KEY")
    ollama_base_url: str = Field(default="http://localhost:11434", alias="OLLAMA_BASE_URL")

    # Database
    database_url: str = Field(default="sqlite:///./marketing_agent.db", alias="DATABASE_URL")

    # Agent
    agent_loop_interval_hours: int = Field(default=6, alias="AGENT_LOOP_INTERVAL_HOURS")
    exploration_budget_pct: float = Field(default=0.20, alias="EXPLORATION_BUDGET_PCT")
    confidence_threshold: float = Field(default=0.70, alias="CONFIDENCE_THRESHOLD")
    stat_significance_threshold: float = Field(default=0.95, alias="STAT_SIGNIFICANCE_THRESHOLD")
    min_experiment_impressions: int = Field(default=100, alias="MIN_EXPERIMENT_IMPRESSIONS")

    # Platform
    meta_access_token: str = Field(default="", alias="META_ACCESS_TOKEN")
    meta_ad_account_id: str = Field(default="", alias="META_AD_ACCOUNT_ID")
    google_ads_developer_token: str = Field(default="", alias="GOOGLE_ADS_DEVELOPER_TOKEN")
    tiktok_access_token: str = Field(default="", alias="TIKTOK_ACCESS_TOKEN")

    # Server
    backend_host: str = Field(default="0.0.0.0", alias="BACKEND_HOST")
    backend_port: int = Field(default=8000, alias="BACKEND_PORT")
    frontend_origin: str = Field(default="http://localhost:5173", alias="FRONTEND_ORIGIN")

    @property
    def use_simulated_platform(self) -> bool:
        """Returns True when no real platform credentials are present."""
        return not any([
            self.meta_access_token,
            self.google_ads_developer_token,
            self.tiktok_access_token,
        ])

    model_config = {"env_file": ".env", "populate_by_name": True}


@lru_cache
def get_settings() -> Settings:
    return Settings()
