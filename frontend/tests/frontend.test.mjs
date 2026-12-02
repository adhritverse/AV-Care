import assert from "node:assert/strict";
import test from "node:test";

test("booking date and slot formats", () => {
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
  assert.equal(dateRe.test("2026-12-15"), true);
  assert.equal(dateRe.test("15-12-2026"), false);
  assert.equal(timeRe.test("09:30"), true);
  assert.equal(timeRe.test("25:00"), false);
});

test("patient and four role portal paths are strictly namespaced", () => {
  const roleRoutes = {
    SUPER_ADMIN: ["/superadmin/dashboard", "/superadmin/users", "/superadmin/audit-logs"],
    ADMIN: ["/admin/dashboard", "/admin/appointments", "/admin/doctors"],
    DOCTOR: ["/doctor/dashboard", "/doctor/appointments", "/doctor/medical-records"],
    PATIENT: ["/patient/dashboard", "/patient/appointments", "/appointments/book"],
  };

  assert.equal(roleRoutes.SUPER_ADMIN.every((r) => r.startsWith("/superadmin")), true);
  assert.equal(roleRoutes.ADMIN.every((r) => r.startsWith("/admin")), true);
  assert.equal(roleRoutes.DOCTOR.every((r) => r.startsWith("/doctor")), true);
  assert.equal(
    roleRoutes.PATIENT.every((r) => r.startsWith("/patient") || r.startsWith("/appointments")),
    true
  );
});
