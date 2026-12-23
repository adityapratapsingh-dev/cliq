"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Send, Trash2, X } from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { Avatar } from "@/components/ui/Primitives";
import { api } from "@/lib/api-client";
import { storyGradient } from "@/lib/social-defaults";
import type { StoryGroup } from "@/types/cliq";
import { clockTime, cx } from "@/lib/utils";

const SLIDE_MS = 5000;

/**
 * Full-screen, tap-through Cliq Story viewer.
 *
 * Progress bars run across the top; tapping the right half advances, the left
 * half goes back. Your own story shows a delete + view count instead of a reply.
 */
export function StoryViewer({
  groups,
  startIndex,
  onClose,
  onOpenProfile,
  onReplied,
}: {
  groups: StoryGroup[];
  startIndex: number;
  onClose: () => void;
  onOpenProfile: (id: string) => void;
  onReplied?: (userId: string) => void;
}) {
  const { user, toast, apiError } = useCliq();
  const [groupIndex, setGroupIndex] = useState(Math.max(0, startIndex));
  const [slideIndex, setSlideIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const timer = useRef<number | null>(null);
  const viewed = useRef<Set<string>>(new Set());
  const dragStart = useRef<{ y: number; t: number } | null>(null);
  const [dragY, setDragY] = useState(0);

  const group = groups[groupIndex];
  const story = group?.stories[slideIndex] ?? null;
  const mine = Boolean(user && group?.author.id === user.id);

  const goNext = useCallback(() => {
    setGroupIndex((gi) => {
      const current = groups[gi];
      if (current && slideIndex < current.stories.length - 1) {
        setSlideIndex((si) => si + 1);
        return gi;
      }
      if (gi < groups.length - 1) {
        setSlideIndex(0);
        return gi + 1;
      }
      onClose();
      return gi;
    });
  }, [groups, slideIndex, onClose]);

  const goPrev = useCallback(() => {
    if (slideIndex > 0) {
      setSlideIndex((si) => si - 1);
      return;
    }
    if (groupIndex > 0) {
      const prev = groups[groupIndex - 1];
      setGroupIndex(groupIndex - 1);
      setSlideIndex(Math.max(0, prev.stories.length - 1));
    }
  }, [groupIndex, slideIndex, groups]);

  // Record the view once per story (idempotent server-side too).
  useEffect(() => {
    if (!story) return;
    if (viewed.current.has(story.id)) return;
    viewed.current.add(story.id);
    void api.viewStory(story.id).catch(() => undefined);
  }, [story]);

  // Auto-advance progress.
  useEffect(() => {
    if (!story) return;
    setProgress(0);
    if (paused) return;
    const started = Date.now();
    timer.current = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const pct = Math.min(100, (elapsed / SLIDE_MS) * 100);
      setProgress(pct);
      if (pct >= 100) goNext();
    }, 50);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [story, paused, goNext]);

  // Esc to close.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, goNext, goPrev]);

  const gradient = useMemo(() => (story ? storyGradient(story.bgStyle) : undefined), [story]);

  if (!group || !story) return null;

  async function sendReply() {
    if (!replyText.trim() || sending || !group) return;
    setSending(true);
    try {
      await api.sendMessage({
        receiverId: group.author.id,
        content: `↩︎ Story reply: ${replyText.trim()}`,
        mediaUrl: story?.mediaUrl ?? null,
      });
      setReplyText("");
   toast("Reply sent to their DMs","success");
      onReplied?.(group.author.id);
      onClose();
    } catch (error) {
      apiError(error);
    } finally {
      setSending(false);
    }
  }

  async function removeStory() {
    if (!story) return;
    try {
      await api.deleteStory(story.id);
   toast("Story deleted","default");
      onClose();
    } catch (error) {
      apiError(error);
    }
  }

  return (
    <div
      data-theme="dark"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/95 backdrop-blur-sm"
    >
      <button type="button" aria-label="Close story" onClick={onClose} className="absolute inset-0 hidden cursor-default sm:block" />
      <div
        className="relative flex h-full w-full max-w-[440px] touch-none flex-col overflow-hidden bg-black transition-transform duration-150 sm:h-[92vh] sm:rounded-2xl"
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined }}
        onPointerDown={(e) => {
          dragStart.current = { y: e.clientY, t: Date.now() };
          // Capture, so a drag that outruns the card still reports its release.
          e.currentTarget.setPointerCapture?.(e.pointerId);
          setPaused(true);
        }}
        onPointerMove={(e) => {
          if (!dragStart.current) return;
          const dy = e.clientY - dragStart.current.y;
          if (dy > 0) setDragY(dy);
        }}
        onPointerUp={(e) => {
          const start = dragStart.current;
          dragStart.current = null;
          setPaused(false);
          setDragY(0);
          if (!start) return;
          const dy = e.clientY - start.y;
          const held = Date.now() - start.t;
          if (dy > 90) {
            onClose();
            return;
          }
          // A quick tap in the middle closes; a press-and-hold only pauses.
          const interactive = (e.target as HTMLElement).closest("button,a,input,textarea");
          const third = window.innerWidth / 3;
          const middle = e.clientX > third && e.clientX < third * 2;
          if (!interactive && middle && held < 250 && dy < 10) onClose();
        }}
        onPointerCancel={() => {
          dragStart.current = null;
          setDragY(0);
          setPaused(false);
        }}
        onPointerLeave={() => {
          dragStart.current = null;
          setDragY(0);
          setPaused(false);
        }}
      >
        {/* progress bars */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-2.5 pt-2">
          {group.stories.map((s, i) => (
            <span key={s.id} className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/20">
              <span
                className="block h-full rounded-full bg-white transition-[width] duration-100 ease-linear"
                style={{ width: i < slideIndex ? "100%" : i === slideIndex ? `${progress}%` : "0%" }}
              />
            </span>
          ))}
        </div>

        {/* header */}
        <div className="absolute inset-x-0 top-4 z-20 flex items-center gap-2.5 bg-gradient-to-b from-black/45 to-transparent px-3 pb-6 pt-2">
          <button type="button" onClick={() => onOpenProfile(group.author.id)} className="shrink-0">
            <Avatar user={group.author} size={34} ring />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{group.author.displayName}</p>
            <p className="truncate text-[10px] text-white/60">
              @{group.author.username} · {clockTime(story.createdAt)}
            </p>
          </div>
          {mine ? (
            <button
              type="button"
              onClick={() => void removeStory()}
              aria-label="Delete story"
              className="grid h-9 w-9 place-items-center rounded-full text-white/80 transition-transform duration-150 hover:text-white active:scale-90"
            >
              <Trash2 size={15} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story"
            className="grid h-9 w-9 place-items-center rounded-full text-white/80 transition-transform duration-150 hover:text-white active:scale-90"
          >
            <X size={16} />
          </button>
        </div>

        {/* media / text card */}
        <div className="relative flex-1">
          {story.mediaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={story.mediaUrl} alt="" className="h-full w-full object-cover"  loading="lazy" decoding="async" />
          ) : (
            <div className="grid h-full w-full place-items-center px-8 text-center" style={{ background: gradient }}>
              <p className="text-2xl font-black leading-snug text-white drop-shadow">{story.caption}</p>
            </div>
          )}

          {story.mediaUrl && story.caption ? (
            <p className="absolute inset-x-0 bottom-24 bg-gradient-to-t from-black/80 to-transparent px-5 pb-4 pt-10 text-center text-sm font-semibold text-white">
              {story.caption}
            </p>
          ) : null}

          {/* tap zones */}
          <button
            type="button"
            aria-label="Previous"
            onClick={goPrev}
            className="absolute inset-y-0 left-0 w-1/3 cursor-pointer"
          />
          <button
            type="button"
            aria-label="Next"
            onClick={goNext}
            className="absolute inset-y-0 right-0 w-1/3 cursor-pointer"
          />
          <ChevronLeft size={22} strokeWidth={1.5} className="pointer-events-none absolute left-2 top-1/2 hidden -translate-y-1/2 text-white/20 sm:block" />
          <ChevronRight size={22} strokeWidth={1.5} className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 text-white/20 sm:block" />
        </div>

        {/* footer */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-black via-black/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-2 p-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
          {mine ? (
            <div className="flex w-full items-center justify-center gap-1.5 rounded-full border border-white/10 bg-black/30 py-2.5 text-xs font-medium text-white/75 backdrop-blur">
              <Eye size={14} /> {story.viewsCount} view{story.viewsCount === 1 ? "" : "s"}
            </div>
          ) : (
            <>
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void sendReply();
                }}
                placeholder={`Reply to @${group.author.username}...`}
                className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.08] px-4 py-2.5 text-sm text-white outline-none backdrop-blur placeholder:text-white/50 focus:border-white/30"
              />
              <button
                type="button"
                onClick={() => void sendReply()}
                disabled={!replyText.trim() || sending}
                aria-label="Send reply"
                className={cx(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-white transition-transform duration-150 disabled:opacity-30 active:scale-90",
                )}
              >
                <Send size={16} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
