import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { announcementSchema } from "@/lib/validations/schemas";

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const now = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    if (body.action === "mark_all_read") {
      store.notifications.forEach((n) => {
        if (n.recipient_membership_id === session.membership_id && !n.read_at) {
          n.read_at = now;
        }
      });
      return NextResponse.json({ ok: true });
    }

    if (body.id) {
      const notif = store.notifications.find(
        (n) =>
          n.id === body.id && n.recipient_membership_id === session.membership_id
      );
      if (notif) {
        notif.read_at = now;
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (body.action === "mark_all_read") {
    await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("recipient_membership_id", session.membership_id)
      .is("read_at", null);
    return NextResponse.json({ ok: true });
  }

  if (body.id) {
    await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("id", body.id)
      .eq("recipient_membership_id", session.membership_id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "announcements.manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = announcementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const announcement = {
      id: `ann-${Date.now()}`,
      organization_id: store.organization.id,
      title: parsed.data.title,
      content: parsed.data.content,
      category: parsed.data.category,
      is_pinned: parsed.data.is_pinned,
      created_by: session.membership_id,
      created_by_name: session.full_name,
      published_at: now,
      created_at: now,
    };

    store.announcements.unshift(announcement);

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "announcement.published",
      entity_type: "announcement",
      entity_id: announcement.id,
      summary: `Published announcement: ${announcement.title}`,
    });

    return NextResponse.json({ announcement }, { status: 201 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: announcement, error } = await supabase
    .from("announcements")
    .insert({
      organization_id: session.organization_id,
      title: parsed.data.title,
      content: parsed.data.content,
      category: parsed.data.category,
      is_pinned: parsed.data.is_pinned,
      created_by: session.membership_id,
      published_at: now,
    })
    .select("*")
    .single();

  if (error || !announcement) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to publish announcement" },
      { status: 400 }
    );
  }

  await recordAuditLog(session, {
    action: "announcement.published",
    entity_type: "announcement",
    entity_id: announcement.id,
    summary: `Published announcement: ${announcement.title}`,
  });

  return NextResponse.json(
    {
      announcement: {
        ...announcement,
        created_by_name: session.full_name,
      },
    },
    { status: 201 }
  );
}
