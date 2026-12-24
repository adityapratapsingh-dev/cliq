"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Heart,
  MessageCircle,
  MessageSquare,
  Rocket,
  UserPlus,
  X,
} from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { Avatar, Spinner } from "@/components/ui/Primitives";
import { MediaThumb } from "@/components/ui/MediaThumb";
import { useNotificationCenter } from "@/components/notifications/useNotificationCenter";
import { enableBrowserNotifications, browserNotificationsEnabled } from "@/lib/browser-notify";
import type { CliqNotification, NotificationKind, TabKey } from "@/types/cliq";
import { cx, relativeTime } from "@/lib/utils";
import { usePageBack } from "@/lib/use-page-back";

type Filter = "all" | "likes" | "comments" | "cliqs";

/** Maps a notification kind onto its badge icon + colour. */
function badgeFor(kind: NotificationKind) {
  switch (kind) {
    case "like":
      return { icon: <Heart size={11} className="fill-current" />, className: "bg-[var(--like)]" };
    case "dislike":
      return { icon: <Heart size={11} className="fill-current" />, className: "bg-[var(--down)]" };
    case "upgrade":
      return { icon: <Rocket size={11} />, className: "bg-[var(--up)]" };
    case "downgrade":
      return { icon: <Rocket size={11} className="rotate-180" />, className: "bg-[var(--down)]" };
    case "comment":
    case "reply":
      return { icon: <MessageCircle size={11} />, className: "bg-[var(--accent)]" };
    case "friend_request":
    case "friend_accept":
    case "cliqup":
      return { icon: <UserPlus size={11} />, className: "bg-[var(--accent)]" };
    default:
      return { icon: <MessageSquare size={11} />, className: "bg-surface-2" };
  }
}

function matchesFilter(n: CliqNotification, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "likes") return ["like", "dislike", "upgrade", "downgrade", "poll_vote"].includes(n.kind);
  if (filter === "comments") return ["comment", "reply"].includes(n.kind);
  return ["friend_request", "friend_accept", "cliqup"].includes(n.kind);
}

/** Buckets a notification into New / Today / Earlier. */
function bucketOf(n: CliqNotification, now: number): "new" | "today" | "earlier" {
  if (!n.isRead) return "new";
  const then = new Date(n.createdAt).getTime();
  if (Number.isNaN(then)) return "earlier";
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  return then >= startOfToday ? "today" : "earlier";
}

/**
 * Slide-out Notifications panel.
 *
 * Right-hand drawer on desktop, full-screen sheet on mobile. Filterable and
 * grouped, with inline "Follow back" for Cliq requests.
 */
export function NotificationCenter({
  onClose,
  onNavigate,
}: {
  onClose: () => void;
  onNavigate: (tab: TabKey) => void;
}) {
  const { setTab, openChat, apiError, toast } = useCliq();
  const closePage = usePageBack(true, onClose);
  const { notifications, counts, isLoading, markRead, refresh } = useNotificationCenter();
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pushOn, setPushOn] = useState(() => browserNotificationsEnabled());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const now = Date.now();
  /*
   * Consecutive messages from the same person collapse into one row ("sent you
   * 3 messages") — a chatty friend used to bury every other notification.
   */
  const filtered = useMemo(() => {
    const rows: (CliqNotification & { count?: number })[] = [];
    for (const n of notifications.filter((item) => matchesFilter(item, filter))) {
      const last = rows[rows.length - 1];
      if (n.kind === "message" && last?.kind === "message" && last.actor?.id === n.actor?.id) {
        last.count = (last.count ?? 1) + 1;
        continue;
      }
      rows.push({ ...n });
    }
    return rows;
  }, [notifications, filter]);

  const groups = useMemo(() => {
    const buckets: Record<"new" | "today" | "earlier", (CliqNotification & { count?: number })[]> = {
      new: [],
      today: [],
      earlier: [],
    };
    for (const n of filtered) buckets[bucketOf(n, now)].push(n);
    return buckets;
  }, [filtered, now]);

  async function openNotification(n: CliqNotification) {
    setBusyId(n.id);
    void markRead(n.id);
    try {
      if (n.kind === "message") {
        // A message notification should land in that conversation, not the inbox.
        if (n.actor) openChat(n.actor);
        else setTab("friends");
      }
      else if (n.post?.type === "video") setTab("videos");
      else if (n.post?.type === "photo") setTab("photos");
      else if (n.post?.type === "chat") setTab("chatposts");
      else if (["friend_request", "friend_accept", "cliqup"].includes(n.kind)) setTab("friends");
      onNavigate(n.kind === "message" ? "friends" : "chatposts");
      onClose();
    } catch (error) {
      apiError(error);
    } finally {
      setBusyId(null);
    }
  }

  /** Follow a Cliq request straight from the row. */
  async function cliqBack(n: CliqNotification) {
    if (!n.actor) return;
    setBusyId(n.id);
    try {
      await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", userId: n.actor.id }),
      });
      toast(`Follow request sent to @${n.actor.username}`, "success");
      void markRead(n.id);
      void refresh();
    } catch (error) {
      apiError(error);
    } finally {
      setBusyId(null);
    }
  }

  async function enablePush() {
    const granted = await enableBrowserNotifications();
    setPushOn(granted);
    toast(granted ? "Notifications enabled" : "Notifications blocked in your browser", granted ? "success" : "danger");
  }

  const tabs: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "likes", label: "Likes" },
    { key: "comments", label: "Comments" },
    { key: "cliqs", label: "Follows" },
  ];

  return (
    <div className="fixed inset-0 z-[85]" onClick={onClose}>
      {/* Dim the page on phones; on desktop the panel floats beside the rail
          with no scrim, the way an activity fly-out should feel. */}
      <div className="absolute inset-0 bg-black/50 md:hidden" />
      <div
        data-testid="notification-center"
        role="dialog"
        aria-label="Notifications"
        onClick={(e) => e.stopPropagation()}
        className="cliq-notif pb-safe absolute inset-0 flex h-dvh flex-col overflow-hidden bg-canvas md:inset-auto md:left-[calc(var(--rail-w,68px)+10px)] md:top-3 md:h-auto md:max-h-[min(640px,calc(100dvh-24px))] md:w-[380px] md:rounded-2xl md:border md:border-hairline md:bg-surface md:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)]"
      >
        <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-hairline px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closePage}
              aria-label="Back"
              className="-ml-2 grid h-9 w-9 place-items-center rounded-full text-ink/70 transition active:scale-90 md:hidden"
            >
              <ArrowLeft size={20} strokeWidth={1.75} />
            </button>
            <p className="text-[15px] font-semibold text-ink">Notifications</p>
            {counts.notifications > 0 ? (
              <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--accent)] px-1 text-[11px] font-bold text-[var(--on-accent)]">
                {counts.notifications > 9 ? "9+" : counts.notifications}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => void enablePush()}
              aria-label="Enable browser notifications"
              title={pushOn ? "Notifications on" : "Enable notifications"}
              className={cx(
                "grid h-8 w-8 place-items-center rounded-full transition",
                pushOn ? "text-[var(--accent)]" : "text-muted hover:text-ink/90",
              )}
            >
              {pushOn ? <BellRing size={18} strokeWidth={1.75} /> : <Bell size={18} strokeWidth={1.75} />}
            </button>
            <button
              type="button"
              onClick={() => void markRead()}
              disabled={counts.notifications === 0}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--accent)] transition hover:text-ink disabled:opacity-40"
            >
              Mark all read
            </button>
            <button
              type="button"
              onClick={closePage}
              aria-label="Close"
              className="hidden h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-ink/5 hover:text-ink/90 md:grid"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex shrink-0 gap-2 border-b border-hairline px-3 py-2">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cx(
                "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition",
                filter === key ? "bg-ink text-canvas" : "bg-surface text-muted hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="cliq-scroll flex-1 overflow-y-auto p-2">
          {isLoading && notifications.length === 0 ? (
            <p className="flex items-center gap-2 px-3 py-8 text-xs text-muted">
              <Spinner /> Loading...
            </p>
          ) : filtered.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-muted">
              No activity yet.
              <br />
              Likes, comments and follows will land here.
            </p>
          ) : (
            (["new", "today", "earlier"] as const).map((bucket) =>
              groups[bucket].length === 0 ? null : (
                <div key={bucket} className="mb-1">
                  <p className="px-2 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {bucket === "new" ? "New" : bucket === "today" ? "Today" : "Earlier"}
                  </p>
                  {groups[bucket].map((n) => {
                    const badge = badgeFor(n.kind);
                    const isCliq = ["friend_request", "friend_accept", "cliqup"].includes(n.kind);
                    return (
                      <div
                        key={n.id}
                        className={cx(
                          "flex items-center gap-3 rounded-lg p-2.5 transition hover:bg-ink/[0.04]",
                          !n.isRead && "bg-surface",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => void openNotification(n)}
                          className="relative shrink-0 rounded-full"
                          aria-label="Open"
                        >
                          {n.actor ? <Avatar user={n.actor} size={40} /> : <span className="h-10 w-10 rounded-full bg-ink/10" />}
                          <span
                            className={cx(
                              "absolute -bottom-0.5 -right-0.5 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-black text-ink",
                              badge.className,
                            )}
                          >
                            {badge.icon}
                          </span>
                        </button>

                        <button type="button" onClick={() => void openNotification(n)} className="min-w-0 flex-1 text-left">
                          <span className="line-clamp-2 block text-sm leading-snug text-ink/90">
                            <span className="font-semibold text-ink">@{n.actor?.username ?? "someone"}</span>{" "}
                            {n.count && n.count > 1 ? `sent you ${n.count} messages` : n.text}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">{relativeTime(n.createdAt)}</span>
                        </button>

                        {isCliq && n.actor ? (
                          <button
                            type="button"
                            onClick={() => void cliqBack(n)}
                            disabled={busyId === n.id}
                            className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--on-accent)] transition hover:bg-[var(--accent-2)] disabled:opacity-50"
                          >
                            {busyId === n.id ? <Spinner className="h-3 w-3" /> : "Follow"}
                          </button>
                        ) : n.kind === "message" ? (
                          <button
                            type="button"
                            onClick={() => void openNotification(n)}
                            className="shrink-0 rounded-lg bg-ink/10 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink/15"
                          >
                            Reply
                          </button>
                        ) : n.post ? (
                          <button
                            type="button"
                            onClick={() => void openNotification(n)}
                            className="shrink-0 overflow-hidden rounded-md"
                            aria-label="Open post"
                          >
                            {n.post.mediaUrl && n.post.type !== "chat" ? (
                              <span className="block h-11 w-11 overflow-hidden rounded-md">
                                <MediaThumb url={n.post.mediaUrl} type={n.post.type} alt="" />
                              </span>
                            ) : (
                              <span className="grid h-11 w-11 place-items-center rounded-md border border-hairline p-1">
                                <span className="line-clamp-2 text-[8px] leading-tight text-muted">
                                  {n.post.content || "post"}
                                </span>
                              </span>
                            )}
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ),
            )
          )}
        </div>
      </div>
    </div>
  );
}
