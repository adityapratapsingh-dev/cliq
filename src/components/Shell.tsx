"use client";

import {
  Bell,
  LayoutGrid,
  Film,
  Home,
  Image as ImageIcon,
  LogOut,
  Moon,
  MessageSquare,
  PanelLeftClose,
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
  { key: "chatposts", label: "Chat Posts", icon: Home },
  { key: "photos", label: "Photos", icon: ImageIcon },
  { key: "videos", label: "Videos", icon: Film },
  { key: "friends", label: "Chats", icon: MessageSquare },
  { key: "profile", label: "Profile", icon: User },
];

/** The Cliq wordmark. Plain geometric type — no icon box, no tagline. */
export function CliqLogo({ className }: { className?: string }) {
  return <span className={cx("text-2xl font-bold tracking-tight text-ink", className)}>Cliq</span>;
}

interface ShellHandlers {
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
}

/**
 * Fixed left navigation rail.
 *
 * Collapsible: the labelled 240px rail folds down to a 68px icon rail, and the
 * choice is remembered. The width comes from `--rail-w`, which the app shell
 * also uses for its content offset, so the feed can never slide underneath it.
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
    <aside className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-[var(--rail-w)] flex-col border-r border-hairline bg-canvas px-2.5 py-3 transition-[width] duration-200 ease-out md:flex">
      <div className={cx("mb-3 flex h-11 items-center", collapsed ? "justify-center" : "justify-between pl-2")}>
        {collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Expand menu"
            title="Expand menu"
            className="grid h-9 w-9 place-items-center rounded-xl text-xl font-bold text-ink transition hover:bg-ink/[0.06]"
          >
            C
          </button>
        ) : (
          <>
            <CliqLogo />
            <button
              type="button"
              onClick={onToggle}
              aria-label="Collapse menu"
              title="Collapse menu"
              className="grid h-9 w-9 place-items-center rounded-xl text-muted transition hover:bg-ink/[0.06] hover:text-ink"
            >
              <PanelLeftClose size={19} strokeWidth={1.75} />
            </button>
          </>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-0.5">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          const badge = badges[key];
          return (
            <RailItem
              key={key}
              label={label}
              collapsed={collapsed}
              active={active}
              onClick={() => setTab(key)}
              icon={
                key === "profile" && user ? (
                  <span className={cx("block rounded-full", active && "ring-2 ring-ink")}>
                    <Avatar user={user} size={26} />
                  </span>
                ) : (
                  <Icon size={24} strokeWidth={active ? 2.4 : 1.75} />
                )
              }
              badge={badge?.count ?? (badge?.dot ? -1 : 0)}
            />
          );
        })}

        <div className="my-1.5 h-px bg-ink/[0.06]" />

        <RailItem
          label="Search"
          collapsed={collapsed}
          onClick={onOpenSearch}
          icon={<Search size={24} strokeWidth={1.75} />}
        />
        <RailItem
          label="Notifications"
          collapsed={collapsed}
          onClick={onOpenNotifications}
          icon={<Bell size={24} strokeWidth={1.75} />}
          badge={unreadCount}
        />
        <RailItem
          label="Create"
          collapsed={collapsed}
          onClick={() => setCreateOpen(true)}
          icon={<PlusSquare size={24} strokeWidth={1.75} />}
        />
      </nav>

      <div className="relative mt-auto">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Account menu"
          title={user?.username}
          className={cx(
            "flex w-full items-center rounded-xl p-1.5 transition hover:bg-ink/[0.06]",
            collapsed ? "justify-center" : "gap-3",
          )}
        >
          {user ? <Avatar user={user} size={32} /> : <span className="block h-8 w-8 rounded-full bg-ink/10" />}
          {collapsed ? null : (
            <>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-ink">{user?.username}</span>
                <span className="block truncate text-[11px] text-muted">View profile</span>
              </span>
              <Settings size={16} strokeWidth={1.75} className="text-muted" />
            </>
          )}
        </button>

        {menuOpen ? (
          <>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-10 cursor-default"
            />
            <div className="cliq-pop absolute bottom-full left-0 z-20 mb-2 w-52 overflow-hidden rounded-xl border border-hairline bg-surface py-1 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setTab("profile");
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink/90 transition hover:bg-ink/10"
              >
                <Settings size={16} strokeWidth={1.75} /> Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink/90 transition hover:bg-ink/10"
              >
                {theme === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
                {theme === "dark" ? "Light theme" : "Dark theme"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void logOut();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[var(--like)] transition hover:bg-ink/10"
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

/** One row of the rail. `badge` -1 renders a dot instead of a count. */
function RailItem({
  icon,
  label,
  onClick,
  collapsed,
  active,
  badge,
}: {
  icon: ReactNode;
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
        "flex h-11 w-full items-center rounded-xl text-[15px] transition-colors",
        collapsed ? "justify-center" : "gap-4 px-3",
        active
          ? "bg-ink/[0.08] font-semibold text-ink"
          : "font-normal text-ink/70 hover:bg-ink/[0.05] hover:text-ink",
      )}
    >
      <span className="relative shrink-0">
        {icon}
        {badge ? (
          badge > 0 ? (
            <span className="absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--on-accent)]">
              {badge > 9 ? "9+" : badge}
            </span>
          ) : (
            <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
          )
        ) : null}
      </span>
      {collapsed ? null : <span className="truncate">{label}</span>}
    </button>
  );
}

/**
 * Sticky mobile top app bar (< md).
 *
 * Translucent so the feed scrolls under it, and it slides out of the way while
 * you read downwards, returning on the first upward scroll. The wrapper keeps
 * the bar's 48px in flow so nothing below it shifts.
 */
export function MobileTopBar({ onOpenSearch, onOpenNotifications }: ShellHandlers) {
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
          className="flex h-11 items-center pr-2 active:opacity-70"
        >
          <CliqLogo className="text-lg font-semibold tracking-tight" />
        </button>

        <div className="flex items-center">
          <TopIcon label="Search" onClick={onOpenSearch}>
            <Search size={22} strokeWidth={1.75} />
          </TopIcon>
          <TopIcon label="Reels" onClick={() => setTab("videos")} active={tab === "videos"}>
            <Film size={22} strokeWidth={1.75} />
          </TopIcon>
          <ThemeToggle className="h-11 w-9" size={22} />
          <TopIcon label="Notifications" onClick={onOpenNotifications}>
            <span className="relative">
              <Bell size={22} strokeWidth={1.75} />
              {unreadCount > 0 ? (
                <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-canvas" />
              ) : null}
            </span>
          </TopIcon>
          <button
            type="button"
            onClick={() => setTab("profile")}
            aria-label="Profile"
            className="ml-1 grid h-11 w-10 shrink-0 place-items-center rounded-full active:opacity-70"
          >
            {user ? <Avatar user={user} size={28} /> : <span className="block h-7 w-7 rounded-full bg-ink/10" />}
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
        "grid h-11 w-9 place-items-center rounded-full transition-opacity duration-100 active:opacity-60",
        active ? "text-ink" : "text-ink/70",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Fixed bottom navigation (mobile only).
 *
 * Icon-only, five destinations: Home · Explore · Create · Chats · Profile. Create
 * is the one accent-filled control on the screen, so it reads as the primary
 * action. Tapping the tab you are already on returns the feed to the top.
 */
export function BottomNav() {
  const { tab, setTab, setCreateOpen } = useCliq();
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
      <div className="flex h-[50px] items-stretch justify-around">
        <MobileTab active={tab === "chatposts"} label="Home" Icon={Home} onClick={goHome} badge={badges.chatposts} />
        <MobileTab
          active={tab === "photos" || tab === "videos"}
          label="Explore"
          Icon={LayoutGrid}
          onClick={() => setTab("photos")}
          badge={badges.photos}
        />
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          aria-label="Create"
          className="grid min-w-[44px] place-items-center active:scale-95 active:opacity-80 transition-transform duration-100"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
            <Plus size={20} strokeWidth={2.4} />
          </span>
        </button>
        <MobileTab
          active={tab === "friends"}
          label="Chats"
          Icon={MessageSquare}
          onClick={() => setTab("friends")}
          badge={badges.friends}
        />
        <MobileTab active={tab === "profile"} label="Profile" Icon={User} onClick={() => setTab("profile")} />
      </div>
    </nav>
  );
}

function MobileTab({
  active,
  label,
  Icon,
  onClick,
  badge,
}: {
  active: boolean;
  label: string;
  Icon: typeof Home;
  onClick: () => void;
  badge?: { count: number; dot: boolean };
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cx(
        "relative flex min-w-[44px] flex-1 items-center justify-center active:opacity-60 transition-opacity duration-100",
        active ? "text-ink" : "text-muted",
      )}
    >
      <span className="relative">
        <Icon size={24} strokeWidth={active ? 2.3 : 1.7} />
        {badge?.count ? (
          <span className="absolute -right-2 -top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold text-[var(--on-accent)] ring-2 ring-canvas">
            {badge.count > 9 ? "9+" : badge.count}
          </span>
        ) : badge?.dot ? (
          <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
        ) : null}
      </span>
    </button>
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
