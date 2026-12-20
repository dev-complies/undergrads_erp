import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { attendancePunchSchema } from "@/lib/validations/schemas";
import type { AttendanceRecord, AttendanceStatus } from "@/types/database";

function getTodayDateInTimezone(timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function computeStatus(hours: number): AttendanceStatus {
  if (hours >= 5.5) return "present";
  return "half_day";
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (hasPermission(session, "dashboard.admin")) {
    return NextResponse.json(
      { error: "Only Associates submit attendance. Admins can view associate attendance." },
      { status: 403 }
    );
  }
  if (!session.employee_id) {
    return NextResponse.json(
      { error: "Employee profile required to punch attendance" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = attendancePunchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid attendance action" },
      { status: 400 }
    );
  }

  const { action, notes } = parsed.data;
  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const today = getTodayDateInTimezone(store.settings.timezone);
    const existing = store.attendanceRecords.find(
      (r) =>
        r.employee_id === session.employee_id && r.attendance_date === today
    );

    if (action === "check_in") {
      if (existing?.check_in_at) {
        return NextResponse.json(
          { error: "Already punched in for today" },
          { status: 400 }
        );
      }
      const record: AttendanceRecord = {
        id: `att-${Date.now()}`,
        organization_id: session.organization_id,
        employee_id: session.employee_id,
        attendance_date: today,
        check_in_at: nowIso,
        check_out_at: null,
        total_hours: 0,
        status: "checked_in",
        notes: notes || null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.attendanceRecords.unshift(record);
      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: "attendance.check_in",
        entity_type: "attendance_record",
        entity_id: record.id,
        summary: `${session.full_name} punched in for ${today}`,
      });
      return NextResponse.json({ record });
    }

    if (!existing || !existing.check_in_at) {
      return NextResponse.json(
        { error: "Please punch in first before punching out" },
        { status: 400 }
      );
    }
    if (existing.check_out_at) {
      return NextResponse.json(
        { error: "Already punched out for today" },
        { status: 400 }
      );
    }

    const diffHours = Math.max(
      0,
      Number(
        (
          (new Date(nowIso).getTime() -
            new Date(existing.check_in_at).getTime()) /
          (1000 * 60 * 60)
        ).toFixed(2)
      )
    );
    existing.check_out_at = nowIso;
    existing.total_hours = diffHours;
    existing.status = computeStatus(diffHours);
    existing.updated_at = nowIso;
    if (notes) existing.notes = notes;

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "attendance.check_out",
      entity_type: "attendance_record",
      entity_id: existing.id,
      summary: `${session.full_name} punched out (${diffHours} hrs)`,
    });
    return NextResponse.json({ record: existing });
  }

  const supabase = await createSupabaseServerClient();
  const { data: settings } = await supabase
    .from("organization_settings")
    .select("timezone")
    .eq("organization_id", session.organization_id)
    .single();

  const today = getTodayDateInTimezone(settings?.timezone ?? "Asia/Kolkata");

  const { data: existing } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("employee_id", session.employee_id)
    .eq("attendance_date", today)
    .maybeSingle();

  if (action === "check_in") {
    if (existing?.check_in_at) {
      return NextResponse.json(
        { error: "Already punched in for today" },
        { status: 400 }
      );
    }

    const { data: inserted, error } = await supabase
      .from("attendance_records")
      .insert({
        organization_id: session.organization_id,
        employee_id: session.employee_id,
        attendance_date: today,
        check_in_at: nowIso,
        total_hours: 0,
        status: "checked_in",
        notes: notes || null,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { error: error?.message ?? "Unable to punch in" },
        { status: 400 }
      );
    }

    await recordAuditLog(session, {
      action: "attendance.check_in",
      entity_type: "attendance_record",
      entity_id: inserted.id,
      summary: `${session.full_name} punched in for ${today}`,
    });

    return NextResponse.json({
      record: { ...inserted, total_hours: Number(inserted.total_hours ?? 0) },
    });
  }

  if (!existing || !existing.check_in_at) {
    return NextResponse.json(
      { error: "Please punch in first before punching out" },
      { status: 400 }
    );
  }
  if (existing.check_out_at) {
    return NextResponse.json(
      { error: "Already punched out for today" },
      { status: 400 }
    );
  }

  const diffHours = Math.max(
    0,
    Number(
      (
        (new Date(nowIso).getTime() -
          new Date(existing.check_in_at).getTime()) /
        (1000 * 60 * 60)
      ).toFixed(2)
    )
  );
  const nextStatus = computeStatus(diffHours);

  const { data: updated, error } = await supabase
    .from("attendance_records")
    .update({
      check_out_at: nowIso,
      total_hours: diffHours,
      status: nextStatus,
      ...(notes ? { notes } : {}),
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to punch out" },
      { status: 400 }
    );
  }

  await recordAuditLog(session, {
    action: "attendance.check_out",
    entity_type: "attendance_record",
    entity_id: updated.id,
    summary: `${session.full_name} punched out (${diffHours} hrs)`,
  });

  return NextResponse.json({
    record: { ...updated, total_hours: Number(updated.total_hours ?? 0) },
  });
}
