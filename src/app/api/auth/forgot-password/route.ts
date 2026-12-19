import { NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email" },
        { status: 400 }
      );
    }

    if (isDemoMode()) {
      // Always return generic success to avoid email enumeration
      return NextResponse.json({
        ok: true,
        message:
          "If an active account exists for that email, a password reset link has been dispatched.",
      });
    }

    const supabase = await createSupabaseServerClient();
    const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/reset-password`,
    });

    return NextResponse.json({
      ok: true,
      message:
        "If an active account exists for that email, a password reset link has been dispatched.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process password reset request" },
      { status: 500 }
    );
  }
}
