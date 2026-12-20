import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type StatusVariant =
  | "active"
  | "pending_approval"
  | "inactive"
  | "on_leave"
  | "terminated"
  | "pending"
  | "accepted"
  | "revoked"
  | "expired"
  | "archived";

const STATUS_MAP: Record<
  StatusVariant,
  { label: string; variant: "success" | "warning" | "danger" | "info" | "default" | "outline"; dotClass: string }
> = {
  active: { label: "Active", variant: "success", dotClass: "bg-success" },
  pending_approval: {
    label: "Pending Approval",
    variant: "warning",
    dotClass: "bg-warning",
  },
  inactive: { label: "Inactive", variant: "default", dotClass: "bg-subtle-foreground" },
  on_leave: { label: "On Leave", variant: "warning", dotClass: "bg-warning" },
  terminated: { label: "Deactivated", variant: "danger", dotClass: "bg-danger" },
  pending: { label: "Pending", variant: "warning", dotClass: "bg-warning" },
  accepted: { label: "Accepted", variant: "success", dotClass: "bg-success" },
  revoked: { label: "Revoked", variant: "danger", dotClass: "bg-danger" },
  expired: { label: "Expired", variant: "outline", dotClass: "bg-subtle-foreground" },
  archived: { label: "Archived", variant: "outline", dotClass: "bg-subtle-foreground" },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const key = status.toLowerCase() as StatusVariant;
  const config = STATUS_MAP[key] ?? {
    label: status,
    variant: "default" as const,
    dotClass: "bg-subtle-foreground",
  };

  return (
    <Badge variant={config.variant} className={cn("gap-1.5", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", config.dotClass)} />
      {config.label}
    </Badge>
  );
}
