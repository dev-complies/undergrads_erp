import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { companySettingsSchema } from "@/lib/validations/schemas";

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "settings.manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = companySettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const d = parsed.data;

  if (isDemoMode()) {
    const store = getDemoStore();
    const now = new Date().toISOString();

    store.organization = {
      ...store.organization,
      name: d.name,
      email: d.email || null,
      website_url: d.website_url || null,
      office_address: d.office_address || null,
      office_city: d.office_city || null,
      office_country: d.office_country || null,
      updated_at: now,
    };

    store.settings = {
      ...store.settings,
      timezone: d.timezone,
      date_format: d.date_format,
      time_format: d.time_format,
      default_theme: d.default_theme,
      notify_on_employee_join: d.notify_on_employee_join,
      notify_on_invitation_accepted: d.notify_on_invitation_accepted,
      notify_on_announcement: d.notify_on_announcement,
      updated_at: now,
    };

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "settings.updated",
      entity_type: "organization_settings",
      entity_id: store.settings.id,
      summary: `Updated company settings (${d.name}, timezone ${d.timezone})`,
    });

    return NextResponse.json({
      organization: store.organization,
      settings: store.settings,
    });
  }

  const supabase = await createSupabaseServerClient();
  const orgId = session.organization_id;

  const [orgRes, settingsRes] = await Promise.all([
    supabase
      .from("organizations")
      .update({
        name: d.name,
        email: d.email || null,
        website_url: d.website_url || null,
        office_address: d.office_address || null,
        office_city: d.office_city || null,
        office_country: d.office_country || null,
      })
      .eq("id", orgId)
      .select("*")
      .single(),
    supabase
      .from("organization_settings")
      .update({
        timezone: d.timezone,
        date_format: d.date_format,
        time_format: d.time_format,
        default_theme: d.default_theme,
        notify_on_employee_join: d.notify_on_employee_join,
        notify_on_invitation_accepted: d.notify_on_invitation_accepted,
        notify_on_announcement: d.notify_on_announcement,
      })
      .eq("organization_id", orgId)
      .select("*")
      .single(),
  ]);

  if (orgRes.error || settingsRes.error) {
    return NextResponse.json(
      {
        error:
          orgRes.error?.message ??
          settingsRes.error?.message ??
          "Unable to save settings",
      },
      { status: 400 }
    );
  }

  await recordAuditLog(session, {
    action: "settings.updated",
    entity_type: "organization_settings",
    entity_id: settingsRes.data.id,
    summary: `Updated company settings (${d.name}, timezone ${d.timezone})`,
  });

  return NextResponse.json({
    organization: orgRes.data,
    settings: settingsRes.data,
  });
}
