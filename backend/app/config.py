from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    database_url: str
    jwt_secret: str = "change-me-in-production"
    jwt_expire_minutes: int = 480
    cors_origins: str = "http://localhost:5173"
    admin_email: str = "tulasivyshnu@gmail.com"
    admin_password: str = ""
    admin_notify_email: str = ""
    brevo_api_key: str = ""
    email_from: str = ""
    email_from_name: str = "Healthy Bites"
    public_base_url: str = "http://localhost:8000"
    port: int = 8000

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def notify_email(self) -> str:
        return self.admin_notify_email or self.admin_email


@lru_cache
def get_settings() -> Settings:
    return Settings()
