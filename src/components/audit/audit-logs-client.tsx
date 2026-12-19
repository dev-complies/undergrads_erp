"use client";

import * as React from "react";
import { Activity } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatInCompanyTimezone } from "@/lib/date";
import type { AuditLog } from "@/types/database";

interface AuditLogsClientProps {
  logs: AuditLog[];
  timezone: string;
  timeFormat: "12h" | "24h";
}

export function AuditLogsClient({
  logs,
  timezone,
  timeFormat,
}: AuditLogsClientProps) {
  const [search, setSearch] = React.useState("");
  const [entityFilter, setEntityFilter] = React.useState("all");

  const entityTypes = React.useMemo(
    () => Array.from(new Set(logs.map((l) => l.entity_type))).sort(),
    [logs]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== "all" && log.entity_type !== entityFilter) {
        return false;
      }
      if (q) {
        return (
          log.summary.toLowerCase().includes(q) ||
          log.actor_name.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, search, entityFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity Log"
        description={`Immutable administrative and security audit trail (${timezone})`}
      />

      <div className="flex flex-col sm:flex-row gap-2.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search actor, action, or summary..."
          className="sm:w-72"
        />
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="sm:w-52">
            <SelectValue placeholder="All Entities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            {entityTypes.map((et) => (
              <SelectItem key={et} value={et}>
                {et}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No matching audit events"
          description="Try clearing your search query or entity filter."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Timestamp ({timezone})</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-[13px]">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                    {formatInCompanyTimezone(log.created_at, {
                      timezone,
                      includeTime: true,
                      timeFormat,
                    })}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-foreground whitespace-nowrap">
                    {log.actor_name}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {log.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {log.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
