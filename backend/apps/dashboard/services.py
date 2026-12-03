"""Role-scoped dashboard metrics, analytics, and reports service."""
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

from core.authentication import (
    ClerkUser,
    ROLE_DOCTOR,
    ROLE_PATIENT,
)
from core.validators import serialize_doc
from database.base_repository import run_parallel_reads
from database.connection import get_collection


def _today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _build_appointment_trends(query: dict[str, Any], days: int = 14) -> list[dict[str, Any]]:
    today = datetime.now(timezone.utc).date()
    start_date = (today - timedelta(days=days - 1)).strftime("%Y-%m-%d")
    scoped_query = {**query, "date": {"$gte": start_date}}
    appts = list(get_collection("appointments").find(scoped_query, {"date": 1, "status": 1}))

    buckets: dict[str, dict[str, int]] = {}
    for offset in range(days):
        d = (today - timedelta(days=days - 1 - offset)).strftime("%Y-%m-%d")
        buckets[d] = {"total": 0, "completed": 0, "cancelled": 0}

    for appt in appts:
        d = appt.get("date", "")
        if d in buckets:
            buckets[d]["total"] += 1
            if appt.get("status") == "COMPLETED":
                buckets[d]["completed"] += 1
            elif appt.get("status") in ("CANCELLED", "REJECTED"):
                buckets[d]["cancelled"] += 1

    return [{"date": d, **counts} for d, counts in buckets.items()]


def _fold_dashboard_aggregates(
    depts: list[dict[str, Any]],
    doctors: list[dict[str, Any]],
    appts: list[dict[str, Any]],
    days: int = 14,
) -> tuple[dict[str, int], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    today = datetime.now(timezone.utc).date()
    start_date = (today - timedelta(days=days - 1)).strftime("%Y-%m-%d")

    status_counts: dict[str, int] = defaultdict(int)
    trend_buckets: dict[str, dict[str, int]] = {
        (today - timedelta(days=days - 1 - offset)).strftime("%Y-%m-%d"): {
            "total": 0,
            "completed": 0,
            "cancelled": 0,
        }
        for offset in range(days)
    }
    dept_appt_counts: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "completed": 0, "pending": 0}
    )
    doc_appt_counts: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "completed": 0, "upcoming": 0}
    )

    for a in appts:
        st = str(a.get("status") or "")
        status_counts[st] += 1
        raw_date = a.get("date")
        d = raw_date if isinstance(raw_date, str) else ""
        if d >= start_date and d in trend_buckets:
            trend_buckets[d]["total"] += 1
            if st == "COMPLETED":
                trend_buckets[d]["completed"] += 1
            elif st in ("CANCELLED", "REJECTED"):
                trend_buckets[d]["cancelled"] += 1

        dept_id = str(a.get("department_id") or "")
        dept_appt_counts[dept_id]["total"] += 1
        if st == "COMPLETED":
            dept_appt_counts[dept_id]["completed"] += 1
        elif st in ("PENDING", "RESCHEDULE_REQUESTED"):
            dept_appt_counts[dept_id]["pending"] += 1

        doc_id = str(a.get("doctor_id") or "")
        doc_appt_counts[doc_id]["total"] += 1
        if st == "COMPLETED":
            doc_appt_counts[doc_id]["completed"] += 1
        elif st in ("APPROVED", "RESCHEDULED", "PENDING"):
            doc_appt_counts[doc_id]["upcoming"] += 1

    dept_doc_counts: dict[str, int] = defaultdict(int)
    for doc in doctors:
        dept_doc_counts[str(doc.get("department_id") or "")] += 1

    trends = [{"date": d, **counts} for d, counts in trend_buckets.items()]
    dept_perf = [
        {
            "department_id": str(d["_id"]),
            "name": d.get("name", ""),
            "slug": d.get("slug", ""),
            "doctors_count": dept_doc_counts[str(d["_id"])],
            "total_appointments": dept_appt_counts[str(d["_id"])]["total"],
            "completed_appointments": dept_appt_counts[str(d["_id"])]["completed"],
            "pending_appointments": dept_appt_counts[str(d["_id"])]["pending"],
        }
        for d in depts
    ]
    doc_act = [
        {
            "doctor_id": str(d["_id"]),
            "name": d.get("name", ""),
            "specialization": d.get("specialization", ""),
            "department_name": d.get("department_name", ""),
            **doc_appt_counts[str(d["_id"])],
        }
        for d in doctors[:25]
    ]
    return status_counts, trends, dept_perf, doc_act


def _department_performance() -> list[dict[str, Any]]:
    data = run_parallel_reads(
        {
            "depts": lambda: list(get_collection("departments").find({"status": "ACTIVE"}, {"name": 1, "slug": 1})),
            "doctors": lambda: list(get_collection("doctors").find({"status": "ACTIVE"}, {"department_id": 1})),
            "appts": lambda: list(get_collection("appointments").find({}, {"department_id": 1, "status": 1})),
        }
    )
    _, _, dept_perf, _ = _fold_dashboard_aggregates(data["depts"], data["doctors"], data["appts"])
    return dept_perf


def _doctor_activity() -> list[dict[str, Any]]:
    data = run_parallel_reads(
        {
            "doctors": lambda: list(
                get_collection("doctors")
                .find({"status": "ACTIVE"}, {"name": 1, "specialization": 1, "department_name": 1, "department_id": 1})
                .limit(25)
            ),
            "appts": lambda: list(get_collection("appointments").find({}, {"doctor_id": 1, "status": 1})),
        }
    )
    _, _, _, doc_act = _fold_dashboard_aggregates([], data["doctors"], data["appts"])
    return doc_act


def get_super_admin_dashboard() -> dict[str, Any]:
    users_col = get_collection("users")
    patients_col = get_collection("patients")
    appts_col = get_collection("appointments")
    audit_col = get_collection("audit_logs")
    depts_col = get_collection("departments")
    doctors_col = get_collection("doctors")

    results = run_parallel_reads(
        {
            "depts": lambda: list(depts_col.find({"status": "ACTIVE"}, {"name": 1, "slug": 1})),
            "doctors": lambda: list(
                doctors_col.find(
                    {"status": "ACTIVE"},
                    {"name": 1, "specialization": 1, "department_id": 1, "department_name": 1},
                ).limit(50)
            ),
            "appts": lambda: list(
                appts_col.find(
                    {},
                    {
                        "date": 1,
                        "status": 1,
                        "department_id": 1,
                        "doctor_id": 1,
                        "patient_id": 1,
                        "patient_name": 1,
                        "doctor_name": 1,
                        "department_name": 1,
                        "start_time": 1,
                        "end_time": 1,
                        "appointment_reference": 1,
                        "reason": 1,
                        "created_at": 1,
                    },
                )
            ),
            "recent_users": lambda: [
                serialize_doc(d) for d in users_col.find({}).sort("created_at", -1).limit(6)
            ],
            "recent_audit": lambda: [
                serialize_doc(d) for d in audit_col.find({}).sort("timestamp", -1).limit(8)
            ],
            "total_patients": lambda: patients_col.count_documents({}),
        }
    )

    appts_raw = results["appts"]
    status_counts, trends, dept_perf, doc_act = _fold_dashboard_aggregates(
        results["depts"], results["doctors"], appts_raw, days=14
    )
    recent_appts = [
        serialize_doc(d)
        for d in sorted(
            appts_raw,
            key=lambda a: str(a.get("created_at") or ""),
            reverse=True,
        )[:8]
    ]
    recent_users = results["recent_users"]
    total_users = (
        len(recent_users)
        if len(recent_users) < 6
        else users_col.count_documents({})
    )
    total_doctors = (
        len(doc_act)
        if len(doc_act) < 25
        else doctors_col.count_documents({"status": "ACTIVE"})
    )

    return {
        "metrics": {
            "total_patients": results["total_patients"],
            "total_doctors": total_doctors,
            "total_departments": len(dept_perf),
            "total_appointments": sum(status_counts.values()),
            "pending_appointments": status_counts["PENDING"] + status_counts["RESCHEDULE_REQUESTED"],
            "completed_appointments": status_counts["COMPLETED"],
            "cancelled_appointments": status_counts["CANCELLED"] + status_counts["REJECTED"],
            "total_users": total_users,
        },
        "appointment_trends": trends,
        "department_performance": dept_perf,
        "doctor_activity": doc_act,
        "recent_appointments": recent_appts,
        "recent_registrations": recent_users,
        "recent_activity": results["recent_audit"],
    }


def get_admin_dashboard() -> dict[str, Any]:
    today = _today_str()
    patients_col = get_collection("patients")
    appts_col = get_collection("appointments")
    depts_col = get_collection("departments")
    doctors_col = get_collection("doctors")

    results = run_parallel_reads(
        {
            "depts": lambda: list(depts_col.find({"status": "ACTIVE"}, {"name": 1, "slug": 1})),
            "doctors": lambda: list(
                doctors_col.find(
                    {"status": "ACTIVE"},
                    {"name": 1, "specialization": 1, "department_id": 1, "department_name": 1},
                ).limit(50)
            ),
            "appts": lambda: list(
                appts_col.find({}, {"date": 1, "status": 1, "department_id": 1, "doctor_id": 1})
            ),
            "todays_schedule": lambda: [
                serialize_doc(d) for d in appts_col.find({"date": today}).sort("start_time", 1).limit(15)
            ],
            "pending_requests": lambda: [
                serialize_doc(d)
                for d in appts_col.find({"status": {"$in": ["PENDING", "RESCHEDULE_REQUESTED"]}})
                .sort("created_at", -1)
                .limit(10)
            ],
            "total_patients": lambda: patients_col.count_documents({}),
        }
    )

    status_counts, trends, dept_perf, doc_act = _fold_dashboard_aggregates(
        results["depts"], results["doctors"], results["appts"], days=14
    )
    todays_schedule = results["todays_schedule"]
    total_doctors = (
        len(doc_act)
        if len(doc_act) < 25
        else doctors_col.count_documents({"status": "ACTIVE"})
    )
    todays_appointments = (
        len(todays_schedule)
        if len(todays_schedule) < 15
        else appts_col.count_documents({"date": today})
    )

    return {
        "metrics": {
            "total_patients": results["total_patients"],
            "total_doctors": total_doctors,
            "todays_appointments": todays_appointments,
            "pending_requests": status_counts["PENDING"] + status_counts["RESCHEDULE_REQUESTED"],
            "approved_appointments": status_counts["APPROVED"],
            "cancelled_appointments": status_counts["CANCELLED"] + status_counts["REJECTED"],
        },
        "todays_schedule": todays_schedule,
        "pending_requests": results["pending_requests"],
        "appointment_trends": trends,
        "department_statistics": dept_perf,
        "doctor_availability": doc_act,
    }


def get_doctor_dashboard(actor: ClerkUser) -> dict[str, Any]:
    doctor_id = actor.doctor_id or ""
    today = _today_str()
    appts_col = get_collection("appointments")
    if not doctor_id:
        return {
            "metrics": {
                "todays_appointments": 0,
                "upcoming_appointments": 0,
                "completed_appointments": 0,
                "pending_appointments": 0,
                "cancelled_appointments": 0,
                "assigned_patients": 0,
            },
            "doctor_profile": None,
            "todays_schedule": [],
            "upcoming_list": [],
            "pending_requests": [],
            "completed_list": [],
            "cancelled_list": [],
        }

    from core.validators import to_object_id

    results = run_parallel_reads(
        {
            "doctor_profile": lambda: serialize_doc(
                get_collection("doctors").find_one({"_id": to_object_id(doctor_id, "doctor_id")})
            ),
            "all_appts": lambda: list(
                appts_col.find({"doctor_id": doctor_id})
                .sort([("date", -1), ("start_time", 1)])
                .limit(200)
            ),
        }
    )

    all_appts = [serialize_doc(d) for d in results["all_appts"] if d]
    todays_schedule: list[dict[str, Any]] = []
    upcoming_list: list[dict[str, Any]] = []
    pending_requests: list[dict[str, Any]] = []
    completed_list: list[dict[str, Any]] = []
    cancelled_list: list[dict[str, Any]] = []

    today_count = 0
    upcoming_count = 0
    completed_count = 0
    pending_count = 0
    cancelled_count = 0
    assigned_patients: set[str] = set()

    for appt in all_appts:
        if not appt:
            continue
        pid = appt.get("patient_id")
        if pid:
            assigned_patients.add(pid)
        st = appt.get("status", "")
        dt = appt.get("date", "")
        if dt == today:
            today_count += 1
            todays_schedule.append(appt)
        if dt >= today and st in ("APPROVED", "RESCHEDULED"):
            upcoming_count += 1
            upcoming_list.append(appt)
        if st in ("PENDING", "RESCHEDULE_REQUESTED"):
            pending_count += 1
            pending_requests.append(appt)
        elif st == "COMPLETED":
            completed_count += 1
            completed_list.append(appt)
        elif st in ("CANCELLED", "REJECTED"):
            cancelled_count += 1
            cancelled_list.append(appt)

    todays_schedule.sort(key=lambda a: a.get("start_time", ""))
    upcoming_list.sort(key=lambda a: (a.get("date", ""), a.get("start_time", "")))
    pending_requests.sort(key=lambda a: (a.get("date", ""), a.get("start_time", "")))

    return {
        "metrics": {
            "todays_appointments": today_count,
            "upcoming_appointments": upcoming_count,
            "completed_appointments": completed_count,
            "pending_appointments": pending_count,
            "cancelled_appointments": cancelled_count,
            "assigned_patients": len(assigned_patients),
        },
        "doctor_profile": results["doctor_profile"],
        "todays_schedule": todays_schedule[:20],
        "upcoming_list": upcoming_list[:10],
        "pending_requests": pending_requests[:10],
        "completed_list": completed_list[:8],
        "cancelled_list": cancelled_list[:8],
    }


def get_patient_dashboard(actor: ClerkUser) -> dict[str, Any]:
    today = _today_str()
    patient_id = actor.patient_id or ""
    if not patient_id:
        patient = get_collection("patients").find_one({"user_id": actor.id}, {"_id": 1})
        patient_id = str(patient["_id"]) if patient else ""
    appts_col = get_collection("appointments")

    tasks: dict[str, Any] = {
        "recommended_departments": lambda: [
            serialize_doc(d) for d in get_collection("departments").find({"status": "ACTIVE"}).limit(4)
        ],
        "available_doctors": lambda: [
            serialize_doc(d) for d in get_collection("doctors").find({"status": "ACTIVE"}).limit(4)
        ],
        "unread_notifications": lambda: get_collection("notifications").count_documents(
            {"user_id": actor.id, "read": False}
        ),
    }
    if patient_id:
        tasks["patient_appts"] = lambda: list(
            appts_col.find({"patient_id": patient_id}).sort([("date", -1), ("start_time", 1)])
        )

    results = run_parallel_reads(tasks)

    if not patient_id:
        next_appt = None
        history = []
        counts = {"upcoming": 0, "pending": 0, "completed": 0, "cancelled": 0}
    else:
        all_appts = results.get("patient_appts", [])
        upcoming_candidates = [
            a
            for a in all_appts
            if a.get("date", "") >= today and a.get("status") in ("APPROVED", "RESCHEDULED", "PENDING")
        ]
        upcoming_candidates.sort(key=lambda a: (a.get("date", ""), a.get("start_time", "")))
        next_appt = serialize_doc(upcoming_candidates[0]) if upcoming_candidates else None
        history = [serialize_doc(d) for d in all_appts[:8]]
        counts = {
            "upcoming": sum(
                1 for a in all_appts if a.get("date", "") >= today and a.get("status") in ("APPROVED", "RESCHEDULED")
            ),
            "pending": sum(1 for a in all_appts if a.get("status") in ("PENDING", "RESCHEDULE_REQUESTED")),
            "completed": sum(1 for a in all_appts if a.get("status") == "COMPLETED"),
            "cancelled": sum(1 for a in all_appts if a.get("status") in ("CANCELLED", "REJECTED")),
        }

    return {
        "metrics": {
            **counts,
            "unread_notifications": results["unread_notifications"],
        },
        "next_appointment": next_appt,
        "recent_appointments": history,
        "recommended_departments": results["recommended_departments"],
        "available_doctors": results["available_doctors"],
    }


def get_appointments_summary(actor: ClerkUser) -> dict[str, Any]:
    query: dict[str, Any] = {}
    if actor.role == ROLE_DOCTOR:
        query["doctor_id"] = actor.doctor_id or "__none__"
    elif actor.role == ROLE_PATIENT:
        patient_id = actor.patient_id
        if not patient_id:
            patient = get_collection("patients").find_one({"user_id": actor.id}, {"_id": 1})
            patient_id = str(patient["_id"]) if patient else ""
        query["patient_id"] = patient_id or "__none__"

    statuses = [
        "PENDING",
        "APPROVED",
        "REJECTED",
        "RESCHEDULE_REQUESTED",
        "RESCHEDULED",
        "CANCELLED",
        "COMPLETED",
        "NO_SHOW",
    ]
    breakdown = {s: 0 for s in statuses}
    pipeline: list[dict[str, Any]] = []
    if query:
        pipeline.append({"$match": query})
    pipeline.append({"$group": {"_id": "$status", "count": {"$sum": 1}}})
    for row in get_collection("appointments").aggregate(pipeline):
        st = row.get("_id")
        if st in breakdown:
            breakdown[st] = int(row.get("count", 0))
    return {"total": sum(breakdown.values()), "by_status": breakdown}


def get_reports_overview(
    actor: ClerkUser,
    start_date: str = "",
    end_date: str = "",
    status_filter: str = "",
) -> dict[str, Any]:
    """
    Consolidated analytics & reports payload computed from a single parallel Atlas batch
    to avoid 3 separate redundant collection scans on Reports & Analytics page load.
    """
    appt_query: dict[str, Any] = {}
    if start_date:
        appt_query.setdefault("date", {})["$gte"] = start_date
    if end_date:
        appt_query.setdefault("date", {})["$lte"] = end_date
    if status_filter:
        appt_query["status"] = status_filter.upper()

    depts_col = get_collection("departments")
    doctors_col = get_collection("doctors")
    appts_col = get_collection("appointments")

    tasks: dict[str, Any] = {
        "depts": lambda: list(depts_col.find({"status": "ACTIVE"}, {"name": 1, "slug": 1})),
        "doctors": lambda: list(
            doctors_col.find(
                {"status": "ACTIVE"},
                {"name": 1, "specialization": 1, "department_id": 1, "department_name": 1},
            ).limit(50)
        ),
        "all_appts": lambda: list(
            appts_col.find(
                {},
                {
                    "department_id": 1,
                    "doctor_id": 1,
                    "status": 1,
                    "date": 1,
                    "start_time": 1,
                    "end_time": 1,
                    "appointment_reference": 1,
                    "patient_id": 1,
                    "patient_name": 1,
                    "doctor_name": 1,
                    "department_name": 1,
                },
            )
            .sort("date", -1)
            .limit(500)
        ),
    }
    if appt_query:
        tasks["filtered_appts"] = lambda: list(
            appts_col.find(appt_query).sort("date", -1).limit(500)
        )

    results = run_parallel_reads(tasks)
    all_appts = results["all_appts"]
    status_counts, _, dept_perf, doc_act = _fold_dashboard_aggregates(
        results["depts"], results["doctors"], all_appts, days=14
    )
    filtered_raw = results.get("filtered_appts", all_appts)
    rows = [doc for doc in (serialize_doc(d) for d in filtered_raw) if doc is not None]

    statuses = [
        "PENDING",
        "APPROVED",
        "REJECTED",
        "RESCHEDULE_REQUESTED",
        "RESCHEDULED",
        "CANCELLED",
        "COMPLETED",
        "NO_SHOW",
    ]
    by_status = {s: int(status_counts.get(s, 0)) for s in statuses}
    return {
        "summary": {"total": sum(by_status.values()), "by_status": by_status},
        "rows": rows,
        "doctors": doc_act,
        "departments": dept_perf,
    }
