"""Structured logging and metrics for the data pipeline."""

import logging
import sys
import time
from collections import defaultdict
from typing import Any

import structlog


def configure_logging(environment: str = "development") -> None:
    """Configure structlog for the pipeline."""
    shared_processors: list[structlog.types.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_log_level,
        structlog.stdlib.add_logger_name,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
    ]

    if environment == "production":
        renderer: structlog.types.Processor = structlog.processors.JSONRenderer()
    else:
        renderer = structlog.dev.ConsoleRenderer(colors=True)

    structlog.configure(
        processors=[
            *shared_processors,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )

    formatter = structlog.stdlib.ProcessorFormatter(
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            renderer,
        ],
    )

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(logging.INFO)


def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    """Get a structured logger by name."""
    return structlog.get_logger(name)


class Metrics:
    """Simple in-process metrics tracking.

    Tracks counters and gauges. No external dependency — just dictionaries.
    Can be replaced with Prometheus client later.
    """

    def __init__(self) -> None:
        self._counters: dict[str, int] = defaultdict(int)
        self._gauges: dict[str, float] = defaultdict(float)
        self._timings: dict[str, list[float]] = defaultdict(list)

    def increment(self, name: str, value: int = 1) -> None:
        """Increment a counter."""
        self._counters[name] += value

    def gauge(self, name: str, value: float) -> None:
        """Set a gauge value."""
        self._gauges[name] = value

    def timing(self, name: str, duration_ms: float) -> None:
        """Record a timing measurement in milliseconds."""
        self._timings[name].append(duration_ms)
        # Keep only last 1000 measurements
        if len(self._timings[name]) > 1000:
            self._timings[name] = self._timings[name][-1000:]

    def snapshot(self) -> dict[str, Any]:
        """Get a snapshot of all metrics."""
        result: dict[str, Any] = {
            "counters": dict(self._counters),
            "gauges": dict(self._gauges),
        }
        # Add timing summaries
        for name, values in self._timings.items():
            if values:
                sorted_vals = sorted(values)
                result[f"timing_{name}"] = {
                    "count": len(sorted_vals),
                    "avg_ms": sum(sorted_vals) / len(sorted_vals),
                    "p50_ms": sorted_vals[len(sorted_vals) // 2],
                    "p99_ms": sorted_vals[int(len(sorted_vals) * 0.99)],
                    "max_ms": sorted_vals[-1],
                }
        return result


class Timer:
    """Context manager for timing operations."""

    def __init__(self, metrics: Metrics, name: str):
        self._metrics = metrics
        self._name = name
        self._start: float = 0

    def __enter__(self) -> "Timer":
        self._start = time.monotonic()
        return self

    def __exit__(self, *args: Any) -> None:
        elapsed_ms = (time.monotonic() - self._start) * 1000
        self._metrics.timing(self._name, elapsed_ms)


# Global metrics instance
metrics = Metrics()
