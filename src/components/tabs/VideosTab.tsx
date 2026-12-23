"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Film, Volume2, VolumeX } from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { EmptyState } from "@/components/ui/Primitives";
import { matchesSearch, useFeed } from "@/components/tabs/useFeed";
import { Reel } from "@/components/reels/Reel";
import type { Post } from "@/types/cliq";
import { cx } from "@/lib/utils";

type FeedMode = "forYou" | "following";

/**
 * Phones: full-bleed, edge to edge, height = viewport minus the 56px top bar and
 * the 68px bottom-nav gutter that `main` reserves. Desktop: a centred 9:16 card.
 */
const SHELL =
  "h-[calc(100dvh-7.75rem)] w-full md:aspect-[9/16] md:h-[calc(100dvh-7.5rem)] md:max-h-[860px] md:w-auto md:rounded-2xl md:border md:border-hairline";

/**
 * Vertical 9:16 Reels player.
 *
 * One scroll container with snap points; each slide is a full-height reel. Only
 * the snapped slide plays (driven by an IntersectionObserver inside `Reel`), so
 * audio tracks never overlap.
 */
export function VideosTab({ search, onOpenProfile }: { search: string; onOpenProfile: (id: string) => void }) {
  const { setCreateOpen, followingIds } = useCliq();
  const { posts, loading } = useFeed("video");
  const [mode, setMode] = useState<FeedMode>("forYou");
  const [muted, setMuted] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const bySearch = posts.filter((p) => matchesSearch(p, search));
  const visible: Post[] = mode === "following" ? bySearch.filter((p) => followingIds.includes(p.userId)) : bySearch;

  const onScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const index = Math.round(el.scrollTop / Math.max(1, el.clientHeight));
    setActiveIndex(Math.min(Math.max(0, index), Math.max(0, visible.length - 1)));
  }, [visible.length]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [onScroll]);

  if (loading) {
    return (
      <div className="flex w-full justify-center md:py-4">
        <div className={cx(SHELL, "cliq-skeleton")} />
      </div>
    );
  }

  if (visible.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-[620px] items-center justify-center px-4 min-h-[calc(100dvh-7.75rem)] md:min-h-[520px]">
        <EmptyState
          icon={<Film size={26} strokeWidth={1.75} />}
          title={
            search ? "No videos match that search" : mode === "following" ? "No videos from people you follow" : "No videos yet"
          }
          hint={
            search
              ? "Try a different search."
              : mode === "following"
                ? "Follow creators to see their videos here."
                : "Be the first to post a video."
          }
          actionLabel={mode === "forYou" && !search ? "Create a post" : undefined}
          onAction={mode === "forYou" && !search ? () => setCreateOpen(true) : undefined}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full justify-center md:py-4">
      <div data-theme="dark" className={cx(SHELL, "relative overflow-hidden bg-black")}>
        {/* Scrim keeps the switcher and mute readable over bright footage. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-24 bg-gradient-to-b from-black/45 to-transparent" />
        {/* Feed switcher floats centred over the video, mute sits beside it. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-center p-3">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-black/40 p-1 backdrop-blur-md">
            {(
              [
                { key: "forYou", label: "For You" },
                { key: "following", label: "Following" },
              ] as const
            ).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMode(key);
                  scrollerRef.current?.scrollTo({ top: 0 });
                }}
                className={cx(
                  "rounded-full px-3.5 py-1.5 text-[13px] transition",
                  mode === key ? "bg-ink font-semibold text-canvas shadow" : "font-medium text-ink/75 hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={() => setMuted((m) => !m)}
          className="absolute right-3 top-3 z-30 grid h-10 w-10 place-items-center rounded-full bg-black/45 text-ink backdrop-blur-md transition active:scale-90"
        >
          {muted ? <VolumeX size={18} strokeWidth={1.75} /> : <Volume2 size={18} strokeWidth={1.75} />}
        </button>

        <div
          ref={scrollerRef}
          data-testid="reels-scroller"
          className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-scroll scroll-smooth"
        >
          {visible.map((post, index) => (
            <div
              key={post.id}
              className="relative flex h-full w-full snap-start snap-always items-center justify-center overflow-hidden bg-black select-none"
            >
              <Reel
                post={post}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                active={index === activeIndex}
                onOpenProfile={onOpenProfile}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
