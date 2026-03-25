from pydantic_settings import BaseSettings


class PipelineSettings(BaseSettings):
    # API
    brawl_stars_api_key: str = ""

    # Infrastructure
    redis_url: str = "redis://localhost:6379"
    database_url: str = "postgresql://localhost:5432/brawliq"

    # Rate limiting
    poll_rate_limit: float = 10.0

    # Redis Streams
    consumer_group: str = "pipeline"
    stream_name: str = "matches:raw"

    # Polling
    batch_size: int = 10
    poller_concurrency: int = 5
    ingest_concurrency: int = 3

    # Database pool
    db_pool_min: int = 2
    db_pool_max: int = 10

    # Deduplication
    bloom_filter_size: int = 10_000_000
    bloom_fp_rate: float = 0.001

    # Seeding
    leaderboard_seed_regions: list[str] = ["global"]

    # Brawlify sync
    brawlify_sync_interval: int = 3600

    # Meta aggregation
    meta_aggregation_interval: int = 3600
    meta_win_rate_shift_threshold: float = 0.03
    meta_pick_rate_shift_threshold: float = 0.05
    meta_min_matches: int = 50
    meta_synergy_min_matches: int = 30

    # Environment
    environment: str = "development"

    class Config:
        env_file = ".env"


settings = PipelineSettings()
