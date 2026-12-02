"""Secure CLI command to create/link the first SUPER_ADMIN via Clerk + MongoDB."""
import getpass
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from core.authentication import ROLE_SUPER_ADMIN
from core.exceptions import AppException
from database.connection import check_database_health, get_collection, get_database
from database.indexes import ensure_indexes
from integrations.clerk import (
    create_clerk_user,
    find_clerk_user_by_email,
    update_clerk_user_name,
)
from apps.accounts.repository import UserRepository
from apps.accounts.services import bootstrap_first_super_admin


class Command(BaseCommand):
    help = "Provision or link the first AV Care SUPER_ADMIN user via Clerk and MongoDB (never stores passwords in MongoDB)."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True, help="Email address of the Super Admin account.")
        parser.add_argument("--name", default="", help="Full display name for the Super Admin.")
        parser.add_argument("--phone", default="", help="Optional phone number.")
        parser.add_argument(
            "--password",
            default="",
            help="Optional Clerk password when creating a new Clerk user (prompted securely if omitted).",
        )
        parser.add_argument(
            "--link-only",
            action="store_true",
            help="Only link an already-existing Clerk account for --email; fail if none exists in Clerk.",
        )
        parser.add_argument(
            "--allow-additional",
            action="store_true",
            help="Allow creating/promoting a Super Admin even if another active Super Admin already exists.",
        )
        parser.add_argument(
            "--allow-mock",
            action="store_true",
            help="Allow execution against in-memory mongomock (only for automated tests).",
        )

    def handle(self, *args, **options):
        email = (options["email"] or "").strip().lower()
        name = (options["name"] or "").strip()
        phone = (options["phone"] or "").strip()
        password = options["password"] or ""
        link_only = bool(options["link_only"])
        allow_additional = bool(options["allow_additional"])
        allow_mock = bool(options["allow_mock"])

        if "@" not in email:
            raise CommandError("A valid --email address is required.")

        if not getattr(settings, "MONGODB_URI", "") and not allow_mock:
            raise CommandError(
                "MONGODB_URI is not configured in backend/.env. Refusing to create Super Admin in volatile memory."
            )

        db_ok, db_msg = check_database_health()
        if not db_ok:
            raise CommandError(f"MongoDB connection failed: {db_msg}")

        ensure_indexes(get_database())
        existing_active_supers = list(
            get_collection("users").find({"role": ROLE_SUPER_ADMIN, "status": "ACTIVE"})
        )

        try:
            clerk_user = find_clerk_user_by_email(email)
            if clerk_user:
                clerk_user_id = clerk_user["id"]
                if existing_active_supers and not allow_additional:
                    if not any(u.get("clerk_user_id") == clerk_user_id for u in existing_active_supers):
                        raise CommandError(
                            "An active SUPER_ADMIN already exists. Refusing to bootstrap another without --allow-additional."
                        )
                existing_first = (clerk_user.get("first_name") or "").strip()
                existing_last = (clerk_user.get("last_name") or "").strip()
                existing_full = f"{existing_first} {existing_last}".strip()
                existing_username = (clerk_user.get("username") or "").strip()
                existing_mongo = UserRepository().find_by_clerk_id(clerk_user_id)
                existing_mongo_name = (existing_mongo.get("name") or "").strip() if existing_mongo else ""
                resolved_name = (
                    name
                    or existing_full
                    or existing_username
                    or existing_mongo_name
                    or "AV Care Super Admin"
                )

                if name and not existing_full:
                    parts = name.split(" ", 1)
                    update_clerk_user_name(
                        clerk_user_id,
                        parts[0],
                        parts[1] if len(parts) > 1 else "",
                    )
                self.stdout.write(self.style.NOTICE(f"Linked existing Clerk account: {clerk_user_id}"))
            else:
                if existing_active_supers and not allow_additional:
                    raise CommandError(
                        "An active SUPER_ADMIN already exists. Refusing to create a new Super Admin without --allow-additional."
                    )
                if link_only:
                    raise CommandError(
                        f"No Clerk account exists for {email}. Remove --link-only or sign up in Clerk first."
                    )

                resolved_name = name or input("Super Admin Full Name: ").strip()
                if not resolved_name:
                    raise CommandError("Full name is required.")

                if not password:
                    password = getpass.getpass("Clerk Password (min 8 chars, managed only by Clerk): ")
                    confirm = getpass.getpass("Confirm Clerk Password: ")
                    if password != confirm:
                        raise CommandError("Passwords did not match.")

                parts = resolved_name.split(" ", 1)
                created_clerk = create_clerk_user(
                    email=email,
                    first_name=parts[0],
                    last_name=parts[1] if len(parts) > 1 else "",
                    password=password,
                )
                clerk_user_id = created_clerk["id"]
                self.stdout.write(self.style.SUCCESS(f"Created new Clerk account: {clerk_user_id}"))

            user_doc = bootstrap_first_super_admin(
                clerk_user_id=clerk_user_id,
                email=email,
                name=resolved_name,
                phone=phone,
                allow_additional=allow_additional,
            )
        except AppException as exc:
            raise CommandError(exc.message) from exc

        self.stdout.write(
            self.style.SUCCESS(
                f"Super Admin provisioned in MongoDB `users`:\n"
                f"  id:            {user_doc['id']}\n"
                f"  clerk_user_id: {user_doc['clerk_user_id']}\n"
                f"  email:         {user_doc['email']}\n"
                f"  name:          {user_doc['name']}\n"
                f"  role:          {user_doc['role']}\n"
                f"  status:        {user_doc['status']}\n"
                f"  password_in_db: None (managed strictly by Clerk)"
            )
        )
