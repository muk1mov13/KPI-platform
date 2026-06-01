from pydantic_settings import BaseSettings
from pydantic import field_validator
from typing import List, Optional


class Settings(BaseSettings):
    DATABASE_URL: str

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def fix_db_url(cls, v: str) -> str:
        # Render provides postgresql:// but asyncpg requires postgresql+asyncpg://
        if v.startswith("postgresql://"):
            return v.replace("postgresql://", "postgresql+asyncpg://", 1)
        return v
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    BACKEND_CORS_ORIGINS: List[str] = ["http://localhost:5173"]
    APP_NAME: str = "KPI Platform"

    # AI (Gemini)
    AI_PROVIDER: Optional[str] = "gemini"
    AI_API_KEY: Optional[str] = ""
    AI_BASE_URL: Optional[str] = "https://generativelanguage.googleapis.com/v1beta"
    AI_MODEL: Optional[str] = "gemini-1.5-flash"

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
