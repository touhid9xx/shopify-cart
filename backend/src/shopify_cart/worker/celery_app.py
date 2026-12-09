"""Celery application for background jobs (email delivery)."""

from __future__ import annotations

from celery import Celery

from shopify_cart.config import get_settings

_settings = get_settings()

celery_app = Celery(
    "shopify_cart",
    broker=_settings.redis_url,
    backend=_settings.redis_url,
    include=["shopify_cart.worker.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_always_eager=_settings.celery_task_always_eager,
    task_eager_propagates=_settings.celery_task_always_eager,
    broker_connection_retry_on_startup=True,
    # Never let a missing Redis stall an HTTP request.
    broker_connection_timeout=3,
    broker_transport_options={
        "socket_connect_timeout": 3,
        "socket_timeout": 3,
        "max_retries": 1,
    },
    result_backend_transport_options={
        "socket_connect_timeout": 3,
        "socket_timeout": 3,
    },
)
