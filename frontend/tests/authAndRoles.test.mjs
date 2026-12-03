import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const FRONTEND_SRC = path.resolve(import.meta.dirname, "..", "src");

function listSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

test("All four role namespaces exist and legacy /staff demo routes are removed", () => {
  const appDir = path.join(FRONTEND_SRC, "app");
  assert.equal(fs.existsSync(path.join(appDir, "staff")), false, "Legacy /staff route must not exist");

  const requiredPages = [
    "sign-in/[[...sign-in]]/page.tsx",
    "sign-up/[[...sign-up]]/page.tsx",
    "forgot-password/page.tsx",
    "reset-password/page.tsx",
    "dashboard/page.tsx",
    "superadmin/dashboard/page.tsx",
    "superadmin/users/page.tsx",
    "superadmin/admins/page.tsx",
    "superadmin/doctors/page.tsx",
    "superadmin/patients/page.tsx",
    "superadmin/departments/page.tsx",
    "superadmin/appointments/page.tsx",
    "superadmin/reports/page.tsx",
    "superadmin/audit-logs/page.tsx",
    "superadmin/settings/page.tsx",
    "admin/dashboard/page.tsx",
    "admin/appointments/page.tsx",
    "admin/patients/page.tsx",
    "admin/doctors/page.tsx",
    "admin/departments/page.tsx",
    "admin/schedules/page.tsx",
    "admin/reports/page.tsx",
    "admin/profile/page.tsx",
    "doctor/dashboard/page.tsx",
    "doctor/appointments/page.tsx",
    "doctor/schedule/page.tsx",
    "doctor/patients/page.tsx",
    "doctor/medical-records/page.tsx",
    "doctor/profile/page.tsx",
    "patient/dashboard/page.tsx",
    "patient/appointments/page.tsx",
    "patient/appointments/[id]/page.tsx",
    "patient/medical-records/page.tsx",
    "patient/profile/page.tsx",
    "appointments/book/page.tsx",
  ];

  for (const rel of requiredPages) {
    assert.equal(fs.existsSync(path.join(appDir, rel)), true, `Missing required page: ${rel}`);
  }
});

test("No demo artifacts, Ananya Sharma, AVC-DEMO, DemoDataProvider, or localStorage auth leakage remain in src", () => {
  const files = listSourceFiles(FRONTEND_SRC);
  const forbiddenPatterns = [
    /DemoDataProvider/,
    /demoSeed/,
    /Ananya\s+Sharma/i,
    /AVC-DEMO/i,
    /Demonstration\s+Campus/i,
    /Patient\s+Portal\s*\(Demo\)/i,
    /Switch\s+to\s+Staff\s+View/i,
    /\blocalStorage\b/,
    /CLERK_SECRET_KEY/,
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${path.relative(FRONTEND_SRC, file)}`
      );
    }
  }
});

test("Role dashboard mapping matches backend UserRole enum", () => {
  const rolesFile = fs.readFileSync(path.join(FRONTEND_SRC, "lib", "roles.ts"), "utf8");
  assert.match(rolesFile, /SUPER_ADMIN:\s*"\/superadmin\/dashboard"/);
  assert.match(rolesFile, /ADMIN:\s*"\/admin\/dashboard"/);
  assert.match(rolesFile, /DOCTOR:\s*"\/doctor\/dashboard"/);
  assert.match(rolesFile, /PATIENT:\s*"\/patient\/dashboard"/);
});

test("Middleware protects all authenticated role namespaces without blocking public /doctors", () => {
  const mw = fs.readFileSync(path.join(FRONTEND_SRC, "middleware.ts"), "utf8");
  assert.equal(mw.includes('"/doctor(.*)"'), false, "Middleware must not accidentally match public /doctors");
  for (const route of ["/dashboard/(.*)", "/superadmin/(.*)", "/admin/(.*)", "/doctor/(.*)", "/patient/(.*)", "/appointments/book"]) {
    assert.equal(mw.includes(route), true, `Middleware missing protection matcher for ${route}`);
  }
});

test("Super Admin Admin-Management uses Clerk invitation workflow without passwords", () => {
  const adminsPage = fs.readFileSync(
    path.join(FRONTEND_SRC, "app", "superadmin", "admins", "page.tsx"),
    "utf8"
  );
  assert.match(adminsPage, /inviteAdmin/);
  assert.match(adminsPage, /resendAdminInvite/);
  assert.match(adminsPage, /revokeAdminInvite/);
  assert.equal(/type=["']password["']/.test(adminsPage), false, "Admin invite UI must never collect passwords");

  const doctorsConsole = fs.readFileSync(
    path.join(FRONTEND_SRC, "features", "operations", "DoctorsConsole.tsx"),
    "utf8"
  );
  assert.match(doctorsConsole, /resendDoctorInvite/);
  assert.match(doctorsConsole, /revokeDoctorInvite/);
  assert.equal(/type=["']password["']/.test(doctorsConsole), false, "Doctor invite UI must never collect passwords");

  const signUpPage = fs.readFileSync(
    path.join(FRONTEND_SRC, "app", "sign-up", "[[...sign-up]]", "page.tsx"),
    "utf8"
  );
  assert.match(signUpPage, /__clerk_ticket/);
});

test("ScrollToTop avoids heavy framer-motion bundle in public layout", () => {
  const scrollFile = fs.readFileSync(
    path.join(FRONTEND_SRC, "components", "ScrollToTop.tsx"),
    "utf8"
  );
  assert.equal(scrollFile.includes("framer-motion"), false);
  assert.match(scrollFile, /passive:\s*true/);
});

test("Doctor portal supports confirm/reject and booking flow handles idempotency & timeout verification", () => {
  const docAppts = fs.readFileSync(
    path.join(FRONTEND_SRC, "app", "doctor", "appointments", "page.tsx"),
    "utf8"
  );
  assert.match(docAppts, /approveAppointment/);
  assert.match(docAppts, /rejectAppointment/);

  const docDash = fs.readFileSync(
    path.join(FRONTEND_SRC, "app", "doctor", "dashboard", "page.tsx"),
    "utf8"
  );
  assert.match(docDash, /approveAppointment/);
  assert.match(docDash, /rejectAppointment/);

  const bookingFlow = fs.readFileSync(
    path.join(FRONTEND_SRC, "features", "appointments", "SevenStepBookingFlow.tsx"),
    "utf8"
  );
  assert.match(bookingFlow, /idempotencyKey/);
  assert.match(bookingFlow, /lookupAppointmentByIdempotencyKey/);
  assert.match(bookingFlow, /Verifying booking status/i);

  const statusBadge = fs.readFileSync(
    path.join(FRONTEND_SRC, "components", "ui", "StatusBadge.tsx"),
    "utf8"
  );
  assert.match(statusBadge, /Pending Doctor Confirmation/);
});

test("Persistent portal layouts and consolidated reports overview are configured", () => {
  for (const rel of ["superadmin/layout.tsx", "admin/layout.tsx", "doctor/layout.tsx"]) {
    assert.equal(fs.existsSync(path.join(FRONTEND_SRC, "app", rel)), true, `Missing persistent layout: ${rel}`);
  }
  const reportsConsole = fs.readFileSync(
    path.join(FRONTEND_SRC, "features", "operations", "ReportsConsole.tsx"),
    "utf8"
  );
  assert.match(reportsConsole, /getReportsOverview/);

  const rootLayout = fs.readFileSync(path.join(FRONTEND_SRC, "app", "layout.tsx"), "utf8");
  assert.equal(rootLayout.includes("ClerkProvider"), false, "RootLayout must not nest a duplicate ClerkProvider");

  const portalShell = fs.readFileSync(path.join(FRONTEND_SRC, "components", "layout", "RolePortalShell.tsx"), "utf8");
  assert.match(portalShell, /errorUpdateCount\s*>=\s*2/);
  assert.match(portalShell, /navigator\.onLine/);
});

test("CareJourneySection preserves 5 stages, zig-zag SVG path, custom ambulance SVG, and reduced-motion support", () => {
  const homeFile = fs.readFileSync(path.join(FRONTEND_SRC, "app", "page.tsx"), "utf8");
  assert.match(homeFile, /YOUR HEALTH\. OUR PRIORITY\./);
  assert.match(homeFile, /Better Care\./);
  assert.match(homeFile, /Healthier/);
  assert.match(homeFile, /HeroHeartStethoscopeArt/);
  assert.equal(/Explore Care|Prepare for Consultation|AmbulanceIllustration/.test(homeFile), false, "Hero page must keep 5-step journey & ambulance isolated to CareJourneySection");

  const journeyFile = fs.readFileSync(
    path.join(FRONTEND_SRC, "components", "sections", "CareJourneySection.tsx"),
    "utf8"
  );
  const ambFile = fs.readFileSync(
    path.join(FRONTEND_SRC, "components", "sections", "AmbulanceIllustration.tsx"),
    "utf8"
  );
  assert.match(journeyFile, /The AV Care Journey/);
  assert.match(journeyFile, /Browse Health Packages/);
  assert.match(journeyFile, /getPointAtLength/);
  assert.match(journeyFile, /prefers-reduced-motion:\s*reduce/);
  assert.match(ambFile, /<svg[\s\S]*viewBox=/);
});

test("AuthSessionProvider enforces single-flight sync, logout cache isolation, and 401-only refresh retry", () => {
  const provider = fs.readFileSync(
    path.join(FRONTEND_SRC, "components", "providers", "AuthSessionProvider.tsx"),
    "utf8"
  );
  assert.match(provider, /TOKEN_REFRESHABLE_CODES/);
  assert.match(provider, /skipCache:\s*true/);
  assert.match(provider, /cancelQueries/);
  assert.match(provider, /query\.queryKey\[0\]\s*!==\s*"public"/);
  assert.match(provider, /candidate\.clerk_user_id\s*!==\s*userId/);
  assert.match(provider, /syncInFlightRef/);
  assert.match(provider, /authEpochRef/);

  const guard = fs.readFileSync(
    path.join(FRONTEND_SRC, "components", "auth", "RoleGuard.tsx"),
    "utf8"
  );
  assert.match(guard, /key=\{profile\.clerk_user_id\}/);
  assert.match(guard, /pageshow/);
  assert.match(guard, /isLoggingOut/);
});

test("Every authenticated TanStack useQuery key is scoped by user identity", () => {
  const files = listSourceFiles(FRONTEND_SRC);
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const matches = content.matchAll(/useQuery(?:<[^>]+>)?\(\{\s*[\r\n]+\s*queryKey:\s*\[([^\]]+)\]/g);
    for (const m of matches) {
      const keyBody = m[1];
      const trimmed = keyBody.trim();
      if (trimmed.startsWith('"public"') || trimmed.startsWith('"appointment", "availability"')) {
        continue;
      }
      assert.equal(
        /profile\?\.id|profile\?\.doctor_id|currentUser\?\.id|userId/.test(keyBody),
        true,
        `Unscoped authenticated useQuery queryKey [${keyBody}] found in ${path.relative(FRONTEND_SRC, file)}`
      );
    }
  }
});
