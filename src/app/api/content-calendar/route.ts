import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { contentCalendarItemSchema } from "@/lib/validations/schemas";
import type { ContentCalendarItem } from "@/types/database";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = contentCalendarItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid calendar item" },
      { status: 400 }
    );
  }

  const d = parsed.data;

  if (isDemoMode()) {
    const store = getDemoStore();
    const now = new Date().toISOString();
    const item: ContentCalendarItem = {
      id: `cal-${Date.now()}`,
      organization_id: session.organization_id,
      client_id: d.client_id,
      post_date: d.post_date,
      topic: d.topic,
      content_type: d.content_type,
      por_name: d.por_name,
      por_employee_id: d.por_employee_id || null,
      description: d.description ?? "",
      publish_date: d.publish_date || null,
      status: d.status,
      approved_by: d.approved_by || null,
      reference_url: d.reference_url || null,
      posted_by: d.posted_by || null,
      sort_order: store.contentCalendarItems.length + 1,
      created_at: now,
      updated_at: now,
    };
    store.contentCalendarItems.push(item);
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "content_calendar.created",
      entity_type: "content_calendar_item",
      entity_id: item.id,
      summary: `Added calendar row "${item.topic}"`,
    });
    return NextResponse.json({ item }, { status: 201 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: item, error } = await supabase
    .from("content_calendar_items")
    .insert({
      organization_id: session.organization_id,
      client_id: d.client_id,
      post_date: d.post_date,
      topic: d.topic,
      content_type: d.content_type,
      por_name: d.por_name,
      por_employee_id: d.por_employee_id || null,
      description: d.description ?? "",
      publish_date: d.publish_date || null,
      status: d.status,
      approved_by: d.approved_by || null,
      reference_url: d.reference_url || null,
      posted_by: d.posted_by || null,
    })
    .select("*")
    .single();

  if (error || !item) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to add calendar item" },
      { status: 400 }
    );
  }

  await recordAuditLog(session, {
    action: "content_calendar.created",
    entity_type: "content_calendar_item",
    entity_id: item.id,
    summary: `Added calendar row "${item.topic}"`,
  });

  return NextResponse.json({ item }, { status: 201 });
}
