"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  Clock,
  Coffee,
  LogIn,
  LogOut,
  Target,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AttendanceRecord, Employee } from "@/types/database";

interface AttendanceClientProps {
  initialRecords: AttendanceRecord[];
  employees: Employee[];
  currentEmployeeId: string | null;
  canViewAll: boolean;
  timezone: string;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function formatTimeInTz(iso: string | null, timezone: string): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

function getTodayParts(timezone: string): {
  year: number;
  month: number;
  day: number;
  isoDate: string;
} {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = Number(parts.find((p) => p.type === "year")?.value ?? "2026");
    const m = Number(parts.find((p) => p.type === "month")?.value ?? "12");
    const d = Number(parts.find((p) => p.type === "day")?.value ?? "20");
    return {
      year: y,
      month: m - 1,
      day: d,
      isoDate: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    };
  } catch {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      isoDate: now.toISOString().slice(0, 10),
    };
  }
}

export function AttendanceClient({
  initialRecords,
  employees,
  currentEmployeeId,
  canViewAll,
  timezone,
}: AttendanceClientProps) {
  const router = useRouter();
  const today = React.useMemo(() => getTodayParts(timezone), [timezone]);

  const [records, setRecords] = React.useState<AttendanceRecord[]>(initialRecords);

  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>(
    canViewAll
      ? employees[0]?.id ?? ""
      : currentEmployeeId ?? employees[0]?.id ?? ""
  );
  const [selectedMonth, setSelectedMonth] = React.useState<number>(today.month);
  const [selectedYear, setSelectedYear] = React.useState<number>(today.year);
  const [punching, setPunching] = React.useState(false);

  const years = React.useMemo(() => {
    const base = today.year;
    return [base - 1, base, base + 1];
  }, [today.year]);

  const myTodayRecord = React.useMemo(
    () =>
      records.find(
        (r) =>
          r.employee_id === currentEmployeeId &&
          r.attendance_date === today.isoDate
      ) ?? null,
    [records, currentEmployeeId, today.isoDate]
  );

  const employeeRecords = React.useMemo(
    () => records.filter((r) => r.employee_id === selectedEmployeeId),
    [records, selectedEmployeeId]
  );

  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const monthRecords = React.useMemo(
    () => employeeRecords.filter((r) => r.attendance_date.startsWith(monthPrefix)),
    [employeeRecords, monthPrefix]
  );

  const recordByDate = React.useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of monthRecords) {
      map.set(r.attendance_date, r);
    }
    return map;
  }, [monthRecords]);

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(selectedYear, selectedMonth, 1).getDay();

  // Stats calculation
  const { presentCount, missedCount, totalHours, workingDaysInMonth } =
    React.useMemo(() => {
      let present = 0;
      let missed = 0;
      let hours = 0;
      let workingDays = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(selectedYear, selectedMonth, d);
        const isSunday = dateObj.getDay() === 0;
        const iso = `${monthPrefix}-${String(d).padStart(2, "0")}`;
        const rec = recordByDate.get(iso);

        if (!isSunday) {
          workingDays++;
        }

        if (rec) {
          hours += Number(rec.total_hours ?? 0);
          if (rec.status === "present") present += 1;
          else if (rec.status === "half_day") present += 0.5;
        } else if (!isSunday && iso < today.isoDate) {
          missed++;
        }
      }

      return {
        presentCount: present,
        missedCount: missed,
        totalHours: Number(hours.toFixed(1)),
        workingDaysInMonth: workingDays,
      };
    }, [daysInMonth, selectedYear, selectedMonth, monthPrefix, recordByDate, today.isoDate]);

  async function handlePunch(action: "check_in" | "check_out") {
    setPunching(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.status === 401) {
        toast.error("Session expired. Please sign in again.");
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to update attendance");
        return;
      }
      const updated: AttendanceRecord = data.record;
      setRecords((prev) => {
        const idx = prev.findIndex((r) => r.id === updated.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = updated;
          return copy;
        }
        return [updated, ...prev];
      });
      toast.success(
        action === "check_in"
          ? "Punched in for today"
          : `Punched out (${updated.total_hours} hrs logged)`
      );
      router.refresh();
    } finally {
      setPunching(false);
    }
  }

  const isAssociate = !canViewAll;
  const isViewingSelf = isAssociate && selectedEmployeeId === currentEmployeeId;
  const canPunchIn = isViewingSelf && !myTodayRecord?.check_in_at;
  const canPunchOut =
    isViewingSelf &&
    Boolean(myTodayRecord?.check_in_at) &&
    !myTodayRecord?.check_out_at;

  return (
    <div className="space-y-6">
      <PageHeader
        title={canViewAll ? "Associate Attendance" : "Attendance"}
        description={
          canViewAll
            ? "View associate check-ins, shift hours, and monthly attendance logs (10:00 AM – 05:30 PM)"
            : "Official timing: 10:00 AM to 05:30 PM (7.5 hrs shift)"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {canViewAll && employees.length > 0 && (
              <Select
                value={selectedEmployeeId}
                onValueChange={setSelectedEmployeeId}
              >
                <SelectTrigger className="h-9 w-[220px] rounded-full bg-surface">
                  <SelectValue placeholder="Select associate" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.employee_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {canViewAll && (
              <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground">
                View Only
              </span>
            )}

            {canPunchIn && (
              <Button
                onClick={() => void handlePunch("check_in")}
                disabled={punching}
                className="rounded-full h-9 px-4 bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                <LogIn className="h-3.5 w-3.5" />
                {punching ? "Punching..." : "Punch In"}
              </Button>
            )}
            {canPunchOut && (
              <Button
                onClick={() => void handlePunch("check_out")}
                disabled={punching}
                className="rounded-full h-9 px-4 bg-amber-600 hover:bg-amber-700 text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                {punching ? "Punching..." : "Punch Out"}
              </Button>
            )}
            {isViewingSelf && myTodayRecord?.check_out_at && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <UserCheck className="h-3.5 w-3.5" />
                Completed ({myTodayRecord.total_hours}h)
              </span>
            )}
          </div>
        }
      />

      {/* Month & Year Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
            Month
          </span>
          <Select
            value={String(selectedMonth)}
            onValueChange={(v) => setSelectedMonth(Number(v))}
          >
            <SelectTrigger className="h-8 w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={m} value={String(i)}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
            Year
          </span>
          <Select
            value={String(selectedYear)}
            onValueChange={(v) => setSelectedYear(Number(v))}
          >
            <SelectTrigger className="h-8 w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isAssociate &&
          myTodayRecord?.check_in_at &&
          !myTodayRecord.check_out_at && (
          <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              Checked in at{" "}
              <strong className="text-foreground">
                {formatTimeInTz(myTodayRecord.check_in_at, timezone)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
              Present Days
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CalendarCheck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold text-foreground">
              {presentCount}
            </span>
            <span className="text-xs text-muted-foreground">
              / {workingDaysInMonth}d
            </span>
          </div>
          <p className="mt-2 text-[11px] text-emerald-600 dark:text-emerald-400">
            Valid Attendance (&gt;= 5.5h)
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
              Absent / Missed
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <XCircle className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-3">
            <span className="font-display text-2xl font-semibold text-rose-600 dark:text-rose-400">
              {missedCount}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Unmarked working days
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
              Total Hours
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary">
              <Clock className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold text-foreground">
              {totalHours}
            </span>
            <span className="text-xs text-muted-foreground">hrs</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Logged shift hours
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
              Shift Target
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Target className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold text-foreground">
              7.5
            </span>
            <span className="text-xs text-muted-foreground">hrs/day</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            10:00 AM – 05:30 PM
          </p>
        </div>
      </div>

      {/* Monthly Calendar Grid */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-sm font-semibold text-foreground">
            Monthly Calendar ({MONTHS[selectedMonth]} {selectedYear})
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Present (&gt;= 5.5h)
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-amber-700 dark:text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Half Day (3–5.5h)
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-rose-700 dark:text-rose-400">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              Missed
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
              Sunday (Off)
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-7 gap-2 pb-2">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-[11px] font-semibold tracking-wider text-subtle-foreground"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="h-24 rounded-xl border border-transparent bg-muted/20"
                />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dateObj = new Date(selectedYear, selectedMonth, dayNum);
                const isSunday = dateObj.getDay() === 0;
                const iso = `${monthPrefix}-${String(dayNum).padStart(2, "0")}`;
                const rec = recordByDate.get(iso);
                const isToday = iso === today.isoDate;
                const isPast = iso < today.isoDate;

                let cellStyle = "border-border/70 bg-background/60";
                let badge: React.ReactNode = null;

                if (rec?.status === "present") {
                  cellStyle =
                    "border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-500/10";
                  badge = (
                    <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {rec.total_hours}h
                    </span>
                  );
                } else if (rec?.status === "half_day") {
                  cellStyle =
                    "border-amber-500/35 bg-amber-500/[0.06] dark:bg-amber-500/10";
                  badge = (
                    <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                      Half ({rec.total_hours}h)
                    </span>
                  );
                } else if (rec?.status === "checked_in") {
                  cellStyle = "border-primary/40 bg-primary-subtle/50";
                  badge = (
                    <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      Active
                    </span>
                  );
                } else if (isSunday) {
                  cellStyle = "border-border/60 bg-muted/40";
                  badge = (
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      OFF
                    </span>
                  );
                } else if (isPast) {
                  cellStyle =
                    "border-rose-500/20 bg-rose-500/[0.03] dark:bg-rose-500/[0.05]";
                  badge = (
                    <span className="rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                      Missed
                    </span>
                  );
                }

                return (
                  <div
                    key={iso}
                    className={cn(
                      "h-24 rounded-xl border p-2.5 flex flex-col justify-between transition-colors",
                      cellStyle,
                      isToday && "ring-2 ring-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "text-xs font-semibold",
                          isToday ? "text-primary" : "text-foreground"
                        )}
                      >
                        {dayNum}
                      </span>
                      {badge}
                    </div>

                    {rec ? (
                      <div className="space-y-0.5 text-[10px] text-muted-foreground">
                        <div className="flex items-center justify-between">
                          <span>In</span>
                          <span className="font-medium text-foreground">
                            {formatTimeInTz(rec.check_in_at, timezone)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Out</span>
                          <span className="font-medium text-foreground">
                            {formatTimeInTz(rec.check_out_at, timezone)}
                          </span>
                        </div>
                      </div>
                    ) : isSunday ? (
                      <div className="flex flex-col items-center justify-center gap-0.5 pb-1 text-muted-foreground">
                        <Coffee className="h-3.5 w-3.5" />
                        <span className="text-[10px]">Weekly Off</span>
                      </div>
                    ) : (
                      <div className="pb-1 text-center text-[10px] text-subtle-foreground">
                        {isPast ? "No Punch" : isToday ? "Not punched" : "Upcoming"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
