import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/demo/store";
import { sendMessageSchema } from "@/lib/validations/schemas";
import type { DirectMessage } from "@/types/database";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.employee_id) {
    return NextResponse.json({ messages: [] });
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const messages = store.directMessages.filter(
      (m) =>
        m.sender_employee_id === session.employee_id ||
        m.recipient_employee_id === session.employee_id
    );
    return NextResponse.json({ messages });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("direct_messages")
    .select("*")
    .eq("organization_id", session.organization_id)
    .or(
      `sender_employee_id.eq.${session.employee_id},recipient_employee_id.eq.${session.employee_id}`
    )
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ messages: data ?? [] });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.employee_id) {
    return NextResponse.json(
      { error: "Employee profile required to send messages" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message" },
      { status: 400 }
    );
  }

  const { recipient_employee_id, body: text } = parsed.data;
  if (recipient_employee_id === session.employee_id) {
    return NextResponse.json(
      { error: "Cannot message yourself" },
      { status: 400 }
    );
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const message: DirectMessage = {
      id: `msg-${Date.now()}`,
      organization_id: session.organization_id,
      sender_employee_id: session.employee_id,
      recipient_employee_id,
      body: text,
      read_at: null,
      created_at: new Date().toISOString(),
    };
    store.directMessages.push(message);
    return NextResponse.json({ message }, { status: 201 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: message, error } = await supabase
    .from("direct_messages")
    .insert({
      organization_id: session.organization_id,
      sender_employee_id: session.employee_id,
      recipient_employee_id,
      body: text,
    })
    .select("*")
    .single();

  if (error || !message) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to send message" },
      { status: 400 }
    );
  }

  return NextResponse.json({ message }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.employee_id) {
    return NextResponse.json({ ok: true });
  }

  const body = (await request.json().catch(() => ({}))) as {
    peer_employee_id?: string;
  };
  const peerId = body.peer_employee_id;
  if (!peerId) {
    return NextResponse.json({ ok: true });
  }

  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    for (const msg of store.directMessages) {
      if (
        msg.sender_employee_id === peerId &&
        msg.recipient_employee_id === session.employee_id &&
        !msg.read_at
      ) {
        msg.read_at = nowIso;
      }
    }
    return NextResponse.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("direct_messages")
    .update({ read_at: nowIso })
    .eq("organization_id", session.organization_id)
    .eq("sender_employee_id", peerId)
    .eq("recipient_employee_id", session.employee_id)
    .is("read_at", null);

  return NextResponse.json({ ok: true });
}
