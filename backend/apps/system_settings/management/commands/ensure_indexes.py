"""Idempotent Django management command to synchronize and verify all MongoDB indexes."""
from django.core.management.base import BaseCommand, CommandError

from database.connection import CRITICAL_UNIQUE_INDEXES, check_database_health, get_mongo_client
from database.indexes import COLLECTION_INDEXES, ensure_indexes
from django.conf import settings


class Command(BaseCommand):
    help = "Synchronize and verify all required MongoDB collections and unique/sort indexes."

    def handle(self, *args, **options):
        ok, status_msg = check_database_health()
        if not ok:
            raise CommandError(f"MongoDB connection failed before index synchronization: {status_msg}")

        client = get_mongo_client()
        db_name = getattr(settings, "MONGODB_DATABASE", "av_care") or "av_care"
        db = client[db_name]

        created_summary = ensure_indexes(db)
        missing_critical = []
        for col_name, idx_name in CRITICAL_UNIQUE_INDEXES.items():
            existing = db[col_name].index_information()
            if idx_name not in existing:
                missing_critical.append(f"{col_name}.{idx_name}")

        if missing_critical:
            raise CommandError(f"Critical unique indexes missing after ensure_indexes: {missing_critical}")

        self.stdout.write(
            self.style.SUCCESS(
                f"Synchronized indexes across {len(COLLECTION_INDEXES)} collections in database '{db_name}': {created_summary}"
            )
        )
