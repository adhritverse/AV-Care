"""Departments URL routes."""
from django.urls import path
from apps.departments.views import (
    DepartmentDetailView,
    DepartmentDoctorsView,
    DepartmentListCreateView,
)

urlpatterns = [
    path("departments", DepartmentListCreateView.as_view(), name="department-list-create"),
    path("departments/<str:dept_id>", DepartmentDetailView.as_view(), name="department-detail"),
    path("departments/<str:dept_id>/doctors", DepartmentDoctorsView.as_view(), name="department-doctors"),
]
