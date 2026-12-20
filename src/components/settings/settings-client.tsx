"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import type { z } from "zod";
import { companySettingsSchema } from "@/lib/validations/schemas";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Organization, OrganizationSettings } from "@/types/database";

type SettingsFormValues = z.infer<typeof companySettingsSchema>;

interface SettingsClientProps {
  initialOrganization: Organization;
  initialSettings: OrganizationSettings;
}

const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
];

export function SettingsClient({
  initialOrganization,
  initialSettings,
}: SettingsClientProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(companySettingsSchema),
    defaultValues: {
      name: initialOrganization.name,
      email: initialOrganization.email ?? "",
      website_url: initialOrganization.website_url ?? "",
      office_address: initialOrganization.office_address ?? "",
      office_city: initialOrganization.office_city ?? "",
      office_country: initialOrganization.office_country ?? "India",
      timezone: initialSettings.timezone,
      date_format: initialSettings.date_format,
      time_format: initialSettings.time_format,
      default_theme: initialSettings.default_theme,
      notify_on_employee_join: initialSettings.notify_on_employee_join,
      notify_on_invitation_accepted:
        initialSettings.notify_on_invitation_accepted,
      notify_on_announcement: initialSettings.notify_on_announcement,
    },
  });

  async function onSubmit(values: SettingsFormValues) {
    setServerError(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (res.status === 401) {
      toast.error("Your session expired. Please sign in again.");
      router.push("/login");
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || "Unable to save settings");
      return;
    }
    setTheme(values.default_theme);
    toast.success("Company settings updated");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Company Settings"
        description="Centralized organization identity, timezone, localization, and notification defaults"
      />

      {serverError && (
        <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
          {serverError}
        </div>
      )}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 max-w-3xl">
        {/* Organization Identity */}
        <Card>
          <CardHeader>
            <CardTitle>Organization Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="company_name">Company Name</Label>
                <Input id="company_name" {...form.register("name")} />
                {form.formState.errors.name && (
                  <p className="text-[11px] text-danger">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company_email">Company Email</Label>
                <Input id="company_email" {...form.register("email")} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="website_url">Website URL</Label>
                <Input id="website_url" {...form.register("website_url")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="office_city">Office City</Label>
                <Input id="office_city" {...form.register("office_city")} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="office_address">Office Address</Label>
                <Input id="office_address" {...form.register("office_address")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="office_country">Country</Label>
                <Input id="office_country" {...form.register("office_country")} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Localization & Display */}
        <Card>
          <CardHeader>
            <CardTitle>Timezone & Display</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              All timestamps are stored in UTC and formatted in the configured company timezone.
            </p>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Company Timezone</Label>
              <Select
                value={form.watch("timezone")}
                onValueChange={(val) => form.setValue("timezone", val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Time Format</Label>
              <Select
                value={form.watch("time_format")}
                onValueChange={(val) =>
                  form.setValue("time_format", val as "12h" | "24h")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12h">12-hour (AM/PM)</SelectItem>
                  <SelectItem value="24h">24-hour</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Default Theme</Label>
              <Select
                value={form.watch("default_theme")}
                onValueChange={(val) =>
                  form.setValue(
                    "default_theme",
                    val as "light" | "dark" | "system"
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">System</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card>
          <CardHeader>
            <CardTitle>Notification Preferences</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-foreground">
                  New employee onboarding
                </p>
                <p className="text-xs text-muted-foreground">
                  Notify admins when a new employee is added to the workspace.
                </p>
              </div>
              <Switch
                checked={form.watch("notify_on_employee_join")}
                onCheckedChange={(val) =>
                  form.setValue("notify_on_employee_join", val)
                }
              />
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-foreground">
                  Invitation accepted
                </p>
                <p className="text-xs text-muted-foreground">
                  Notify HR when an invited candidate completes account setup.
                </p>
              </div>
              <Switch
                checked={form.watch("notify_on_invitation_accepted")}
                onCheckedChange={(val) =>
                  form.setValue("notify_on_invitation_accepted", val)
                }
              />
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-foreground">
                  Company announcements
                </p>
                <p className="text-xs text-muted-foreground">
                  Broadcast announcements to all active organization members.
                </p>
              </div>
              <Switch
                checked={form.watch("notify_on_announcement")}
                onCheckedChange={(val) =>
                  form.setValue("notify_on_announcement", val)
                }
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>
    </div>
  );
}
