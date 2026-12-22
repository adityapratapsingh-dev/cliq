"use client";

import {
  Bell,
  Film,
  Image as ImageIcon,
  Home,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  Plus,
  PlusSquare,
  Search,
  Settings,
  User,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useCliq } from "@/components/CliqProvider";
import { useNotificationCenter } from "@/components/notifications/useNotificationCenter";
import { Avatar } from "@/components/ui/Primitives";
import type { TabKey } from "@/types/cliq";
import { cx } from "@/lib/utils";

export const NAV_ITEMS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: "chatposts", label: "Chat Posts", icon: Home },
  { key: "photos", label: "Photos", icon: ImageIcon },
  { key: "videos", label: "Videos", icon: Film },
  { key: "friends", label: "Chats", icon: MessageSquare },
  { key: "profile", label: "Profile", icon: User },
];

/** The Cliq wordmark. Plain geometric type — no icon box, no tagline. */
export function CliqLogo() {
  return <span className="text-2xl font-bold tracking-tight text-white">Cliq</span>;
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
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-[var(--rail-w)] flex-col border-r border-[#262626] bg-[#09090b] px-2.5 py-3 transition-[width] duration-200 ease-out md:flex">
      <div className={cx("mb-3 flex h-11 items-center", collapsed ? "justify-center" : "justify-between pl-2")}>
        {collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Expand menu"
            title="Expand menu"
            className="grid h-9 w-9 place-items-center rounded-xl text-xl font-bold text-white transition hover:bg-white/[0.06]"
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
              className="grid h-9 w-9 place-items-center rounded-xl text-zinc-500 transition hover:bg-white/[0.06] hover:text-white"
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
                  <span className={cx("block rounded-full", active && "ring-2 ring-white")}>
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

        <div className="my-1.5 h-px bg-white/[0.06]" />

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
            "flex w-full items-center rounded-xl p-1.5 transition hover:bg-white/[0.06]",
            collapsed ? "justify-center" : "gap-3",
          )}
        >
          {user ? <Avatar user={user} size={32} /> : <span className="block h-8 w-8 rounded-full bg-zinc-800" />}
          {collapsed ? null : (
            <>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-zinc-100">{user?.username}</span>
                <span className="block truncate text-[11px] text-zinc-500">View profile</span>
              </span>
              <Settings size={16} strokeWidth={1.75} className="text-zinc-500" />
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
            <div className="cliq-pop absolute bottom-full left-0 z-20 mb-2 w-52 overflow-hidden rounded-xl border border-[#262626] bg-[#121216] py-1 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setTab("profile");
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-zinc-200 transition hover:bg-zinc-800"
              >
                <Settings size={16} strokeWidth={1.75} /> Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  void logOut();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#ff3040] transition hover:bg-zinc-800"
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
          ? "bg-white/[0.08] font-semibold text-white"
          : "font-normal text-zinc-300 hover:bg-white/[0.05] hover:text-white",
      )}
    >
      <span className="relative shrink-0">
        {icon}
        {badge ? (
          badge > 0 ? (
            <span className="absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#ff3040] px-1 text-[10px] font-bold text-white">
              {badge > 9 ? "9+" : badge}
            </span>
          ) : (
            <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#ff3040]" />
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
 * Brand on the left; quick actions on the right: search, Reels, the
 * notification bell (with unread dot) and the user's avatar (→ Profile).
 */
export function MobileTopBar({ onOpenSearch, onOpenNotifications }: ShellHandlers) {
  const { user, setTab, tab } = useCliq();
  const { unreadCount } = useNotificationCenter();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[#262626] bg-black px-4 md:hidden">
      <button type="button" onClick={() => setTab("chatposts")} aria-label="Cliq home" className="flex items-center">
        <CliqLogo />
      </button>

      <div className="flex items-center gap-1">
        <TopIcon label="Search" onClick={onOpenSearch}>
          <Search size={21} strokeWidth={1.75} />
        </TopIcon>
        <TopIcon label="Reels" onClick={() => setTab("videos")} active={tab === "videos"}>
          <Film size={21} strokeWidth={1.75} />
        </TopIcon>
        <TopIcon label="Notifications" onClick={onOpenNotifications}>
          <span className="relative">
            <Bell size={21} strokeWidth={1.75} />
            {unreadCount > 0 ? (
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#ff3040] ring-2 ring-black" />
            ) : null}
          </span>
        </TopIcon>
        <button
          type="button"
          onClick={() => setTab("profile")}
          aria-label="Profile"
          className="ml-1 shrink-0 rounded-full transition active:scale-95"
        >
          {user ? <Avatar user={user} size={30} /> : <span className="block h-[30px] w-[30px] rounded-full bg-zinc-800" />}
        </button>
      </div>
    </header>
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
        "grid h-9 w-9 place-items-center rounded-full transition active:scale-90",
        active ? "text-white" : "text-zinc-300",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Fixed bottom navigation (mobile only).
 *
 * Five destinations: Home · Explore · Create · Chats · Profile. The Create
 * button is a glowing gradient orb so it reads as the primary action.
 */
export function BottomNav() {
  const { tab, setTab, setCreateOpen } = useCliq();
  const badges = useNavBadges();

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#262626] bg-black md:hidden">
      <div className="flex h-[60px] items-center justify-around">
        <MobileTab
          active={tab === "chatposts"}
          label="Home"
          Icon={Home}
          onClick={() => setTab("chatposts")}
          badge={badges.chatposts}
        />
        <MobileTab
          active={tab === "photos" || tab === "videos"}
          label="Explore"
          Icon={ImageIcon}
          onClick={() => setTab("photos")}
          badge={badges.photos}
        />
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          aria-label="Create"
          className="grid h-11 w-11 -translate-y-1 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-indigo-500/40 transition active:scale-95"
        >
          <Plus size={24} strokeWidth={2.4} />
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
      className={cx(
        "relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 transition",
        active ? "text-white" : "text-zinc-500",
      )}
    >
      <span className="relative">
        <Icon size={23} strokeWidth={active ? 2.4 : 1.75} />
        {badge?.count ? (
          <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#ff3040] px-1 text-[9px] font-bold text-white">
            {badge.count > 9 ? "9+" : badge.count}
          </span>
        ) : badge?.dot ? (
          <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#ff3040]" />
        ) : null}
      </span>
      <span className="text-[10px] font-medium">{label}</span>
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
