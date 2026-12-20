import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { updateContentCalendarItemSchema } from "@/lib/validations/schemas";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = updateContentCalendarItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;

  if (isDemoMode()) {
    const store = getDemoStore();
    const item = store.contentCalendarItems.find((i) => i.id === id);
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    Object.assign(item, {
      ...d,
      por_employee_id:
        d.por_employee_id !== undefined
          ? d.por_employee_id || null
          : item.por_employee_id,
      publish_date:
        d.publish_date !== undefined ? d.publish_date || null : item.publish_date,
      approved_by:
        d.approved_by !== undefined ? d.approved_by || null : item.approved_by,
      reference_url:
        d.reference_url !== undefined
          ? d.reference_url || null
          : item.reference_url,
      posted_by:
        d.posted_by !== undefined ? d.posted_by || null : item.posted_by,
      updated_at: new Date().toISOString(),
    });
    return NextResponse.json({ item });
  }

  const supabase = await createSupabaseServerClient();
  const patch: Record<string, string | null> = {};
  if (d.post_date !== undefined) patch.post_date = d.post_date;
  if (d.topic !== undefined) patch.topic = d.topic;
  if (d.content_type !== undefined) patch.content_type = d.content_type;
  if (d.por_name !== undefined) patch.por_name = d.por_name;
  if (d.por_employee_id !== undefined)
    patch.por_employee_id = d.por_employee_id || null;
  if (d.description !== undefined) patch.description = d.description ?? "";
  if (d.publish_date !== undefined) patch.publish_date = d.publish_date || null;
  if (d.status !== undefined) patch.status = d.status;
  if (d.approved_by !== undefined) patch.approved_by = d.approved_by || null;
  if (d.reference_url !== undefined)
    patch.reference_url = d.reference_url || null;
  if (d.posted_by !== undefined) patch.posted_by = d.posted_by || null;

  const { data: item, error } = await supabase
    .from("content_calendar_items")
    .update(patch)
    .eq("id", id)
    .eq("organization_id", session.organization_id)
    .select("*")
    .single();

  if (error || !item) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to update calendar item" },
      { status: 400 }
    );
  }

  return NextResponse.json({ item });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "dashboard.admin")) {
    return NextResponse.json(
      { error: "Only Super Admin can delete calendar rows" },
      { status: 403 }
    );
  }

  const { id } = await params;

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.contentCalendarItems.findIndex((i) => i.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    const [removed] = store.contentCalendarItems.splice(idx, 1);
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "content_calendar.deleted",
      entity_type: "content_calendar_item",
      entity_id: id,
      summary: `Removed calendar row "${removed.topic}"`,
    });
    return NextResponse.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("content_calendar_items")
    .delete()
    .eq("id", id)
    .eq("organization_id", session.organization_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog(session, {
    action: "content_calendar.deleted",
    entity_type: "content_calendar_item",
    entity_id: id,
    summary: `Removed calendar row (${id})`,
  });

  return NextResponse.json({ ok: true });
}
