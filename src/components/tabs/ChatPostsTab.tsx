"use client";

import { useMemo, useState } from "react";
import { BarChart2, Image as ImageIcon, MessageCircle } from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { Avatar, EmptyState, Skeleton } from "@/components/ui/Primitives";
import { StoryNotesBar } from "@/components/stories/StoryNotesBar";
import { PostCard } from "@/components/feed/PostCard";
import { PhotoLightbox } from "@/components/tabs/PhotosTab";
import { matchesSearch, prependPost, useFeed } from "@/components/tabs/useFeed";
import { useScrollDirection } from "@/lib/use-scroll-direction";
import { api } from "@/lib/api-client";
import { FLAIRS } from "@/lib/constants";
import type { Post } from "@/types/cliq";
import { cx } from "@/lib/utils";

type FeedMode = "for-you" | "following";

/**
 * Home feed.
 *
 * Photo posts and text posts share one chronological stream and the same card
 * anatomy, so the feed reads like one product. Stories sit directly under the
 * app bar, then the composer, then the posts.
 */
export function ChatPostsTab({ search, onOpenProfile }: { search: string; onOpenProfile: (id: string) => void }) {
  const { setCreateOpen, followingIds } = useCliq();
  const { posts: textPosts, loading: textLoading } = useFeed("chat");
  const { posts: photoPosts, loading: photoLoading } = useFeed("photo");
  const [mode, setMode] = useState<FeedMode>("for-you");
  const [lightbox, setLightbox] = useState<Post | null>(null);
  const appBarHidden = useScrollDirection();

  const loading = textLoading || photoLoading;

  const merged = useMemo(
    () =>
      [...textPosts, ...photoPosts]
        .filter((p) => matchesSearch(p, search))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [textPosts, photoPosts, search],
  );

  const visible =
    mode === "following" ? merged.filter((p) => p.author && followingIds.includes(p.author.id)) : merged;

  return (
    <div className="min-h-[60dvh]">
      {/* For you / Following — Instagram's quiet centred tabs. */}
      <div
        className={cx(
          "sticky z-30 flex h-11 border-b border-hairline bg-[var(--chrome)] backdrop-blur-xl transition-[top] duration-200",
          appBarHidden ? "top-0" : "top-12",
          "md:top-0",
        )}
      >
        {(
          [
            { key: "for-you", label: "For you" },
            { key: "following", label: "Following" },
          ] as const
        ).map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setMode(key)}
            aria-pressed={mode === key}
            className="relative flex flex-1 items-center justify-center"
          >
            <span className={cx("text-[13.5px]", mode === key ? "font-semibold text-ink" : "text-muted")}>{label}</span>
            {mode === key ? (
              <span className="absolute inset-x-0 bottom-0 mx-auto h-[2px] w-9 rounded-full bg-ink" />
            ) : null}
          </button>
        ))}
      </div>

      {/* Stories only. Notes live at the top of the Chats inbox, like Instagram. */}
      <div className="border-b border-hairline px-3 py-2">
        <StoryNotesBar compact notes={false} onOpenProfile={onOpenProfile} />
      </div>

      <Composer onCreate={() => setCreateOpen(true)} />

      {loading ? (
        <FeedSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<MessageCircle size={24} strokeWidth={1.75} />}
          title={
            search
              ? "No posts match that search"
              : mode === "following"
                ? "No posts from people you follow"
                : "No posts yet"
          }
          hint={
            search
              ? "Try a different search."
              : mode === "following"
                ? "Follow people to see their posts here."
                : "Share a photo or a thought — your feed starts here."
          }
          actionLabel={mode === "for-you" && !search ? "Create a post" : undefined}
          onAction={mode === "for-you" && !search ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        visible.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onOpenProfile={onOpenProfile}
            onOpenPost={post.type === "photo" ? () => setLightbox(post) : undefined}
          />
        ))
      )}

      {lightbox ? (
        <PhotoLightbox
          post={lightbox}
          onClose={() => setLightbox(null)}
          onComment={() => setLightbox(null)}
          onOpenProfile={(id) => {
            setLightbox(null);
            onOpenProfile(id);
          }}
        />
      ) : null}
    </div>
  );
}

/** Shimmer blocks matching the card anatomy, so the first paint never jumps. */
function FeedSkeleton() {
  return (
    <div>
      {[0, 1].map((i) => (
        <div key={i} className="border-b border-hairline md:mb-3 md:rounded-xl md:border">
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-2 w-16" />
            </div>
          </div>
          <Skeleton className="h-[280px] w-full rounded-none" />
          <div className="space-y-2 px-3 py-2.5">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-2.5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Composer prompt.
 *
 * Collapsed by default: a single quiet row. Tapping expands the inline text
 * composer (flairs and polls live there); the image icon opens the Create sheet.
 */
function Composer({ onCreate }: { onCreate: () => void }) {
  const { user, toast, apiError, bump } = useCliq();
  const [text, setText] = useState("");
  const [flair, setFlair] = useState<{ label: string } | null>(null);
  const [pollMode, setPollMode] = useState(false);
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const { post } = await api.createPost({
        type: "chat",
        content: text.trim(),
        flair: flair?.label ?? null,
        pollOptions: pollMode ? options.filter((o) => o.trim()) : [],
      });
      setText("");
      setPollMode(false);
      setOptions(["", ""]);
      setExpanded(false);
      await prependPost("chat", post);
      bump();
      toast("Post published", "success");
    } catch (error) {
      apiError(error);
    } finally {
      setBusy(false);
    }
  }

  if (!expanded) {
    return (
      <div className="flex items-center gap-2.5 border-b border-hairline px-3 py-2.5">
        {user ? <Avatar user={user} size={32} /> : null}
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="min-w-0 flex-1 truncate text-left text-[13.5px] text-muted"
        >
          What&apos;s on your mind?
        </button>
        <button
          type="button"
          onClick={onCreate}
          aria-label="Create a post"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink transition active:scale-90"
        >
          <ImageIcon size={20} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="shrink-0 text-[13.5px] font-semibold text-[var(--accent)] transition active:opacity-60"
        >
          Post
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-2.5 border-b border-hairline px-3 py-2.5">
      {user ? <Avatar user={user} size={32} /> : null}
      <div className="min-w-0 flex-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={500}
          autoFocus
          placeholder="What's on your mind?"
          className="w-full resize-none bg-transparent py-1 text-[15px] leading-[1.45] text-ink outline-none placeholder:text-muted"
        />

        <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto">
          {FLAIRS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setFlair((prev) => (prev?.label === f.label ? null : f))}
              className={cx(
                "shrink-0 rounded-full px-2.5 py-1 text-[11.5px] transition",
                flair?.label === f.label
                  ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                  : "text-muted",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {pollMode ? (
          <div className="mt-2 space-y-2">
            {options.map((opt, i) => (
              <input
                key={i}
                value={opt}
                onChange={(e) => setOptions((prev) => prev.map((p, idx) => (idx === i ? e.target.value : p)))}
                placeholder={`Option ${i + 1}`}
                className="w-full rounded-xl bg-[var(--input)] px-3 py-2 text-sm text-ink outline-none placeholder:text-muted"
              />
            ))}
            {options.length < 4 ? (
              <button
                type="button"
                onClick={() => setOptions((prev) => [...prev, ""])}
                className="text-xs font-semibold text-[var(--accent)]"
              >
                Add option
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="mt-2 flex items-center justify-between border-t border-hairline pt-2">
          <button
            type="button"
            onClick={() => setPollMode((v) => !v)}
            title="Poll"
            aria-label="Add a poll"
            className={cx(
              "grid h-8 w-8 place-items-center rounded-full transition",
              pollMode ? "text-[var(--accent)]" : "text-muted",
            )}
          >
            <BarChart2 size={18} strokeWidth={1.75} />
          </button>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setExpanded(false)} className="text-[13px] font-medium text-muted">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!text.trim() || busy}
              className="text-[13.5px] font-semibold text-[var(--accent)] transition disabled:opacity-30"
            >
              {busy ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
