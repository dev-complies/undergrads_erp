"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  Client,
  ContentCalendarItem,
  ContentStatus,
  ContentType,
  Employee,
} from "@/types/database";

interface ContentCalendarClientProps {
  initialClients: Client[];
  initialItems: ContentCalendarItem[];
  employees: Employee[];
  canManageClients: boolean;
  canDeleteRows: boolean;
  currentUserName: string;
}

const CONTENT_TYPES: ContentType[] = [
  "Static post",
  "Carousel",
  "Reel",
  "Animation",
  "Story",
];

const CONTENT_STATUSES: ContentStatus[] = [
  "Pending",
  "In Progress",
  "Approved",
  "Posted",
];

const TYPE_BADGE: Record<ContentType, string> = {
  "Static post": "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  Carousel: "bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/30",
  Reel: "bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30",
  Animation: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
  Story: "bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30",
};

const STATUS_BADGE: Record<ContentStatus, string> = {
  Pending: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  "In Progress": "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  Approved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  Posted: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
};

function formatPostDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function ContentCalendarClient({
  initialClients,
  initialItems,
  employees,
  canManageClients,
  canDeleteRows,
  currentUserName,
}: ContentCalendarClientProps) {
  const router = useRouter();
  const [clients, setClients] = React.useState<Client[]>(initialClients);
  const [items, setItems] = React.useState<ContentCalendarItem[]>(initialItems);

  const [activeClientId, setActiveClientId] = React.useState<string>(
    initialClients[0]?.id ?? ""
  );
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");

  // Add Client Dialog
  const [clientDialogOpen, setClientDialogOpen] = React.useState(false);
  const [newClientName, setNewClientName] = React.useState("");
  const [newClientIndustry, setNewClientIndustry] = React.useState("");
  const [savingClient, setSavingClient] = React.useState(false);

  // Add / Edit Row Dialog
  const [rowDialogOpen, setRowDialogOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<ContentCalendarItem | null>(
    null
  );
  const [savingRow, setSavingRow] = React.useState(false);

  const [formPostDate, setFormPostDate] = React.useState("2026-12-21");
  const [formTopic, setFormTopic] = React.useState("");
  const [formType, setFormType] = React.useState<ContentType>("Static post");
  const [formPor, setFormPor] = React.useState(
    employees[0]?.full_name.split(" ")[0] ?? currentUserName.split(" ")[0]
  );
  const [formDescription, setFormDescription] = React.useState("");
  const [formStatus, setFormStatus] = React.useState<ContentStatus>("Pending");
  const [formApprovedBy, setFormApprovedBy] = React.useState("");
  const [formReferenceUrl, setFormReferenceUrl] = React.useState("");
  const [formPostedBy, setFormPostedBy] = React.useState("");

  const activeClient =
    clients.find((c) => c.id === activeClientId) ?? clients[0] ?? null;

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (activeClient && item.client_id !== activeClient.id) return false;
        if (statusFilter !== "all" && item.status !== statusFilter) return false;
        if (typeFilter !== "all" && item.content_type !== typeFilter) return false;
        if (
          q &&
          !item.topic.toLowerCase().includes(q) &&
          !item.description.toLowerCase().includes(q) &&
          !item.por_name.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.post_date.localeCompare(b.post_date));
  }, [items, activeClient, statusFilter, typeFilter, search]);

  function openNewRowDialog() {
    setEditingItem(null);
    setFormPostDate(new Date().toISOString().slice(0, 10));
    setFormTopic("");
    setFormType("Static post");
    setFormPor(currentUserName.split(" ")[0] || "Team");
    setFormDescription("");
    setFormStatus("Pending");
    setFormApprovedBy("");
    setFormReferenceUrl("");
    setFormPostedBy("");
    setRowDialogOpen(true);
  }

  function openEditRowDialog(item: ContentCalendarItem) {
    setEditingItem(item);
    setFormPostDate(item.post_date);
    setFormTopic(item.topic);
    setFormType(item.content_type);
    setFormPor(item.por_name);
    setFormDescription(item.description);
    setFormStatus(item.status);
    setFormApprovedBy(item.approved_by ?? "");
    setFormReferenceUrl(item.reference_url ?? "");
    setFormPostedBy(item.posted_by ?? "");
    setRowDialogOpen(true);
  }

  async function handleSaveClient(e: React.FormEvent) {
    e.preventDefault();
    if (!newClientName.trim()) return;
    setSavingClient(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newClientName.trim(),
          industry: newClientIndustry.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to add client");
        return;
      }
      setClients((prev) => [...prev, data.client]);
      setActiveClientId(data.client.id);
      setNewClientName("");
      setNewClientIndustry("");
      setClientDialogOpen(false);
      toast.success(`Added client sheet "${data.client.name}"`);
      router.refresh();
    } finally {
      setSavingClient(false);
    }
  }

  async function handleSaveRow(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClient) return;
    setSavingRow(true);
    try {
      const payload = {
        client_id: activeClient.id,
        post_date: formPostDate,
        topic: formTopic,
        content_type: formType,
        por_name: formPor,
        description: formDescription,
        status: formStatus,
        approved_by: formApprovedBy,
        reference_url: formReferenceUrl,
        posted_by: formPostedBy,
      };

      const url = editingItem
        ? `/api/content-calendar/${editingItem.id}`
        : "/api/content-calendar";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to save row");
        return;
      }

      if (editingItem) {
        setItems((prev) =>
          prev.map((i) => (i.id === editingItem.id ? data.item : i))
        );
        toast.success("Calendar row updated");
      } else {
        setItems((prev) => [...prev, data.item]);
        toast.success("Post added to calendar");
      }
      setRowDialogOpen(false);
      router.refresh();
    } finally {
      setSavingRow(false);
    }
  }

  async function handleInlinePatch(
    item: ContentCalendarItem,
    patch: Partial<ContentCalendarItem>
  ) {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, ...patch } : i))
    );
    const res = await fetch(`/api/content-calendar/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Unable to update cell");
      router.refresh();
      return;
    }
    const data = await res.json();
    setItems((prev) => prev.map((i) => (i.id === item.id ? data.item : i)));
  }

  async function handleDeleteRow(id: string) {
    const prev = items;
    setItems((curr) => curr.filter((i) => i.id !== id));
    const res = await fetch(`/api/content-calendar/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setItems(prev);
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Unable to delete row");
      return;
    }
    toast.success("Row removed");
    router.refresh();
  }

  function handleExportCsv() {
    if (!activeClient) return;
    const headers = [
      "Sl no.",
      "Post Date",
      "Topic",
      "Type",
      "POR",
      "Description",
      "Status",
      "Approved By",
      "Reference",
      "Posted By",
    ];
    const rows = filteredItems.map((item, idx) => [
      String(idx + 1),
      item.post_date,
      item.topic,
      item.content_type,
      item.por_name,
      item.description,
      item.status,
      item.approved_by ?? "",
      item.reference_url ?? "",
      item.posted_by ?? "",
    ]);
    const csv = [headers, ...rows]
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeClient.slug}-social-calendar.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Social Media Calendar"
        description="Client-wise content planning sheet with inline status, deliverables, and ownership"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={handleExportCsv}
              className="rounded-full h-9 px-3.5"
              disabled={!activeClient || filteredItems.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              onClick={openNewRowDialog}
              disabled={!activeClient}
              className="rounded-full h-9 px-4 bg-primary hover:bg-primary-hover text-primary-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Post Row
            </Button>
          </div>
        }
      />

      {/* Client Sheet Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-2">
        {clients.map((client) => {
          const isSelected = activeClient?.id === client.id;
          const count = items.filter((i) => i.client_id === client.id).length;
          return (
            <button
              key={client.id}
              type="button"
              onClick={() => setActiveClientId(client.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>{client.name}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.2 text-[10px]",
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {count}
              </span>
            </button>
          );
        })}

        {canManageClients && (
          <button
            type="button"
            onClick={() => setClientDialogOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-dashed border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Client
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search topic, brief, or POR..."
            className="pl-8 h-9 bg-surface"
          />
        </div>

        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-9 w-[150px] bg-surface">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {CONTENT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[150px] bg-surface">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {CONTENT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Spreadsheet Grid */}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
                <th className="px-3 py-3 w-12">Sl.</th>
                <th className="px-3 py-3 w-40">Post Date</th>
                <th className="px-3 py-3 w-52">Topic</th>
                <th className="px-3 py-3 w-36">Type</th>
                <th className="px-3 py-3 w-28">POR</th>
                <th className="px-3 py-3 min-w-[260px]">Description</th>
                <th className="px-3 py-3 w-36">Status</th>
                <th className="px-3 py-3 w-28">Approved By</th>
                <th className="px-3 py-3 w-24">Ref</th>
                <th className="px-3 py-3 w-28">Posted By</th>
                <th className="px-3 py-3 w-20 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-12 text-center text-muted-foreground"
                  >
                    No calendar posts found for{" "}
                    <strong className="text-foreground">
                      {activeClient?.name ?? "this client"}
                    </strong>
                    . Click <strong>Add Post Row</strong> to schedule content.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-muted/30 transition-colors align-top"
                  >
                    <td className="px-3 py-2.5 font-mono text-subtle-foreground">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium text-foreground">
                      {formatPostDate(item.post_date)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-foreground">
                      <button
                        type="button"
                        onClick={() => openEditRowDialog(item)}
                        className="text-left hover:text-primary hover:underline cursor-pointer"
                      >
                        {item.topic}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        value={item.content_type}
                        onValueChange={(val) =>
                          void handleInlinePatch(item, {
                            content_type: val as ContentType,
                          })
                        }
                      >
                        <SelectTrigger
                          className={cn(
                            "h-7 w-[124px] rounded-full border px-2.5 text-[11px] font-medium",
                            TYPE_BADGE[item.content_type]
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CONTENT_TYPES.map((t) => (
                            <SelectItem key={t} value={t}>
                              {t}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-3 py-2.5 text-foreground">
                      {item.por_name}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground leading-relaxed">
                      <button
                        type="button"
                        onClick={() => openEditRowDialog(item)}
                        className="text-left line-clamp-2 hover:text-foreground cursor-pointer"
                      >
                        {item.description || "Click to add creative brief..."}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        value={item.status}
                        onValueChange={(val) =>
                          void handleInlinePatch(item, {
                            status: val as ContentStatus,
                            ...(val === "Approved" && !item.approved_by
                              ? { approved_by: currentUserName }
                              : {}),
                            ...(val === "Posted" && !item.posted_by
                              ? { posted_by: currentUserName.split(" ")[0] }
                              : {}),
                          })
                        }
                      >
                        <SelectTrigger
                          className={cn(
                            "h-7 w-[124px] rounded-full border px-2.5 text-[11px] font-medium",
                            STATUS_BADGE[item.status]
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CONTENT_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {item.approved_by || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      {item.reference_url ? (
                        <a
                          href={item.reference_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          Link
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-subtle-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {item.posted_by || "—"}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditRowDialog(item)}
                          className="h-7 px-2 text-[11px]"
                        >
                          Edit
                        </Button>
                        {canDeleteRows && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleDeleteRow(item.id)}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-danger"
                            aria-label="Delete row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Client Sheet Dialog */}
      <Dialog open={clientDialogOpen} onOpenChange={setClientDialogOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>New Client Calendar Sheet</DialogTitle>
            <DialogDescription>
              Create a dedicated social media calendar tab for a client.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveClient(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="client-name">Client Name</Label>
              <Input
                id="client-name"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="e.g., Swaraj, Hungry, Radhika"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="client-industry">Industry (Optional)</Label>
              <Input
                id="client-industry"
                value={newClientIndustry}
                onChange={(e) => setNewClientIndustry(e.target.value)}
                placeholder="e.g., D2C Fashion, F&B"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setClientDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingClient}>
                {savingClient ? "Creating..." : "Create Sheet"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Post Row Dialog */}
      <Dialog open={rowDialogOpen} onOpenChange={setRowDialogOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Content Row" : "Add Post to Calendar"}
            </DialogTitle>
            <DialogDescription>
              Client sheet: <strong>{activeClient?.name}</strong>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveRow(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="post-date">Post Date</Label>
                <Input
                  id="post-date"
                  type="date"
                  value={formPostDate}
                  onChange={(e) => setFormPostDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={formType}
                  onValueChange={(v) => setFormType(v as ContentType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="post-topic">Topic</Label>
              <Input
                id="post-topic"
                value={formTopic}
                onChange={(e) => setFormTopic(e.target.value)}
                placeholder="e.g., Frame Collection Transition Reel"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="post-por">POR (Owner)</Label>
                <Input
                  id="post-por"
                  value={formPor}
                  onChange={(e) => setFormPor(e.target.value)}
                  placeholder="e.g., Siddharth"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={formStatus}
                  onValueChange={(v) => setFormStatus(v as ContentStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTENT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="post-desc">Description / Creative Brief</Label>
              <Textarea
                id="post-desc"
                rows={3}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Visual direction, transitions, caption notes..."
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="post-approved">Approved By</Label>
                <Input
                  id="post-approved"
                  value={formApprovedBy}
                  onChange={(e) => setFormApprovedBy(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="post-posted">Posted By</Label>
                <Input
                  id="post-posted"
                  value={formPostedBy}
                  onChange={(e) => setFormPostedBy(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="post-ref">Reference URL</Label>
                <Input
                  id="post-ref"
                  value={formReferenceUrl}
                  onChange={(e) => setFormReferenceUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRowDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingRow}>
                {savingRow ? "Saving..." : editingItem ? "Save Changes" : "Add Row"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
