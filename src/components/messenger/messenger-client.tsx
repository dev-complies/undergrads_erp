"use client";

import * as React from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Lock,
  MessageCircle,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getInitials } from "@/lib/utils";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/config";
import { enableLockscreenPush } from "@/components/shared/lockscreen-alerts";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DirectMessage, Employee } from "@/types/database";

interface MessengerClientProps {
  initialMessages: DirectMessage[];
  employees: Employee[];
  currentEmployeeId: string | null;
  currentUserName: string;
  currentRoleName: string;
  timezone: string;
}

function formatMessageTime(iso: string, timezone: string): string {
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

export function MessengerClient({
  initialMessages,
  employees,
  currentEmployeeId,
  currentUserName,
  currentRoleName,
  timezone,
}: MessengerClientProps) {
  const [messages, setMessages] = React.useState<DirectMessage[]>(initialMessages);
  const [selectedPeerId, setSelectedPeerId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [notifPermission, setNotifPermission] = React.useState<
    NotificationPermission | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });

  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const colleagues = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (e.id === currentEmployeeId) return false;
      if (e.employment_status === "terminated") return false;
      if (
        q &&
        !e.full_name.toLowerCase().includes(q) &&
        !e.designation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [employees, currentEmployeeId, search]);

  const selectedPeer =
    employees.find((e) => e.id === selectedPeerId) ?? null;

  const activeThread = React.useMemo(() => {
    if (!selectedPeerId || !currentEmployeeId) return [];
    return messages
      .filter(
        (m) =>
          (m.sender_employee_id === currentEmployeeId &&
            m.recipient_employee_id === selectedPeerId) ||
          (m.sender_employee_id === selectedPeerId &&
            m.recipient_employee_id === currentEmployeeId)
      )
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [messages, selectedPeerId, currentEmployeeId]);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeThread.length, selectedPeerId]);

  // Realtime subscription + lightweight polling fallback for live messages
  React.useEffect(() => {
    if (!currentEmployeeId || isDemoMode()) return;

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`dm-${currentEmployeeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "direct_messages",
        },
        (payload) => {
          const row = payload.new as DirectMessage | undefined;
          if (!row?.id) return;
          if (
            row.sender_employee_id !== currentEmployeeId &&
            row.recipient_employee_id !== currentEmployeeId
          ) {
            return;
          }
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === row.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = row;
              return copy;
            }
            return [...prev, row];
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentEmployeeId]);

  async function selectPeer(peerId: string) {
    setSelectedPeerId(peerId);
    const hasUnread = messages.some(
      (m) =>
        m.sender_employee_id === peerId &&
        m.recipient_employee_id === currentEmployeeId &&
        !m.read_at
    );
    if (hasUnread) {
      const nowIso = new Date().toISOString();
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_employee_id === peerId &&
          m.recipient_employee_id === currentEmployeeId &&
          !m.read_at
            ? { ...m, read_at: nowIso }
            : m
        )
      );
      await fetch("/api/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peer_employee_id: peerId }),
      }).catch(() => {});
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPeerId || !currentEmployeeId || !draft.trim()) return;
    const text = draft.trim();
    setDraft("");
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_employee_id: selectedPeerId,
          body: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to send message");
        setDraft(text);
        return;
      }
      const created: DirectMessage = data.message;
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );
    } finally {
      setSending(false);
    }
  }

  async function requestDesktopAlerts() {
    const perm = await enableLockscreenPush();
    setNotifPermission(perm);
    if (perm === "granted") {
      toast.success("Phone & desktop lockscreen alerts enabled");
    } else if (perm === "denied") {
      toast.error("Notification permission was blocked in browser settings");
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-sm h-[calc(100vh-8.5rem)] min-h-[540px] flex">
      {/* Left Colleagues Sidebar */}
      <aside className="w-full sm:w-[320px] shrink-0 border-r border-border flex flex-col bg-surface">
        {/* Current User Bar */}
        <div className="p-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar className="h-9 w-9 bg-primary text-primary-foreground">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {getInitials(currentUserName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                {currentUserName}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {currentRoleName}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Online
          </span>
        </div>

        {/* Desktop Alerts Prompt */}
        {notifPermission === "default" && (
          <div className="mx-3 mt-3 rounded-xl border border-primary/25 bg-primary-subtle/70 p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-foreground">
                  Lockscreen Alerts
                </p>
                <p className="truncate text-[10px] text-muted-foreground">
                  Tap Allow for phone &amp; desktop alerts
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => void requestDesktopAlerts()}
              className="h-7 rounded-lg px-2.5 text-[11px]"
            >
              Allow
            </Button>
          </div>
        )}

        {/* Search */}
        <div className="p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search or start new chat"
              className="h-9 pl-8 text-xs bg-background/60"
            />
          </div>
        </div>

        {/* Colleagues Header */}
        <div className="px-4 pb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-subtle-foreground">
          <span>Colleagues</span>
          <span>{colleagues.length} Active</span>
        </div>

        {/* Colleagues List */}
        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
          {colleagues.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              No colleagues found.
            </p>
          ) : (
            colleagues.map((peer) => {
              const peerMessages = messages.filter(
                (m) =>
                  (m.sender_employee_id === peer.id &&
                    m.recipient_employee_id === currentEmployeeId) ||
                  (m.sender_employee_id === currentEmployeeId &&
                    m.recipient_employee_id === peer.id)
              );
              const lastMsg = peerMessages[peerMessages.length - 1];
              const unread = peerMessages.filter(
                (m) =>
                  m.sender_employee_id === peer.id &&
                  m.recipient_employee_id === currentEmployeeId &&
                  !m.read_at
              ).length;
              const isSelected = selectedPeerId === peer.id;

              return (
                <button
                  key={peer.id}
                  type="button"
                  onClick={() => void selectPeer(peer.id)}
                  className={cn(
                    "w-full rounded-xl p-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "bg-primary-subtle border border-primary/25"
                      : "hover:bg-muted/70 border border-transparent"
                  )}
                >
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarFallback className="bg-muted text-foreground text-xs font-semibold">
                      {getInitials(peer.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {peer.full_name}
                      </p>
                      {lastMsg && (
                        <span className="text-[10px] text-subtle-foreground shrink-0">
                          {formatMessageTime(lastMsg.created_at, timezone)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="truncate text-[11px] text-muted-foreground">
                        {lastMsg ? lastMsg.body : peer.designation}
                      </p>
                      {unread > 0 && (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Chat Pane */}
      <section
        className={cn(
          "flex-1 flex flex-col bg-background/40",
          !selectedPeer && "hidden sm:flex"
        )}
      >
        {!selectedPeer ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-subtle text-primary mb-4">
              <MessageCircle className="h-7 w-7" />
            </div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              UnderGrads Messenger
            </h2>
            <p className="mt-1.5 max-w-sm text-xs text-muted-foreground leading-relaxed">
              Send and receive direct messages with your colleagues inside UnderGrads OS.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-subtle-foreground">
              <Lock className="h-3 w-3 text-emerald-500" />
              <span>Private organization-scoped messaging</span>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="px-5 py-3.5 border-b border-border bg-surface flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="bg-primary-subtle text-primary text-xs font-semibold">
                    {getInitials(selectedPeer.full_name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {selectedPeer.full_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {selectedPeer.designation} · {selectedPeer.employee_code}
                  </p>
                </div>
              </div>
            </div>

            {/* Message Thread */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-5 space-y-3"
            >
              {activeThread.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                  Say hello to {selectedPeer.full_name.split(" ")[0]} to start the conversation.
                </div>
              ) : (
                activeThread.map((msg) => {
                  const isMine = msg.sender_employee_id === currentEmployeeId;
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex",
                        isMine ? "justify-end" : "justify-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs",
                          isMine
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-surface border border-border text-foreground rounded-bl-sm"
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.body}
                        </p>
                        <div
                          className={cn(
                            "mt-1 flex items-center justify-end gap-1 text-[10px]",
                            isMine ? "text-white/75" : "text-subtle-foreground"
                          )}
                        >
                          <span>
                            {formatMessageTime(msg.created_at, timezone)}
                          </span>
                          {isMine &&
                            (msg.read_at ? (
                              <CheckCheck className="h-3 w-3" />
                            ) : (
                              <Check className="h-3 w-3" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Message Input */}
            <form
              onSubmit={(e) => void handleSend(e)}
              className="p-3.5 border-t border-border bg-surface flex items-center gap-2.5"
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${selectedPeer.full_name.split(" ")[0]}...`}
                className="flex-1 h-10 bg-background/60"
                disabled={sending}
              />
              <Button
                type="submit"
                disabled={sending || !draft.trim()}
                className="h-10 rounded-xl px-4 bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
