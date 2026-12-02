"""Department service logic."""
import re
from typing import Any
from core.authentication import ClerkUser
from core.exceptions import ConflictException, NotFoundException
from database.connection import get_collection
from apps.audit_logs.services import record_audit_event
from apps.departments.repository import DepartmentRepository

_repo = DepartmentRepository()


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    return slug or "department"


def create_department(actor: ClerkUser, data: dict[str, Any]) -> dict[str, Any]:
    slug = (data.get("slug") or _slugify(data["name"])).lower()
    if _repo.find_one({"slug": slug}):
        raise ConflictException("A department with this slug already exists.", code="DUPLICATE_SLUG")
    payload = {**data, "slug": slug}
    created = _repo.insert_one(payload)
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DEPARTMENT_CREATED",
        resource_type="departments",
        resource_id=created["id"],
        metadata={"slug": slug, "name": created["name"]},
    )
    return created


def update_department(actor: ClerkUser, identifier: str, updates: dict[str, Any]) -> dict[str, Any]:
    existing = _repo.find_by_id_or_slug(identifier)
    if not existing:
        raise NotFoundException("Department not found.")
    updated = _repo.update_by_id(existing["id"], updates)
    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action="DEPARTMENT_UPDATED",
        resource_type="departments",
        resource_id=existing["id"],
        metadata={"fields": list(updates.keys())},
    )
    return updated or existing


def delete_or_archive_department(actor: ClerkUser, identifier: str) -> dict[str, Any]:
    existing = _repo.find_by_id_or_slug(identifier)
    if not existing:
        raise NotFoundException("Department not found.")
    dept_id = existing["id"]
    has_doctors = get_collection("doctors").count_documents({"department_id": dept_id}) > 0
    has_appts = get_collection("appointments").count_documents({"department_id": dept_id}) > 0
    if has_doctors or has_appts:
        archived = _repo.update_by_id(dept_id, {"status": "ARCHIVED"})
        action = "DEPARTMENT_ARCHIVED"
        result = {"mode": "archived", "department": archived}
    else:
        _repo.delete_by_id(dept_id)
        action = "DEPARTMENT_DELETED"
        result = {"mode": "deleted", "id": dept_id}

    record_audit_event(
        actor_user_id=actor.id,
        actor_role=actor.role,
        action=action,
        resource_type="departments",
        resource_id=dept_id,
    )
    return result
