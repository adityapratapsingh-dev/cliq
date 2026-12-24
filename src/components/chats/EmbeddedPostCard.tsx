"use client";

import useSWR from "swr";
import { Heart, MessageCircle, Play } from "lucide-react";
import { swrFetcher } from "@/lib/api-client";
import { Avatar, Spinner } from "@/components/ui/Primitives";
import { MediaThumb } from "@/components/ui/MediaThumb";
import type { Post } from "@/types/cliq";
import { formatCount } from "@/lib/utils";

/**
 * Instagram-DM-style preview of a shared post.
 *
 * Rendered as a standalone card inside the thread (never inside a coloured
 * bubble): compact header, edge-to-edge media, a caption snippet and a quiet
 * "View Post" affordance along the bottom.
 */
export function EmbeddedPostCard({
  postId,
  onView,
}: {
  postId: string;
  /** Kept for call-site compatibility; the card is identical in both directions. */
  mine?: boolean;
  onView?: (postId: string) => void;
}) {
  const { data, isLoading, error } = useSWR<{ post: Post }>(
    [`/api/posts/${encodeURIComponent(postId)}`, undefined],
    swrFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  const post = data?.post;

  if (isLoading) {
    return (
      <span className="flex w-[220px] items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-3 text-[11px] text-ink/60">
        <Spinner className="h-3 w-3" /> Loading shared post…
      </span>
    );
  }

  if (error || !post) {
    return (
      <span className="block w-[220px] rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2.5 text-[11px] text-ink/60">
        This post is no longer available.
      </span>
    );
  }

  const label = post.type === "video" ? "Reel" : post.type === "photo" ? "Photo" : "Post";

  return (
    <button
      type="button"
      data-testid="embedded-post-card"
      onClick={() => onView?.(post.id)}
      className="block w-full max-w-[260px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] text-left transition hover:border-hairline-strong active:scale-[0.99]"
    >
      <span className="flex items-center gap-2 px-2.5 py-2">
        {post.author ? <Avatar user={post.author} size={22} /> : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11.5px] font-semibold text-ink">
            @{post.author?.username ?? "unknown"}
          </span>
          <span className="block text-[9px] font-medium uppercase tracking-wide text-faint">{label}</span>
        </span>
      </span>

      {post.mediaUrl && post.type !== "chat" ? (
        <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[var(--media-backdrop)]">
          <MediaThumb url={post.mediaUrl} type={post.type} alt="" badge={false} />
          {post.type === "video" ? (
            <span className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white">
                <Play size={12} fill="currentColor" className="ml-px" />
              </span>
            </span>
          ) : null}
        </span>
      ) : (
        <span className="block border-t border-[var(--border)] px-2.5 py-3">
          <span className="line-clamp-3 text-[11.5px] leading-relaxed text-ink/80">
            {post.content || "No caption"}
          </span>
        </span>
      )}

      {post.mediaUrl && post.content ? (
        <span className="block px-2.5 pt-1.5">
          <span className="line-clamp-2 text-[11px] leading-snug text-ink/70">{post.content}</span>
        </span>
      ) : null}

      <span className="flex items-center justify-between px-2.5 py-2">
        <span className="flex items-center gap-2.5 text-[10px] font-medium text-faint">
          <span className="inline-flex items-center gap-1">
            <Heart size={11} /> {formatCount(post.likesCount)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle size={11} /> {formatCount(post.commentCount)}
          </span>
        </span>
        <span className="text-[11px] font-semibold text-[var(--accent)]">View Post</span>
      </span>
    </button>
  );
}
