"""Initialize MongoDB collections, indexes, and schema validators idempotently."""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django

django.setup()

from database.connection import get_database
from database.indexes import ensure_indexes
from database.schemas import apply_schema_validators


def main() -> None:
    db = get_database()
    indexes = ensure_indexes(db)
    validators = apply_schema_validators(db)
    print("Indexes ensured:", {k: len(v) for k, v in indexes.items()})
    print("Validators status:", validators)


if __name__ == "__main__":
    main()
