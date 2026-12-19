import { describe, expect, it } from "vitest";
import {
  companySettingsSchema,
  departmentSchema,
  employeeCreateSchema,
  loginSchema,
} from "@/lib/validations/schemas";

describe("Validation schemas", () => {
  it("validates login credentials", () => {
    expect(
      loginSchema.safeParse({
        email: "aarav@undergradsmedia.com",
        password: "UnderGrads@2026",
      }).success
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: "not-an-email",
        password: "123",
      }).success
    ).toBe(false);
  });

  it("validates employee creation payload", () => {
    const valid = employeeCreateSchema.safeParse({
      employee_code: "UG-020",
      full_name: "Neha Kapoor",
      work_email: "neha@undergradsmedia.com",
      designation: "UI Designer",
      department_id: "dept-dsn",
      joining_date: "2026-12-12",
      employment_type: "full_time",
      employment_status: "active",
      role_id: "role-associate",
    });
    expect(valid.success).toBe(true);
  });

  it("uppercases department code automatically", () => {
    const parsed = departmentSchema.parse({
      name: "Creative Ops",
      code: "ops",
    });
    expect(parsed.code).toBe("OPS");
  });

  it("validates company settings with Asia/Kolkata timezone", () => {
    const valid = companySettingsSchema.safeParse({
      name: "UnderGrads Media",
      email: "hello@undergradsmedia.com",
      website_url: "https://undergradsmedia.com",
      timezone: "Asia/Kolkata",
      date_format: "dd MMM yyyy",
      time_format: "12h",
      default_theme: "system",
      notify_on_employee_join: true,
      notify_on_invitation_accepted: true,
      notify_on_announcement: true,
    });
    expect(valid.success).toBe(true);
  });
});
