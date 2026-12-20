import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { createClientSchema } from "@/lib/validations/schemas";
import type { Client } from "@/types/database";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "dashboard.admin")) {
    return NextResponse.json(
      { error: "Only Super Admin can add new client sheets" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = createClientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid client payload" },
      { status: 400 }
    );
  }

  const { name, industry } = parsed.data;
  const slug = slugify(name) || `client-${Date.now()}`;

  if (isDemoMode()) {
    const store = getDemoStore();
    if (store.clients.some((c) => c.slug === slug)) {
      return NextResponse.json(
        { error: "A client with this name already exists" },
        { status: 409 }
      );
    }
    const now = new Date().toISOString();
    const client: Client = {
      id: `cli-${Date.now()}`,
      organization_id: session.organization_id,
      name,
      slug,
      industry: industry || null,
      status: "active",
      created_at: now,
      updated_at: now,
    };
    store.clients.push(client);
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "client.created",
      entity_type: "client",
      entity_id: client.id,
      summary: `Created client sheet ${client.name}`,
    });
    return NextResponse.json({ client }, { status: 201 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: client, error } = await supabase
    .from("clients")
    .insert({
      organization_id: session.organization_id,
      name,
      slug,
      industry: industry || null,
      status: "active",
    })
    .select("*")
    .single();

  if (error || !client) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to create client" },
      { status: 400 }
    );
  }

  await recordAuditLog(session, {
    action: "client.created",
    entity_type: "client",
    entity_id: client.id,
    summary: `Created client sheet ${client.name}`,
  });

  return NextResponse.json({ client }, { status: 201 });
}
