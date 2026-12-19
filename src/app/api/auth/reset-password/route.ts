import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/validations/schemas";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password" },
        { status: 400 }
      );
    }

    if (isDemoMode()) {
      return NextResponse.json({
        ok: true,
        message: "Password updated in demo mode. You may now sign in.",
      });
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to update password" },
      { status: 500 }
    );
  }
}
