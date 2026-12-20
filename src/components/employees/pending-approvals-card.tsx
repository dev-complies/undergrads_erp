"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Employee } from "@/types/database";

interface PendingApprovalsCardProps {
  employees: Employee[];
  onResolved?: (employeeId: string, action: "approve" | "reject") => void;
}

export function PendingApprovalsCard({
  employees,
  onResolved,
}: PendingApprovalsCardProps) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [resolvedIds, setResolvedIds] = React.useState<Record<string, boolean>>(
    {}
  );

  const pending = employees.filter(
    (e) => e.employment_status === "pending_approval" && !resolvedIds[e.id]
  );

  if (pending.length === 0) return null;

  async function handleAction(emp: Employee, action: "approve" | "reject") {
    setBusyId(emp.id);
    try {
      const res = await fetch("/api/employees/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: emp.id, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to update approval status");
        return;
      }
      setResolvedIds((prev) => ({ ...prev, [emp.id]: true }));
      onResolved?.(emp.id, action);
      toast.success(
        action === "approve"
          ? `Approved ${emp.full_name} — they can now sign in`
          : `Rejected signup request from ${emp.full_name}`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.06] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5" />
          </span>
          <div>
            <h3 className="text-xs font-semibold text-foreground">
              Pending Signup Approvals ({pending.length})
            </h3>
            <p className="text-[11px] text-muted-foreground">
              New Associates who signed up with their personal email are waiting for Admin approval.
            </p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-surface">
        {pending.map((emp) => (
          <div
            key={emp.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">
                {emp.full_name}{" "}
                <span className="font-normal text-muted-foreground">
                  · {emp.designation}
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {emp.work_email} · {emp.employee_code}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busyId === emp.id}
                onClick={() => void handleAction(emp, "reject")}
                className="h-7 px-2.5 text-[11px]"
              >
                <X className="h-3 w-3" />
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busyId === emp.id}
                onClick={() => void handleAction(emp, "approve")}
                className="h-7 px-3 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Check className="h-3 w-3" />
                Approve
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
