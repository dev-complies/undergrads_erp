"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  FileText,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  Employee,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
} from "@/types/database";

interface LeavesClientProps {
  initialLeaves: LeaveRequest[];
  employees: Employee[];
  currentEmployeeId: string | null;
  isAdmin: boolean;
}

const LEAVE_TYPES: LeaveType[] = [
  "Annual Leave",
  "Casual Leave",
  "Sick Leave",
  "Maternity Leave",
  "Unpaid Leave",
];

const LEAVE_POLICY = [
  { name: "Annual Leave", desc: "Standard paid time off.", quota: "15 days" },
  { name: "Casual Leave", desc: "Short, unexpected leave.", quota: "5 days" },
  { name: "Maternity Leave", desc: "Leave for new mothers.", quota: "Unlimited" },
  { name: "Sick Leave", desc: "Leave for health reasons.", quota: "Unlimited" },
];

const STATUS_STYLE: Record<LeaveStatus, string> = {
  Pending:
    "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  Approved:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  Rejected:
    "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  Cancelled:
    "bg-muted text-muted-foreground border-border",
};

export function LeavesClient({
  initialLeaves,
  employees,
  currentEmployeeId,
  isAdmin,
}: LeavesClientProps) {
  const router = useRouter();
  const [leaves, setLeaves] = React.useState<LeaveRequest[]>(initialLeaves);

  const [leaveType, setLeaveType] = React.useState<LeaveType | "">("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const myLeaves = React.useMemo(
    () =>
      isAdmin
        ? leaves
        : leaves.filter((l) => l.employee_id === currentEmployeeId),
    [leaves, isAdmin, currentEmployeeId]
  );

  const counts = React.useMemo(() => {
    return {
      Pending: myLeaves.filter((l) => l.status === "Pending").length,
      Approved: myLeaves.filter((l) => l.status === "Approved").length,
      Rejected: myLeaves.filter((l) => l.status === "Rejected").length,
      Cancelled: myLeaves.filter((l) => l.status === "Cancelled").length,
    };
  }, [myLeaves]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!leaveType) {
      toast.error("Please choose a leave type");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leave_type: leaveType,
          start_date: startDate,
          end_date: endDate,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to submit leave application");
        return;
      }
      setLeaves((prev) => [data.leave, ...prev]);
      setLeaveType("");
      setStartDate("");
      setEndDate("");
      setReason("");
      toast.success("Leave application submitted for Admin approval");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReview(
    id: string,
    action: "approve" | "reject" | "cancel"
  ) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to update leave status");
        return;
      }
      setLeaves((prev) =>
        prev.map((l) => (l.id === id ? data.leave : l))
      );
      toast.success(`Leave request ${data.leave.status.toLowerCase()}`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Leave Approvals & Requests" : "Apply for Leave"}
        description={
          isAdmin
            ? "Review and approve or reject Associate leave applications."
            : "Submit your leave request — approvals are handled by Admin."
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Application Form (for Associates) or Requests Table (for Admin) */}
        <div className="lg:col-span-8 space-y-5">
          {!isAdmin && (
            <Card className="rounded-2xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Leave Application</CardTitle>
                <span className="text-[11px] text-muted-foreground">
                  All fields marked * are required
                </span>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => void handleSubmit(e)}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <Label>Leave Type *</Label>
                    <Select
                      value={leaveType}
                      onValueChange={(v) => setLeaveType(v as LeaveType)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose leave type" />
                      </SelectTrigger>
                      <SelectContent>
                        {LEAVE_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="leave-start">Start Date *</Label>
                      <Input
                        id="leave-start"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="leave-end">End Date *</Label>
                      <Input
                        id="leave-end"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="leave-reason">Reason *</Label>
                    <Textarea
                      id="leave-reason"
                      rows={4}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Describe why you need the leave..."
                      required
                    />
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <Button
                      type="submit"
                      disabled={submitting}
                      className="rounded-full px-5"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? "Submitting..." : "Submit Application"}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-full"
                      onClick={() => {
                        setLeaveType("");
                        setStartDate("");
                        setEndDate("");
                        setReason("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Leave History / Admin Approvals Queue */}
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                {isAdmin ? "Team Leave Requests" : "My Leave History"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {myLeaves.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No leave applications yet.
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {myLeaves.map((leave) => {
                    const emp = employees.find(
                      (e) => e.id === leave.employee_id
                    );
                    return (
                      <div
                        key={leave.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isAdmin && emp && (
                              <span className="text-xs font-semibold text-foreground">
                                {emp.full_name}
                              </span>
                            )}
                            <span className="text-xs font-medium text-foreground">
                              {leave.leave_type}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                STATUS_STYLE[leave.status]
                              )}
                            >
                              {leave.status}
                            </span>
                            <span className="text-[11px] font-mono text-muted-foreground">
                              {leave.days_count}d
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {leave.start_date} → {leave.end_date} · {leave.reason}
                          </p>
                          {leave.reviewed_by && (
                            <p className="text-[10px] text-subtle-foreground">
                              Reviewed by {leave.reviewed_by}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isAdmin && leave.status === "Pending" && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={busyId === leave.id}
                                onClick={() =>
                                  void handleReview(leave.id, "reject")
                                }
                                className="h-7 px-2.5 text-[11px]"
                              >
                                <X className="h-3 w-3" />
                                Reject
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={busyId === leave.id}
                                onClick={() =>
                                  void handleReview(leave.id, "approve")
                                }
                                className="h-7 px-3 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <Check className="h-3 w-3" />
                                Approve
                              </Button>
                            </>
                          )}
                          {!isAdmin && leave.status === "Pending" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={busyId === leave.id}
                              onClick={() =>
                                void handleReview(leave.id, "cancel")
                              }
                              className="h-7 px-2.5 text-[11px]"
                            >
                              Cancel Request
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Leave Policy & Status Summary */}
        <div className="lg:col-span-4 space-y-5">
          <Card className="rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Leave Policy
              </CardTitle>
              <span className="text-[11px] text-subtle-foreground">
                Overview
              </span>
            </CardHeader>
            <CardContent className="space-y-3">
              {LEAVE_POLICY.map((p) => (
                <div
                  key={p.name}
                  className="flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-foreground">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground">{p.desc}</p>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                    {p.quota}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                {isAdmin ? "Team Leave Summary" : "My Leave Status"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {(
                [
                  ["Pending", counts.Pending, "bg-amber-500/15 text-amber-600 dark:text-amber-300"],
                  ["Approved", counts.Approved, "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"],
                  ["Rejected", counts.Rejected, "bg-rose-500/15 text-rose-600 dark:text-rose-300"],
                  ["Cancelled", counts.Cancelled, "bg-muted text-muted-foreground"],
                ] as const
              ).map(([label, val, badgeClass]) => (
                <div
                  key={label}
                  className="flex items-center justify-between py-1"
                >
                  <span className="text-muted-foreground">{label}</span>
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                      badgeClass
                    )}
                  >
                    {val}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
