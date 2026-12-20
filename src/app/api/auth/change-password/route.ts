import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(72),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid password payload" },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = parsed.data;

  if (isDemoMode()) {
    const store = getDemoStore();
    const expected = store.credentials[session.email.toLowerCase()];
    if (expected !== currentPassword) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }
    store.credentials[session.email.toLowerCase()] = newPassword;
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "auth.password_changed",
      entity_type: "profile",
      entity_id: session.user_id,
      summary: `${session.full_name} updated their password`,
    });
    return NextResponse.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: session.email,
    password: currentPassword,
  });

  if (verifyErr) {
    return NextResponse.json(
      { error: "Current password is incorrect" },
      { status: 400 }
    );
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  await recordAuditLog(session, {
    action: "auth.password_changed",
    entity_type: "profile",
    entity_id: session.user_id,
    summary: `${session.full_name} updated their account password`,
  });

  return NextResponse.json({ ok: true });
}
