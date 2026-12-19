import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { acceptInviteSchema } from "@/lib/validations/schemas";
import { isDemoMode } from "@/lib/supabase/config";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const token = typeof body.token === "string" ? body.token : "";
    const parsed = acceptInviteSchema.safeParse(body);

    if (!token) {
      return NextResponse.json({ error: "Invitation token is required" }, { status: 400 });
    }
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    if (isDemoMode()) {
      const store = getDemoStore();
      const invite = store.invitations.find((i) => i.token === token);

      if (!invite) {
        return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
      }
      if (invite.status !== "pending") {
        return NextResponse.json(
          { error: `This invitation is already ${invite.status}.` },
          { status: 400 }
        );
      }
      if (new Date(invite.expires_at).getTime() < Date.now()) {
        invite.status = "expired";
        return NextResponse.json({ error: "This invitation has expired." }, { status: 400 });
      }

      const nextNum = store.employees.length + 1;
      const newEmpId = `emp-${Date.now()}`;
      const newMemId = `mem-${Date.now()}`;

      const newEmployee = {
        id: newEmpId,
        organization_id: store.organization.id,
        membership_id: newMemId,
        employee_code: `UG-${String(nextNum).padStart(3, "0")}`,
        full_name: parsed.data.full_name,
        work_email: invite.email,
        phone: null,
        avatar_url: null,
        designation: invite.designation,
        department_id: invite.department_id,
        reporting_manager_id: "emp-1",
        joining_date: new Date().toISOString().slice(0, 10),
        employment_type: invite.employment_type,
        employment_status: "active" as const,
        role_id: invite.role_id,
        skills: [],
        bio: "",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      store.employees.push(newEmployee);
      invite.status = "accepted";
      invite.accepted_at = new Date().toISOString();

      appendDemoAuditLog({
        actor_membership_id: newMemId,
        actor_name: parsed.data.full_name,
        action: "invitation.accepted",
        entity_type: "employee",
        entity_id: newEmpId,
        summary: `${parsed.data.full_name} accepted invitation and joined as ${invite.designation}`,
      });

      const cookieStore = await cookies();
      cookieStore.set(DEMO_SESSION_COOKIE, newEmpId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      return NextResponse.json({ ok: true, employee: newEmployee });
    }

    return NextResponse.json(
      { error: "Supabase invite acceptance requires server admin token exchange." },
      { status: 501 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to accept invitation" },
      { status: 500 }
    );
  }
}
