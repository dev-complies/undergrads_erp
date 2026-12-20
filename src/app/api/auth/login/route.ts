import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { loginSchema } from "@/lib/validations/schemas";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const portal = typeof body.portal === "string" ? body.portal : undefined;

    const PORTAL_ALLOWED_SLUGS: Record<string, { slugs: string[]; label: string }> = {
      admin: { slugs: ["super_admin"], label: "Admin" },
      associate: { slugs: ["associate"], label: "Associate" },
    };

    if (isDemoMode()) {
      const store = getDemoStore();
      const emailLower = email.toLowerCase();

      const ROLE_ALIASES: Record<string, { targetEmail: string; password: string }> = {
        "admin@undergradsmedia.com": {
          targetEmail: "aarav@undergradsmedia.com",
          password: "Admin@123",
        },
        "associate@undergradsmedia.com": {
          targetEmail: "siddharth@undergradsmedia.com",
          password: "Associate@123",
        },
      };

      const alias = ROLE_ALIASES[emailLower];
      const lookupEmail = alias ? alias.targetEmail : emailLower;

      const employee = store.employees.find(
        (e) => e.work_email.toLowerCase() === lookupEmail
      );

      const expectedPassword = alias
        ? alias.password
        : store.credentials?.[lookupEmail] ?? "UnderGrads@2026";

      if (!employee || password !== expectedPassword) {
        return NextResponse.json(
          { error: "Invalid email or password" },
          { status: 401 }
        );
      }

      if (employee.employment_status === "terminated" || employee.employment_status === "inactive") {
        return NextResponse.json(
          { error: "Your account is deactivated. Contact Admin." },
          { status: 403 }
        );
      }

      const role = store.roles.find((r) => r.id === employee.role_id);
      if (portal && PORTAL_ALLOWED_SLUGS[portal] && role) {
        const rule = PORTAL_ALLOWED_SLUGS[portal];
        if (!rule.slugs.includes(role.slug)) {
          const correctTab =
            Object.values(PORTAL_ALLOWED_SLUGS).find((r) =>
              r.slugs.includes(role.slug)
            )?.label ?? role.name;
          return NextResponse.json(
            {
              error: `This account belongs to ${role.name}. Please switch to the ${correctTab} tab to sign in.`,
            },
            { status: 403 }
          );
        }
      }

      const cookieStore = await cookies();
      cookieStore.set(DEMO_SESSION_COOKIE, employee.id, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      appendDemoAuditLog({
        actor_membership_id: employee.membership_id,
        actor_name: employee.full_name,
        action: "auth.login",
        entity_type: "session",
        summary: `${employee.full_name} signed into UnderGrads OS`,
      });

      return NextResponse.json({ ok: true, user: { id: employee.id, email: employee.work_email } });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Invalid email or password" },
        { status: 401 }
      );
    }

    // Verify membership status and portal-to-role match in Supabase
    const admin = createSupabaseAdminClient();
    const { data: membership } = await admin
      .from("organization_memberships")
      .select("id, organization_id, status")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (!membership || membership.status !== "active") {
      await supabase.auth.signOut();
      const message =
        membership?.status === "pending"
          ? "Your account is pending Admin approval. You will be able to sign in once approved."
          : "Your account is deactivated. Contact Admin.";
      return NextResponse.json({ error: message }, { status: 403 });
    }

    const { data: memberRoles } = await supabase
      .from("membership_roles")
      .select("role:roles(slug, name)")
      .eq("membership_id", membership.id);

    const roleInfo = (memberRoles?.[0] as unknown as {
      role?: { slug: string; name: string };
    })?.role;

    if (portal && PORTAL_ALLOWED_SLUGS[portal] && roleInfo) {
      const rule = PORTAL_ALLOWED_SLUGS[portal];
      if (!rule.slugs.includes(roleInfo.slug)) {
        await supabase.auth.signOut();
        const correctTab =
          Object.values(PORTAL_ALLOWED_SLUGS).find((r) =>
            r.slugs.includes(roleInfo.slug)
          )?.label ?? roleInfo.name;
        return NextResponse.json(
          {
            error: `This account belongs to ${roleInfo.name}. Please switch to the ${correctTab} tab to sign in.`,
          },
          { status: 403 }
        );
      }
    }

    await supabase.from("audit_logs").insert({
      organization_id: membership.organization_id,
      actor_membership_id: membership.id,
      action: "auth.login",
      entity_type: "session",
      summary: `${data.user.email} signed into UnderGrads OS`,
    });

    return NextResponse.json({ ok: true, user: { id: data.user.id, email: data.user.email } });
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request" },
      { status: 500 }
    );
  }
}
