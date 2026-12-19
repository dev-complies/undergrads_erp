import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEMO_SESSION_COOKIE, getSession } from "@/lib/auth/session";
import { appendDemoAuditLog } from "@/lib/demo/store";

export async function POST() {
  if (isDemoMode()) {
    const session = await getSession();
    if (session) {
      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: "auth.logout",
        entity_type: "session",
        summary: `${session.full_name} signed out`,
      });
    }
    const cookieStore = await cookies();
    cookieStore.delete(DEMO_SESSION_COOKIE);
    cookieStore.set(DEMO_SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return NextResponse.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
