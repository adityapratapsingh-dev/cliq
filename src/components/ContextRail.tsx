"use client";

import { useMemo } from "react";
import useSWR from "swr";
import {
  Hand,
  MessageSquare,
  Search,
  TrendingUp,
} from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { swrFetcher } from "@/lib/api-client";
import { Avatar } from "@/components/ui/Primitives";
import { FLAIRS } from "@/lib/constants";
import { feedKey } from "@/components/tabs/useFeed";
import type { Post, PublicUser } from "@/types/cliq";
import { cx } from "@/lib/utils";

/**
 * Right contextual sidebar (`xl` and up).
 *
 * Three stacked cards: people to cliq with, trending topics (which filter the
 * feed), and quick-access friends to jump straight into a DM.
 */
export function RightSidebar({
  onOpenProfile,
  onOpenSearch,
  onCreateWithFlair,
}: {
  onOpenProfile: (id: string) => void;
  onOpenSearch: () => void;
  /** Opens the composer pre-filled with a hashtag (used by empty trends). */
  onCreateWithFlair: (flair: string) => void;
}) {
  const { user, followingIds, toggleFollow, openChat, setSearch, toast, sendWave } = useCliq();

  const { data } = useSWR<{ users: PublicUser[] }>(user ? ["/api/users", undefined] : null, swrFetcher, {
    revalidateOnFocus: false,
  });
  const { data: chatData } = useSWR<{ posts: Post[] }>(feedKey("chat"), swrFetcher, {
    revalidateOnFocus: false,
  });

  const people = useMemo(() => {
    const mine = new Set(user?.interests ?? []);
    return (data?.users ?? [])
      .filter((p) => p.id !== user?.id)
      .map((p) => {
        const matching = p.interests.filter((i) => mine.has(i));
        // Percent of this person's interests we share — the sort key.
        const percent = p.interests.length > 0 ? Math.round((matching.length / p.interests.length) * 100) : 0;
        return { person: p, shared: matching.length, matching, percent };
      })
      .sort(
        (a, b) =>
          b.percent - a.percent ||
          b.shared - a.shared ||
          a.person.username.localeCompare(b.person.username),
      )
      .slice(0, 4);
  }, [data, user]);

  // Live flair counts, derived from the chat feed.
  const trends = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of chatData?.posts ?? []) {
      if (post.flair) counts.set(post.flair, (counts.get(post.flair) ?? 0) + 1);
    }
    return FLAIRS.map((f) => ({ label: f.label, count: counts.get(f.label) ?? 0 })).sort(
      (a, b) => b.count - a.count,
    );
  }, [chatData]);

  // Friends you can message right now (mutual follows).
  const friends = useMemo(
    () => (data?.users ?? []).filter((p) => p.id !== user?.id && followingIds.includes(p.id)).slice(0, 8),
    [data, user, followingIds],
  );

  return (
    <aside className="no-scrollbar sticky top-0 hidden h-dvh w-[280px] shrink-0 flex-col gap-5 overflow-y-auto px-4 pt-5 pb-10 lg:flex">
      {user ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenProfile(user.id)}
            aria-label="Your profile"
            className="shrink-0 rounded-full"
          >
            <Avatar user={user} size={44} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold text-ink">{user.username}</p>
            <p className="truncate text-[12.5px] text-muted">{user.displayName}</p>
          </div>
          <button
            type="button"
            onClick={onOpenSearch}
            className="text-[12.5px] font-semibold text-[var(--accent)]"
          >
            Switch
          </button>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onOpenSearch}
        className="flex h-9 w-full items-center gap-2 rounded-xl bg-[var(--input)] px-3 text-[13px] text-muted transition"
      >
        <Search size={15} strokeWidth={2} />
        <span>Search</span>
      </button>

      {/* People to Cliq With */}
      <section className="px-0.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">People to Cliq With</h2>
          <button
            type="button"
            onClick={onOpenSearch}
            className="text-xs font-semibold text-muted transition hover:text-ink/90"
          >
            See all
          </button>
        </div>
        <ul className="mt-3">
          {people.length === 0 ? (
            <li className="py-3 text-xs text-muted">No suggestions yet — invite a friend to Cliq.</li>
          ) : (
            people.map(({ person, matching, percent }) => {
              const following = followingIds.includes(person.id);
              return (
                <li key={person.id} className="flex items-start gap-3 py-2">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(person.id)}
                    className="shrink-0 rounded-full transition hover:opacity-90"
                    aria-label={`Open ${person.displayName}'s profile`}
                  >
                    <Avatar user={person} size={40} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.id)}
                      className="block w-full truncate text-left text-sm font-semibold text-ink"
                    >
                      @{person.username}
                    </button>
                    {matching.length > 0 ? (
                      <>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1">
                          <span className="text-[10px] font-medium text-muted">Shared:</span>
                          {matching.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-hairline px-1.5 py-0.5 text-[9px] font-medium text-ink/70"
                            >
                              #{tag}
                            </span>
                          ))}
                        </span>
                        <span className="mt-0.5 block text-[10px] tabular-nums text-muted">
                          {percent}% vibe match
                        </span>
                      </>
                    ) : (
                      <span className="block truncate text-[11px] text-muted">{person.displayName}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFollow(person.id)}
                    className={cx(
                      "h-8 shrink-0 rounded-full px-3 text-[11px] font-semibold transition-transform duration-150 active:scale-95",
                      following
                        ? "border border-hairline text-muted hover:text-ink/90"
                        : "bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-2)]",
                    )}
                  >
                    {following ? "Following" : "Cliq Up"}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </section>

      {/* Trending on Cliq */}
      <section className="px-0.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <TrendingUp size={15} strokeWidth={1.75} className="text-muted" /> Trending on Cliq
        </h2>
        <ul className="mt-2">
          {trends.map((trend) => (
            <li key={trend.label}>
              <button
                type="button"
                onClick={() => {
                  if (trend.count === 0) {
                    // Nothing to filter to yet — open the composer pre-filled.
                    onCreateWithFlair(trend.label);
                    return;
                  }
                  setSearch(trend.label);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition hover:bg-ink/10/60"
              >
                <span className="text-sm font-semibold text-ink/90">{trend.label}</span>
                {trend.count === 0 ? (
                  <span className="text-[10px] font-medium text-faint">Be first to post →</span>
                ) : (
                  <span className="text-[11px] tabular-nums text-muted">
                    {trend.count} {trend.count === 1 ? "post" : "posts"}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Online in Your Cliq */}
      <section className="px-0.5">
        <h2 className="text-sm font-semibold text-ink">Online in Your Cliq</h2>
        {friends.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Follow people to see them here for quick chats.</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-3">
            {friends.map((person) => (
              <div key={person.id} className="group flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => openChat(person)}
                  title={`Message @${person.username}`}
                  className="flex flex-col items-center gap-1"
                >
                <span className="relative">
                  <Avatar user={person} size={44} online />
                  <span className="absolute -bottom-1 left-1/2 hidden -translate-x-1/2 items-center gap-0.5 rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-bold text-ink/90 ring-1 ring-zinc-700 group-hover:flex">
                    <MessageSquare size={9} /> DM
                  </span>
                </span>
                  <span className="w-12 truncate text-center text-[10px] text-muted">{person.username}</span>
                </button>
                {/* One-tap wave: sends a friendly hello without opening the thread. */}
                <button
                  type="button"
                  aria-label={`Wave at ${person.username}`}
                  onClick={async () => {
                    try {
                      await sendWave(person.id);
                      toast(`Waved at @${person.username}`, "success");
                    } catch {
                      toast("Could not send the wave — try again.", "danger");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-hairline px-2 py-1 text-[10px] font-medium text-muted transition-colors duration-150 hover:border-hairline-strong hover:text-ink active:scale-95"
                >
                  <Hand size={11} strokeWidth={1.75} /> Wave
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-faint">
        About · Help · Press · API · Jobs · Privacy · Terms
      </p>
      <p className="px-1 pb-6 text-[11px] text-faint">© 2026 Cliq</p>
    </aside>
  );
}
