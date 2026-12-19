"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bell, CheckCheck, Megaphone, Pin, Plus } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { announcementSchema } from "@/lib/validations/schemas";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatRelativeTime } from "@/lib/date";
import type { Announcement, NotificationItem } from "@/types/database";

type AnnouncementValues = z.infer<typeof announcementSchema>;

interface NotificationsClientProps {
  initialNotifications: NotificationItem[];
  initialAnnouncements: Announcement[];
  canManageAnnouncements: boolean;
}

export function NotificationsClient({
  initialNotifications,
  initialAnnouncements,
  canManageAnnouncements,
}: NotificationsClientProps) {
  const [notifications, setNotifications] =
    React.useState<NotificationItem[]>(initialNotifications);
  const [announcements, setAnnouncements] =
    React.useState<Announcement[]>(initialAnnouncements);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      title: "",
      content: "",
      category: "general",
      is_pinned: false,
    },
  });

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read" }),
    });
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: now }))
    );
    toast.success("All notifications marked as read");
  }

  async function onPublish(values: AnnouncementValues) {
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Unable to publish announcement");
      return;
    }
    setAnnouncements((prev) => [data.announcement, ...prev]);
    form.reset();
    setDialogOpen(false);
    toast.success("Announcement published");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications & Announcements"
        description="Personal alerts and company-wide communications"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </Button>
            {canManageAnnouncements && (
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                New Announcement
              </Button>
            )}
          </>
        }
      />

      <Tabs defaultValue="notifications">
        <TabsList>
          <TabsTrigger value="notifications">
            Inbox ({notifications.filter((n) => !n.read_at).length} unread)
          </TabsTrigger>
          <TabsTrigger value="announcements">
            Announcements ({announcements.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notifications">
          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications"
              description="System alerts and team updates will appear here."
            />
          ) : (
            <Card className="divide-y divide-border">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className="flex items-start justify-between gap-4 px-4 py-3.5"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {!notif.read_at && (
                        <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                      )}
                      <p className="text-[13px] font-medium text-foreground">
                        {notif.title}
                      </p>
                      <Badge variant="outline" className="capitalize">
                        {notif.category}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{notif.body}</p>
                    {notif.action_url && (
                      <Link
                        href={notif.action_url}
                        className="inline-block text-xs text-primary hover:underline pt-0.5"
                      >
                        Open record →
                      </Link>
                    )}
                  </div>
                  <span className="text-[11px] text-subtle-foreground shrink-0">
                    {formatRelativeTime(notif.created_at)}
                  </span>
                </div>
              ))}
            </Card>
          )}
        </TabsContent>

        <TabsContent value="announcements" className="space-y-3">
          {announcements.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No announcements yet"
              description="Company-wide announcements published by leadership or HR appear here."
            />
          ) : (
            announcements.map((ann) => (
              <Card key={ann.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {ann.is_pinned && (
                      <Pin className="h-3.5 w-3.5 text-primary shrink-0" />
                    )}
                    <h3 className="text-[14px] font-semibold text-foreground">
                      {ann.title}
                    </h3>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {ann.category}
                  </Badge>
                </div>
                <p className="text-[13px] text-muted-foreground leading-relaxed">
                  {ann.content}
                </p>
                <p className="text-[11px] text-subtle-foreground">
                  Published by {ann.created_by_name ?? "Admin"} ·{" "}
                  {formatRelativeTime(ann.published_at)}
                </p>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Publish Announcement</DialogTitle>
            <DialogDescription>
              Share an update across the UnderGrads Media workspace.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onPublish)} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="ann_title">Title</Label>
              <Input
                id="ann_title"
                placeholder="e.g. Updated Studio Booking Guidelines"
                {...form.register("title")}
              />
              {form.formState.errors.title && (
                <p className="text-[11px] text-danger">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={form.watch("category")}
                onValueChange={(val) =>
                  form.setValue(
                    "category",
                    val as AnnouncementValues["category"]
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  <SelectItem value="policy">Policy</SelectItem>
                  <SelectItem value="event">Event</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ann_content">Message</Label>
              <Textarea
                id="ann_content"
                rows={4}
                placeholder="Write the announcement details..."
                {...form.register("content")}
              />
              {form.formState.errors.content && (
                <p className="text-[11px] text-danger">
                  {form.formState.errors.content.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="ann_pin" className="cursor-pointer">
                Pin to top of dashboard
              </Label>
              <Switch
                id="ann_pin"
                checked={form.watch("is_pinned")}
                onCheckedChange={(val) => form.setValue("is_pinned", val)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Publishing..." : "Publish"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
