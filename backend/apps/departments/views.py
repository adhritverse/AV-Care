"""Department REST views (SRS 9.6)."""
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.exceptions import NotFoundException
from core.pagination import build_pagination_meta, parse_pagination_params
from core.permissions import IsAdminOrSuperAdmin, IsSuperAdmin
from core.responses import success_response
from database.base_repository import run_parallel_reads
from apps.departments.repository import DepartmentRepository
from apps.departments.serializers import DepartmentCreateSerializer, DepartmentUpdateSerializer
from apps.departments.services import (
    create_department,
    delete_or_archive_department,
    update_department,
)
from apps.doctors.repository import DoctorRepository

_dept_repo = DepartmentRepository()
_doctor_repo = DoctorRepository()


class DepartmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdminOrSuperAdmin()]

    def get(self, request):
        page, page_size = parse_pagination_params(request.query_params)
        status_filter = request.query_params.get("status", "ACTIVE")
        search = request.query_params.get("search", "")
        results = run_parallel_reads(
            {
                "depts": lambda: _dept_repo.find_filtered(
                    search=search,
                    status_filter=status_filter,
                    page=page,
                    page_size=page_size,
                ),
                "counts": lambda: list(
                    _doctor_repo.collection.aggregate(
                        [
                            {"$match": {"status": "ACTIVE"}},
                            {"$group": {"_id": "$department_id", "count": {"$sum": 1}}},
                        ]
                    )
                ),
            }
        )
        items, total = results["depts"]
        counts_map = {str(doc["_id"]): int(doc.get("count", 0)) for doc in results["counts"]}
        for item in items:
            item["doctor_count"] = counts_map.get(item["id"], 0)
        return success_response(
            data=items,
            message="Departments retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )

    def post(self, request):
        serializer = DepartmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = create_department(request.user, serializer.validated_data)
        return success_response(
            data=created,
            message="Department created successfully",
            status_code=status.HTTP_201_CREATED,
        )


class DepartmentDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        if self.request.method == "DELETE":
            return [IsSuperAdmin()]
        return [IsAdminOrSuperAdmin()]

    def get(self, request, dept_id: str):
        dept = _dept_repo.find_by_id_or_slug(dept_id)
        if not dept:
            raise NotFoundException("Department not found.")
        dept["doctor_count"] = _doctor_repo.count({"department_id": dept["id"], "status": "ACTIVE"})
        return success_response(data=dept, message="Department retrieved successfully")

    def patch(self, request, dept_id: str):
        serializer = DepartmentUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_department(request.user, dept_id, serializer.validated_data)
        return success_response(data=updated, message="Department updated successfully")

    def delete(self, request, dept_id: str):
        result = delete_or_archive_department(request.user, dept_id)
        return success_response(data=result, message="Department retired successfully")


class DepartmentDoctorsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, dept_id: str):
        dept = _dept_repo.find_by_id_or_slug(dept_id)
        if not dept:
            raise NotFoundException("Department not found.")
        page, page_size = parse_pagination_params(request.query_params)
        items, total = _doctor_repo.find_filtered(
            department_id=dept["id"],
            status_filter="ACTIVE",
            page=page,
            page_size=page_size,
        )
        return success_response(
            data=items,
            message="Department doctors retrieved successfully",
            meta=build_pagination_meta(page, page_size, total),
        )
