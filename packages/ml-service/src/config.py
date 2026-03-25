from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    model_dir: str = "./models"
    inference_timeout_ms: int = 100
    database_url: str = "postgresql://localhost:5432/brawliq"
    redis_url: str = "redis://localhost:6379"
    s3_models_bucket: str = "brawliq-models"

    class Config:
        env_file = ".env"


settings = Settings()
