import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { signupSchema } from "@/lib/validations/schemas";
import type { Employee } from "@/types/database";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup details" },
        { status: 400 }
      );
    }

    const { full_name, email, designation, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    if (isDemoMode()) {
      const store = getDemoStore();
      if (
        store.employees.some(
          (e) => e.work_email.toLowerCase() === normalizedEmail
        )
      ) {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 }
        );
      }

      const associateRole =
        store.roles.find((r) => r.slug === "associate") ?? store.roles[1];
      const now = new Date().toISOString();
      const nextNum = store.employees.length + 1;
      const empId = `emp-${Date.now()}`;
      const newEmployee: Employee = {
        id: empId,
        organization_id: store.organization.id,
        membership_id: `mem-${Date.now()}`,
        employee_code: `UG-${String(nextNum).padStart(3, "0")}`,
        full_name,
        work_email: normalizedEmail,
        phone: null,
        avatar_url: null,
        designation,
        department_id: store.departments[0]?.id ?? null,
        reporting_manager_id: null,
        joining_date: now.slice(0, 10),
        employment_type: "full_time",
        employment_status: "pending_approval",
        role_id: associateRole.id,
        skills: [],
        bio: null,
        created_at: now,
        updated_at: now,
      };
      store.employees.push(newEmployee);
      store.credentials[normalizedEmail] = password;

      appendDemoAuditLog({
        actor_membership_id: null,
        actor_name: full_name,
        action: "auth.signup_requested",
        entity_type: "employee",
        entity_id: empId,
        summary: `${full_name} (${normalizedEmail}) requested Associate access`,
      });

      return NextResponse.json(
        {
          message:
            "Account created! Your request has been sent to Admin for approval.",
        },
        { status: 201 }
      );
    }

    const admin = createSupabaseAdminClient();

    // Find organization & Associate role
    const { data: org } = await admin
      .from("organizations")
      .select("id")
      .limit(1)
      .single();
    if (!org) {
      return NextResponse.json(
        { error: "Organization workspace is not initialized" },
        { status: 500 }
      );
    }

    const { data: existingEmp } = await admin
      .from("employees")
      .select("id")
      .eq("organization_id", org.id)
      .ilike("work_email", normalizedEmail)
      .maybeSingle();

    if (existingEmp) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });

    if (authErr || !authData.user) {
      return NextResponse.json(
        { error: authErr?.message ?? "Unable to create user account" },
        { status: 400 }
      );
    }

    const userId = authData.user.id;

    const { error: profileErr } = await admin.from("profiles").upsert({
      id: userId,
      email: normalizedEmail,
      full_name,
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: profileErr.message },
        { status: 400 }
      );
    }

    const { data: membership, error: memErr } = await admin
      .from("organization_memberships")
      .insert({
        organization_id: org.id,
        user_id: userId,
        status: "pending",
      })
      .select("id")
      .single();

    if (memErr || !membership) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: memErr?.message ?? "Unable to create membership" },
        { status: 400 }
      );
    }

    const { data: associateRole } = await admin
      .from("roles")
      .select("id")
      .eq("organization_id", org.id)
      .eq("slug", "associate")
      .single();

    if (associateRole) {
      await admin.from("membership_roles").insert({
        membership_id: membership.id,
        role_id: associateRole.id,
      });
    }

    const { count } = await admin
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org.id);

    const nextCode = `UG-${String((count ?? 0) + 1).padStart(3, "0")}`;

    const { data: emp, error: empErr } = await admin
      .from("employees")
      .insert({
        organization_id: org.id,
        membership_id: membership.id,
        employee_code: nextCode,
        full_name,
        work_email: normalizedEmail,
        designation,
        joining_date: new Date().toISOString().slice(0, 10),
        employment_type: "full_time",
        employment_status: "pending_approval",
      })
      .select("id")
      .single();

    if (empErr || !emp) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: empErr?.message ?? "Unable to create employee record" },
        { status: 400 }
      );
    }

    // Notify all active Admins
    const { data: adminRole } = await admin
      .from("roles")
      .select("id")
      .eq("organization_id", org.id)
      .eq("slug", "super_admin")
      .maybeSingle();

    if (adminRole) {
      const { data: adminMembers } = await admin
        .from("membership_roles")
        .select("membership_id")
        .eq("role_id", adminRole.id);

      if (adminMembers && adminMembers.length > 0) {
        await admin.from("notifications").insert(
          adminMembers.map((m) => ({
            organization_id: org.id,
            recipient_membership_id: m.membership_id,
            title: "New Associate Signup Request",
            body: `${full_name} (${normalizedEmail}) signed up as ${designation} and is awaiting your approval.`,
            category: "employee",
            action_url: "/employees",
          }))
        );
      }
    }

    await admin.from("audit_logs").insert({
      organization_id: org.id,
      actor_membership_id: membership.id,
      action: "auth.signup_requested",
      entity_type: "employee",
      entity_id: emp.id,
      summary: `${full_name} (${normalizedEmail}) requested Associate access`,
    });

    return NextResponse.json(
      {
        message:
          "Account created! Your request has been sent to Admin for approval.",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to complete signup",
      },
      { status: 500 }
    );
  }
}
