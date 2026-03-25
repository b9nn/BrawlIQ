"""Pipeline Runner.

Orchestrates all pipeline components: scheduler, poller workers, ingest workers,
Brawlify syncer, and leaderboard seeder. Handles graceful shutdown.
"""

import asyncio
import signal

import redis.asyncio as aioredis

from .clients.brawlify import BrawlifyClient
from .clients.brawlstars import BrawlStarsClient
from .config import PipelineSettings
from .db import Database
from .dedup import MatchDeduplicator
from .ingest import IngestWorker
from .monitoring import configure_logging, get_logger, metrics
from .poller import PollerWorker
from .scheduler import PollScheduler
from .seeder import LeaderboardSeeder
from .meta_aggregator import MetaAggregator
from .sync.brawlify_syncer import BrawlifySyncer

logger = get_logger(__name__)


class PipelineRunner:
    """Orchestrates the full data collection pipeline."""

    def __init__(self, settings: PipelineSettings | None = None):
        self.settings = settings or PipelineSettings()
        self._redis: aioredis.Redis | None = None
        self._db: Database | None = None
        self._bs_client: BrawlStarsClient | None = None
        self._brawlify_client: BrawlifyClient | None = None
        self._pollers: list[PollerWorker] = []
        self._ingesters: list[IngestWorker] = []
        self._syncer: BrawlifySyncer | None = None
        self._meta_aggregator: MetaAggregator | None = None
        self._tasks: list[asyncio.Task] = []
        self._stop_event = asyncio.Event()

    async def start(self) -> None:
        """Initialize all components and start workers."""
        configure_logging(self.settings.environment)
        logger.info(
            "Starting pipeline",
            poller_concurrency=self.settings.poller_concurrency,
            ingest_concurrency=self.settings.ingest_concurrency,
        )

        # Initialize infrastructure
        self._redis = aioredis.from_url(self.settings.redis_url, decode_responses=False)
        self._db = Database(
            self.settings.database_url,
            min_size=self.settings.db_pool_min,
            max_size=self.settings.db_pool_max,
        )
        await self._db.connect()

        # Initialize clients
        self._bs_client = BrawlStarsClient(
            api_key=self.settings.brawl_stars_api_key,
            rate_limit=self.settings.poll_rate_limit,
        )
        self._brawlify_client = BrawlifyClient()

        # Initialize pipeline components
        scheduler = PollScheduler(self._redis)
        dedup = MatchDeduplicator(
            self._redis,
            bloom_size=self.settings.bloom_filter_size,
            fp_rate=self.settings.bloom_fp_rate,
        )

        # Seed if queue is empty (first run)
        queue_size = await scheduler.get_queue_size()
        if queue_size == 0:
            logger.info("Empty queue detected, running leaderboard seeder")
            seeder = LeaderboardSeeder(self._bs_client, scheduler, self._db)
            total = await seeder.seed(self.settings.leaderboard_seed_regions)
            logger.info("Seeder finished", total_players=total)

        # Start Brawlify syncer
        self._syncer = BrawlifySyncer(
            self._brawlify_client, self._db, self.settings.brawlify_sync_interval
        )
        self._tasks.append(asyncio.create_task(self._syncer.run()))

        # Start meta aggregator
        self._meta_aggregator = MetaAggregator(self._db, self._redis, self.settings)
        self._tasks.append(asyncio.create_task(self._meta_aggregator.run()))

        # Start poller workers
        for i in range(self.settings.poller_concurrency):
            worker = PollerWorker(
                bs_client=self._bs_client,
                scheduler=scheduler,
                dedup=dedup,
                redis=self._redis,
                db=self._db,
                settings=self.settings,
            )
            self._pollers.append(worker)
            self._tasks.append(asyncio.create_task(worker.run()))

        # Start ingest workers
        for i in range(self.settings.ingest_concurrency):
            worker = IngestWorker(
                redis=self._redis,
                db=self._db,
                settings=self.settings,
            )
            self._ingesters.append(worker)
            self._tasks.append(asyncio.create_task(worker.run()))

        logger.info(
            "Pipeline started",
            pollers=len(self._pollers),
            ingesters=len(self._ingesters),
        )

        # Wait for stop signal
        await self._stop_event.wait()

    async def stop(self) -> None:
        """Gracefully stop all workers."""
        logger.info("Stopping pipeline...")

        # Signal all workers to stop
        for poller in self._pollers:
            poller.stop()
        for ingester in self._ingesters:
            ingester.stop()
        if self._syncer:
            self._syncer.stop()
        if self._meta_aggregator:
            self._meta_aggregator.stop()

        # Wait for tasks to finish (with timeout)
        if self._tasks:
            done, pending = await asyncio.wait(self._tasks, timeout=10)
            for task in pending:
                task.cancel()

        # Close connections
        if self._bs_client:
            await self._bs_client.close()
        if self._brawlify_client:
            await self._brawlify_client.close()
        if self._db:
            await self._db.close()
        if self._redis:
            await self._redis.close()

        # Log final metrics
        snapshot = metrics.snapshot()
        logger.info("Pipeline stopped", metrics=snapshot)

    def _handle_signal(self) -> None:
        """Handle OS signals for graceful shutdown."""
        logger.info("Received shutdown signal")
        self._stop_event.set()


async def run_pipeline(settings: PipelineSettings | None = None) -> None:
    """Run the full pipeline with signal handling."""
    runner = PipelineRunner(settings)

    loop = asyncio.get_running_loop()

    # Register signal handlers (Unix only — on Windows, use try/except KeyboardInterrupt)
    try:
        loop.add_signal_handler(signal.SIGINT, runner._handle_signal)
        loop.add_signal_handler(signal.SIGTERM, runner._handle_signal)
    except NotImplementedError:
        # Windows doesn't support add_signal_handler
        pass

    try:
        await runner.start()
    except KeyboardInterrupt:
        pass
    finally:
        await runner.stop()


async def run_seed_only(settings: PipelineSettings | None = None) -> None:
    """Run only the leaderboard seeder, then exit."""
    settings = settings or PipelineSettings()
    configure_logging(settings.environment)

    redis = aioredis.from_url(settings.redis_url, decode_responses=False)
    db = Database(settings.database_url, min_size=settings.db_pool_min, max_size=settings.db_pool_max)
    await db.connect()
    bs_client = BrawlStarsClient(api_key=settings.brawl_stars_api_key, rate_limit=settings.poll_rate_limit)

    scheduler = PollScheduler(redis)
    seeder = LeaderboardSeeder(bs_client, scheduler, db)
    total = await seeder.seed(settings.leaderboard_seed_regions)
    logger.info("Seeding complete", total_players=total)

    await bs_client.close()
    await db.close()
    await redis.close()


async def run_sync_only(settings: PipelineSettings | None = None) -> None:
    """Run only the Brawlify sync, then exit."""
    settings = settings or PipelineSettings()
    configure_logging(settings.environment)

    db = Database(settings.database_url, min_size=settings.db_pool_min, max_size=settings.db_pool_max)
    await db.connect()
    brawlify_client = BrawlifyClient()

    syncer = BrawlifySyncer(brawlify_client, db, interval=0)
    await syncer.sync_all()

    await brawlify_client.close()
    await db.close()


async def run_meta_only(settings: PipelineSettings | None = None) -> None:
    """Run one meta aggregation cycle, then exit."""
    settings = settings or PipelineSettings()
    configure_logging(settings.environment)

    redis = aioredis.from_url(settings.redis_url, decode_responses=False)
    db = Database(settings.database_url, min_size=settings.db_pool_min, max_size=settings.db_pool_max)
    await db.connect()

    aggregator = MetaAggregator(db, redis, settings)
    await aggregator.compute_snapshot()
    logger.info("Meta aggregation complete")

    await db.close()
    await redis.close()
