"""Singleton PyMongo connection manager with safe critical-index verification."""
import logging
import threading
from typing import Optional

from django.conf import settings
from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.database import Database

logger = logging.getLogger("av_care")

_lock = threading.Lock()
_client: Optional[MongoClient] = None
_indexes_initialized = False

# Collections and unique index names that MUST exist before writes can be served safely.
CRITICAL_UNIQUE_INDEXES: dict[str, str] = {
    "users": "uniq_users_clerk_user_id",
    "patients": "uniq_patients_user_id",
    "doctors": "uniq_doctors_code",
    "departments": "uniq_departments_slug",
    "appointments": "uniq_appointments_reference",
    "slot_reservations": "uniq_active_slot_key",
    "webhook_events": "uniq_webhook_event_id",
}


def get_mongo_client() -> MongoClient:
    """Return a shared, pooled MongoClient (or mongomock client when configured)."""
    global _client
    if _client is not None:
        return _client

    with _lock:
        if _client is not None:
            return _client

        use_mock = getattr(settings, "USE_MONGOMOCK", False)
        uri = getattr(settings, "MONGODB_URI", "")

        if use_mock or not uri:
            import mongomock

            logger.info("Initializing in-memory mongomock client for database operations.")
            _client = mongomock.MongoClient()
        else:
            logger.info("Initializing PyMongo client with connection pooling.")
            tls_kwargs: dict[str, object] = {}
            try:
                import certifi

                tls_kwargs["tlsCAFile"] = certifi.where()
            except ImportError:
                pass
            _client = MongoClient(
                uri,
                maxPoolSize=50,
                minPoolSize=0,
                maxIdleTimeMS=45000,
                heartbeatFrequencyMS=10000,
                serverSelectionTimeoutMS=5000,
                connectTimeoutMS=10000,
                socketTimeoutMS=10000,
                retryWrites=True,
                retryReads=True,
                **tls_kwargs,
            )
    return _client


def _all_critical_indexes_present(db: Database) -> bool:
    """Quickly verify whether all required unique indexes already exist across critical collections."""
    from concurrent.futures import ThreadPoolExecutor

    # Warm one primary socket first so Atlas TLS 1.3 handshake completes before parallel reads.
    items = list(CRITICAL_UNIQUE_INDEXES.items())
    first_col, first_idx = items[0]
    if first_idx not in db[first_col].index_information():
        return False

    def _has_idx(item: tuple[str, str]) -> bool:
        col_name, idx_name = item
        return idx_name in db[col_name].index_information()

    with ThreadPoolExecutor(max_workers=3, thread_name_prefix="avcare-idxchk") as pool:
        return all(pool.map(_has_idx, items[1:]))


def get_database() -> Database:
    """
    Return the configured application MongoDB database.
    Verifies required unique indexes synchronously once per process (~1 RTT when already
    provisioned, or runs full idempotent ensure_indexes synchronously when missing) so
    write endpoints can never execute without uniqueness guarantees.
    """
    global _indexes_initialized
    client = get_mongo_client()
    db_name = getattr(settings, "MONGODB_DATABASE", "av_care") or "av_care"
    db = client[db_name]

    if not _indexes_initialized:
        with _lock:
            if not _indexes_initialized:
                use_mock = getattr(settings, "USE_MONGOMOCK", False) or not getattr(settings, "MONGODB_URI", "")
                testing = getattr(settings, "TESTING", False)
                if use_mock or testing:
                    from database.indexes import ensure_indexes

                    ensure_indexes(db)
                    _indexes_initialized = True
                else:
                    if not _all_critical_indexes_present(db):
                        from database.indexes import ensure_indexes

                        logger.info("Missing critical MongoDB indexes detected; synchronizing indexes synchronously.")
                        ensure_indexes(db)
                    _indexes_initialized = True
    return db


def get_collection(name: str) -> Collection:
    """Return a PyMongo collection handle."""
    return get_database()[name]


def reset_client_for_tests() -> None:
    """Reset the cached client & index state (used between isolated test runs)."""
    global _client, _indexes_initialized
    with _lock:
        if _client is not None:
            try:
                _client.close()
            except Exception:
                pass
        _client = None
        _indexes_initialized = False


def check_database_health() -> tuple[bool, str]:
    """Ping MongoDB to verify connectivity."""
    try:
        client = get_mongo_client()
        if getattr(settings, "USE_MONGOMOCK", False) or not getattr(settings, "MONGODB_URI", ""):
            return True, "ok (mongomock)"
        client.admin.command("ping")
        return True, "ok"
    except Exception as exc:
        return False, f"unavailable: {type(exc).__name__}"
