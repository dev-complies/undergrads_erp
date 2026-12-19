import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { inviteEmployeeSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "employees.invite")) {
    return NextResponse.json(
      { error: "Forbidden: missing employees.invite permission" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = inviteEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      );
    }

    const emailLower = parsed.data.email.toLowerCase();
    const token = `invite-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    if (isDemoMode()) {
      const store = getDemoStore();
      const targetRole = store.roles.find((r) => r.id === parsed.data.role_id);
      if (
        targetRole &&
        session.role.slug !== "super_admin" &&
        targetRole.priority <= session.role.priority
      ) {
        return NextResponse.json(
          {
            error:
              "Forbidden: you cannot invite a user with equal or higher privilege than your own.",
          },
          { status: 403 }
        );
      }

      if (
        store.employees.some((e) => e.work_email.toLowerCase() === emailLower)
      ) {
        return NextResponse.json(
          { error: "An employee with this work email already exists." },
          { status: 409 }
        );
      }

      const invitation = {
        id: `inv-${Date.now()}`,
        organization_id: store.organization.id,
        email: emailLower,
        full_name: parsed.data.full_name,
        role_id: parsed.data.role_id,
        department_id: parsed.data.department_id,
        designation: parsed.data.designation,
        employment_type: parsed.data.employment_type,
        token,
        status: "pending" as const,
        invited_by: session.membership_id,
        expires_at: expiresAt,
        accepted_at: null,
        created_at: new Date().toISOString(),
      };

      store.invitations.unshift(invitation);

      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: "invitation.created",
        entity_type: "employee_invitation",
        entity_id: invitation.id,
        summary: `Invited ${invitation.full_name} (${invitation.email}) as ${invitation.designation}`,
      });

      return NextResponse.json({ invitation }, { status: 201 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: invitation, error } = await supabase
      .from("employee_invitations")
      .insert({
        organization_id: session.organization_id,
        email: emailLower,
        full_name: parsed.data.full_name,
        role_id: parsed.data.role_id,
        department_id: parsed.data.department_id,
        designation: parsed.data.designation,
        employment_type: parsed.data.employment_type,
        token_hash: token,
        status: "pending",
        invited_by: session.membership_id,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (error || !invitation) {
      return NextResponse.json(
        { error: error?.message ?? "Unable to create invitation" },
        { status: 400 }
      );
    }

    await recordAuditLog(session, {
      action: "invitation.created",
      entity_type: "employee_invitation",
      entity_id: invitation.id,
      summary: `Invited ${invitation.full_name} (${invitation.email}) as ${invitation.designation}`,
    });

    return NextResponse.json(
      { invitation: { ...invitation, token } },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to send invitation" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "employees.invite")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Invitation ID required" }, { status: 400 });
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const inv = store.invitations.find((i) => i.id === id);
    if (!inv) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }
    inv.status = "revoked";
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "invitation.revoked",
      entity_type: "employee_invitation",
      entity_id: inv.id,
      summary: `Revoked invitation for ${inv.full_name} (${inv.email})`,
    });
    return NextResponse.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  const { data: inv, error } = await supabase
    .from("employee_invitations")
    .update({ status: "revoked" })
    .eq("id", id)
    .eq("organization_id", session.organization_id)
    .select("id, full_name, email")
    .single();

  if (error || !inv) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }

  await recordAuditLog(session, {
    action: "invitation.revoked",
    entity_type: "employee_invitation",
    entity_id: inv.id,
    summary: `Revoked invitation for ${inv.full_name} (${inv.email})`,
  });

  return NextResponse.json({ ok: true });
}
