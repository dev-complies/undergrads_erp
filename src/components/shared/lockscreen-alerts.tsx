"use client";

import * as React from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/config";
import type { DirectMessage, Employee, NotificationItem } from "@/types/database";

interface LockscreenAlertsProps {
  currentEmployeeId: string | null;
  currentMembershipId: string;
  employees: Pick<Employee, "id" | "full_name">[];
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function showLockscreenNotification(options: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(options.title, {
        body: options.body,
        icon: "/brand/ug-monogram.png",
        badge: "/brand/ug-monogram.png",
        tag: options.tag ?? "undergrads-os",
        data: { url: options.url ?? "/" },
      });
      return;
    }
  } catch {
    // Fallback to Notification API below
  }

  try {
    new Notification(options.title, {
      body: options.body,
      icon: "/brand/ug-monogram.png",
      tag: options.tag ?? "undergrads-os",
    });
  } catch {
    // Ignore on browsers that require ServiceWorkerRegistration.showNotification
  }
}

export async function enableLockscreenPush(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied";
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm;

  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (vapidKey && "pushManager" in reg) {
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
        const json = sub.toJSON();
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: sub.endpoint,
            keys: json.keys,
          }),
        });
      }
      await showLockscreenNotification({
        title: "UnderGrads OS Alerts Active",
        body: "You will now receive lockscreen alerts for new messages and approvals.",
        url: "/messenger",
        tag: "undergrads-welcome",
      });
    } catch {
      // Service worker registration fallback
    }
  }
  return perm;
}

export function LockscreenAlerts({
  currentEmployeeId,
  currentMembershipId,
  employees,
}: LockscreenAlertsProps) {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  React.useEffect(() => {
    if (isDemoMode() || !currentEmployeeId) return;

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`lockscreen-${currentEmployeeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
        },
        (payload) => {
          const msg = payload.new as DirectMessage | undefined;
          if (!msg || msg.recipient_employee_id !== currentEmployeeId) return;
          const sender = employees.find((e) => e.id === msg.sender_employee_id);
          void showLockscreenNotification({
            title: sender ? `Message from ${sender.full_name}` : "New Team Message",
            body: msg.body,
            url: "/messenger",
            tag: `dm-${msg.sender_employee_id}`,
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          const notif = payload.new as NotificationItem | undefined;
          if (!notif || notif.recipient_membership_id !== currentMembershipId) {
            return;
          }
          void showLockscreenNotification({
            title: notif.title,
            body: notif.body,
            url: notif.action_url ?? "/notifications",
            tag: `notif-${notif.id}`,
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentEmployeeId, currentMembershipId, employees]);

  return null;
}
