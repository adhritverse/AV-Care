"""Run local Django API server with in-memory seeded data when MongoDB Atlas URI is not set."""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
os.environ.setdefault("DJANGO_DEBUG", "True")
if not os.getenv("MONGODB_URI"):
    os.environ.setdefault("USE_MONGOMOCK", "True")

import django

django.setup()

from django.core.management import execute_from_command_line
from scripts.seed_demo_data import seed_all

if __name__ == "__main__":
    seed_result = seed_all()
    print("Local demo database seeded:", seed_result)
    execute_from_command_line(["manage.py", "runserver", "--noreload", "127.0.0.1:8000"])
