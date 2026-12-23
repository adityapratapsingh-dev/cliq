"use client";

import {
  Bell,
  Clapperboard,
  Home,
  LogOut,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Plus,
  PlusSquare,
  Search,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useCliq } from "@/components/CliqProvider";
import { useNotificationCenter } from "@/components/notifications/useNotificationCenter";
import { Avatar } from "@/components/ui/Primitives";
import type { TabKey } from "@/types/cliq";
import { useTheme } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useScrollDirection } from "@/lib/use-scroll-direction";
import { cx } from "@/lib/utils";

export const NAV_ITEMS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: "chatposts", label: "Home", icon: Home },
  { key: "photos", label: "Explore", icon: Search },
  { key: "videos", label: "Reels", icon: Clapperboard },
  { key: "friends", label: "Messages", icon: MessageCircle },
  { key: "profile", label: "Profile", icon: User },
];

/** The Cliq wordmark. Plain geometric type — no icon box, no tagline. */
export function CliqLogo({ className }: { className?: string }) {
  return (
    <span className={cx("select-none text-[26px] font-semibold tracking-[-0.045em] text-ink", className)}>Cliq</span>
  );
}

interface ShellHandlers {
  /** Kept optional: phones reach search through the Explore tab. */
  onOpenSearch?: () => void;
  onOpenNotifications: () => void;
}

/**
 * Fixed left sidebar (>= md).
 *
 * A 72px icon rail on tablets that widens to 240px from xl. The width lives in
 * `--rail-w` on the app shell, which also drives the content offset, so the feed
 * can never slide underneath it.
 */
export function LeftRail({
  collapsed,
  onToggle,
  onOpenSearch,
  onOpenNotifications,
}: ShellHandlers & { collapsed: boolean; onToggle: () => void }) {
  const { tab, setTab, user, logOut, setCreateOpen } = useCliq();
  const badges = useNavBadges();
  const { unreadCount } = useNotificationCenter();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-[var(--rail-w)] flex-col border-r border-hairline bg-canvas px-2.5 py-4 transition-[width] duration-200 ease-out md:flex">
      <div className={cx("mb-6 flex h-10 items-center", collapsed ? "justify-center" : "px-2")}>
        {collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Expand menu"
            title="Expand menu"
            className="grid h-9 w-9 place-items-center rounded-lg text-2xl font-bold tracking-tighter text-ink transition hover:bg-ink/[0.06]"
          >
            C
          </button>
        ) : (
          <CliqLogo />
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        <RailItem
          label="Home"
          collapsed={collapsed}
          active={tab === "chatposts"}
          onClick={() => setTab("chatposts")}
          icon={<Home size={24} strokeWidth={tab === "chatposts" ? 2.4 : 1.8} />}
          badge={badges.chatposts?.dot ? -1 : 0}
        />
        <RailItem
          label="Search"
          collapsed={collapsed}
          onClick={() => onOpenSearch?.()}
          icon={<Search size={24} strokeWidth={1.8} />}
        />
        <RailItem
          label="Explore"
          collapsed={collapsed}
          active={tab === "photos"}
          onClick={() => setTab("photos")}
          customIcon={exploreGlyph(tab === "photos")}
        />
        <RailItem
          label="Reels"
          collapsed={collapsed}
          active={tab === "videos"}
          onClick={() => setTab("videos")}
          icon={<Clapperboard size={24} strokeWidth={tab === "videos" ? 2.4 : 1.8} />}
          badge={badges.videos?.dot ? -1 : 0}
        />
        <RailItem
          label="Messages"
          collapsed={collapsed}
          active={tab === "friends"}
          onClick={() => setTab("friends")}
          icon={<MessageCircle size={24} strokeWidth={tab === "friends" ? 2.4 : 1.8} />}
          badge={badges.friends?.count ?? 0}
        />
        <RailItem
          label="Notifications"
          collapsed={collapsed}
          onClick={onOpenNotifications}
          icon={<Bell size={24} strokeWidth={1.8} />}
          badge={unreadCount}
        />
        <RailItem
          label="Create"
          collapsed={collapsed}
          onClick={() => setCreateOpen(true)}
          icon={<PlusSquare size={24} strokeWidth={1.8} />}
        />
        <RailItem
          label="Profile"
          collapsed={collapsed}
          active={tab === "profile"}
          onClick={() => setTab("profile")}
          icon={
            user ? (
              <span className={cx("block rounded-full", tab === "profile" && "ring-2 ring-ink")}>
                <Avatar user={user} size={24} />
              </span>
            ) : (
              <User size={24} strokeWidth={1.8} />
            )
          }
        />
      </nav>

      <div className="relative mt-auto flex flex-col gap-1">
        <button
          type="button"
          onClick={toggleTheme}
          className={cx(
            "flex h-11 w-full items-center rounded-lg text-[14px] text-ink transition hover:bg-ink/[0.06]",
            collapsed ? "justify-center" : "gap-3.5 px-3",
          )}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={22} strokeWidth={1.8} /> : <Moon size={22} strokeWidth={1.8} />}
          {collapsed ? null : <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>}
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="More"
          title={user?.username}
          className={cx(
            "flex h-11 w-full items-center rounded-lg transition hover:bg-ink/[0.06]",
            collapsed ? "justify-center" : "gap-3.5 px-3",
          )}
        >
          <MoreHorizontal size={22} strokeWidth={1.8} />
          {collapsed ? null : <span className="text-[14px] text-ink">More</span>}
        </button>

        {menuOpen ? (
          <>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-10 cursor-default"
            />
            <div className="cliq-pop absolute bottom-full left-0 z-20 mb-2 w-56 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] py-1.5 shadow-lg">
              <div className="flex items-center gap-3 px-4 py-2.5">
                {user ? <Avatar user={user} size={28} /> : null}
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-ink">{user?.username}</span>
                  <span className="block truncate text-[11px] text-muted">{user?.displayName}</span>
                </span>
              </div>
              <div className="my-1 h-px bg-[var(--border)]" />
              <button
                type="button"
                onClick={() => {
                  setTab("profile");
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink transition hover:bg-ink/[0.05]"
              >
                <Settings size={16} strokeWidth={1.75} /> Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  void logOut();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[var(--like)] transition hover:bg-ink/[0.05]"
              >
                <LogOut size={16} strokeWidth={1.75} /> Log out
              </button>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
}

/** Explore glyph: a 2x2 grid drawn from strokes (reads as "Explore", not "blocked"). */
function exploreGlyph(active: boolean) {
  const stroke = active ? 2.2 : 1.8;
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={stroke} aria-hidden>
      <rect x="3.2" y="3.2" width="7.2" height="7.2" rx="1.4" />
      <rect x="13.6" y="3.2" width="7.2" height="7.2" rx="1.4" />
      <rect x="3.2" y="13.6" width="7.2" height="7.2" rx="1.4" />
      <rect x="13.6" y="13.6" width="7.2" height="7.2" rx="1.4" />
    </svg>
  );
}

/** One row of the sidebar. `badge` -1 renders a dot instead of a count. */
function RailItem({
  icon,
  customIcon,
  label,
  onClick,
  collapsed,
  active,
  badge,
}: {
  icon?: ReactNode;
  customIcon?: ReactNode;
  label: string;
  onClick: () => void;
  collapsed: boolean;
  active?: boolean;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex h-11 w-full items-center rounded-lg text-[14.5px] transition-colors duration-150",
        collapsed ? "justify-center" : "gap-3.5 px-3",
        active ? "font-semibold text-ink" : "text-ink/85 hover:bg-ink/[0.05]",
      )}
    >
      <span className="relative shrink-0 transition-transform duration-150 active:scale-90">
        {customIcon ?? icon}
        {badge ? (
          badge > 0 ? (
            <span className="absolute -right-1.5 -top-1 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[var(--like)] px-1 text-[10px] font-bold text-white">
              {badge > 9 ? "9+" : badge}
            </span>
          ) : (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
          )
        ) : null}
      </span>
      {collapsed ? null : <span className="truncate">{label}</span>}
    </button>
  );
}

/**
 * Sticky mobile top bar (< md): wordmark on the left, notifications, DMs and the
 * theme switch on the right. It slides away while you read downwards and returns
 * on the first upward scroll; the wrapper keeps its 48px in flow.
 */
export function MobileTopBar({ onOpenNotifications }: { onOpenNotifications: () => void }) {
  const { user, setTab, tab } = useCliq();
  const { unreadCount } = useNotificationCenter();
  const hidden = useScrollDirection();

  return (
    <div className="sticky top-0 z-40 md:hidden">
      <header
        className={cx(
          "flex h-12 items-center justify-between border-b border-hairline bg-[var(--chrome)] px-3 backdrop-blur-xl transition-transform duration-200 ease-out",
          hidden && "-translate-y-full",
        )}
      >
        <button
          type="button"
          onClick={() => {
            if (tab === "chatposts") window.scrollTo({ top: 0, behavior: "smooth" });
            else setTab("chatposts");
          }}
          aria-label="Cliq home"
          className="flex h-full items-center pr-2 active:opacity-60"
        >
          <CliqLogo className="text-[24px]" />
        </button>

        <div className="flex items-center gap-0.5">
          <TopIcon label="Notifications" onClick={onOpenNotifications}>
            <span className="relative">
              <Bell size={23} strokeWidth={1.8} />
              {unreadCount > 0 ? (
                <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[var(--like)] ring-2 ring-[var(--chrome)]" />
              ) : null}
            </span>
          </TopIcon>
          <TopIcon label="Messages" onClick={() => setTab("friends")} active={tab === "friends"}>
            <MessageCircle size={23} strokeWidth={1.8} />
          </TopIcon>
          <ThemeToggle className="h-10 w-9" size={22} />
          <button
            type="button"
            onClick={() => setTab("profile")}
            aria-label="Profile"
            className="ml-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full active:opacity-60"
          >
            {user ? <Avatar user={user} size={26} /> : <span className="block h-6 w-6 rounded-full bg-ink/10" />}
          </button>
        </div>
      </header>
    </div>
  );
}

function TopIcon({
  children,
  label,
  onClick,
  active,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cx(
        "grid h-10 w-9 place-items-center rounded-full transition active:opacity-60",
        active ? "text-ink" : "text-ink/85",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Fixed bottom navigation (mobile only): Home · Explore · Create · Reels ·
 * Profile. Icon-only, 50px tall plus the gesture-safe inset. Tapping the tab you
 * are already on scrolls the feed back to the top.
 */
export function BottomNav() {
  const { tab, setTab, setCreateOpen, user } = useCliq();
  const badges = useNavBadges();

  function goHome() {
    if (tab === "chatposts") window.scrollTo({ top: 0, behavior: "smooth" });
    else setTab("chatposts");
  }

  return (
    <nav
      aria-label="Primary"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 select-none border-t border-hairline bg-[var(--chrome)] backdrop-blur-xl md:hidden"
    >
      <div className="flex h-[50px] items-stretch justify-around px-1">
        <MobileTab active={tab === "chatposts"} label="Home" onClick={goHome}>
          {homeGlyph(tab === "chatposts")}
        </MobileTab>
        <MobileTab active={tab === "photos"} label="Explore" onClick={() => setTab("photos")}>
          {searchGlyph(tab === "photos")}
        </MobileTab>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          aria-label="Create"
          className="grid min-w-[44px] flex-1 place-items-center transition-transform duration-100 active:scale-90"
        >
          <span className="grid h-[26px] w-[26px] place-items-center">
            <Plus size={26} strokeWidth={1.9} className="text-ink" />
          </span>
        </button>
        <MobileTab active={tab === "videos"} label="Reels" onClick={() => setTab("videos")} badge={badges.videos}>
          {reelsGlyph(tab === "videos")}
        </MobileTab>
        <MobileTab active={tab === "profile"} label="Profile" onClick={() => setTab("profile")}>
          {user ? (
            <span className={cx("block rounded-full", tab === "profile" && "ring-2 ring-ink ring-offset-2 ring-offset-[var(--chrome)]")}>
              <Avatar user={user} size={24} />
            </span>
          ) : (
            <User size={23} strokeWidth={1.8} />
          )}
        </MobileTab>
      </div>
    </nav>
  );
}

function MobileTab({
  active,
  label,
  onClick,
  children,
  badge,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
  badge?: { count: number; dot: boolean };
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cx(
        "relative flex min-w-[44px] flex-1 items-center justify-center transition active:scale-90",
        active ? "text-ink" : "text-ink/80",
      )}
    >
      <span className="relative">
        {children}
        {badge?.count ? (
          <span className="absolute -right-2 -top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-[var(--like)] px-1 text-[9px] font-bold text-white">
            {badge.count > 9 ? "9+" : badge.count}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/* Monochrome glyphs drawn as strokes so the active state reads as "filled". */

function homeGlyph(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" width="23" height="23" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth={active ? 1.4 : 1.8} aria-hidden>
      <path d="M3.6 10.4 12 3.6l8.4 6.8V20a1 1 0 0 1-1 1h-4.9v-6.1H9.5V21H4.6a1 1 0 0 1-1-1z" strokeLinejoin="round" />
    </svg>
  );
}

function searchGlyph(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth={active ? 2.4 : 1.9} aria-hidden>
      <circle cx="10.6" cy="10.6" r="6.6" />
      <path d="m15.6 15.6 4.4 4.4" strokeLinecap="round" />
    </svg>
  );
}

function reelsGlyph(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} aria-hidden>
      <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4.4" />
      <path d="M3.6 8.4h16.8M8.4 3.6l3.1 4.8M14.9 3.6l3.1 4.8" strokeLinecap="round" />
      <path d="m10.6 12.2 4.2 2.5-4.2 2.5z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Red-dot state for every nav item.
 *
 * Messages shows a numeric badge (unread DMs + pending Cliq requests). The feed
 * tabs show a plain dot when a post newer than the last time you opened that tab
 * exists, and it clears as soon as you switch to the tab.
 */
export function useNavBadges(): Partial<Record<TabKey, { count: number; dot: boolean }>> {
  const { tab, counts, lastSeen, feedLatest } = useCliq();

  const chatCount = counts.messages + counts.pendingRequests;

  return {
    friends: { count: chatCount, dot: chatCount > 0 },
    videos: {
      count: 0,
      dot: (feedLatest.video ?? "") > (lastSeen.video ?? "") && tab !== "videos",
    },
    photos: {
      count: 0,
      dot: (feedLatest.photo ?? "") > (lastSeen.photo ?? "") && tab !== "photos",
    },
    chatposts: {
      count: 0,
      dot: (feedLatest.chat ?? "") > (lastSeen.chatposts ?? "") && tab !== "chatposts",
    },
  };
}
