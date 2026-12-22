from functools import lru_cache
from typing import Literal
from uuid import UUID

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql://postgres:postgres@127.0.0.1:5433/habit_police"

    dev_mode: bool = False
    dev_user_id: UUID = UUID("00000000-0000-4000-8000-000000000001")
    supabase_url: str = ""
    supabase_jwt_secret: SecretStr = SecretStr("")

    llm_model: str = ""
    llm_api_key: SecretStr = Field(
        SecretStr(""), validation_alias=AliasChoices("LLM_API_KEY", "XKIRO_API_KEY")
    )
    llm_base_url: str = ""
    llm_structured_method: Literal["function_calling", "json_schema", "json_mode"] = (
        "function_calling"
    )
    llm_timeout_seconds: float = 60
    # Qwen models "think" before answering unless told not to. It adds seconds to every call.
    llm_thinking: bool = False

    ready_threshold_days: int = 3
    min_confidence: float = 0.6
    contained_after_clean_days: int = 3
    closed_after_clean_days: int = 7

    cors_origins: str = "*"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
