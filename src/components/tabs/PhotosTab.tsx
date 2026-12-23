"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, Clapperboard, Heart, Image as ImageIcon, Search, X } from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { Avatar, EmptyState, Modal, Skeleton } from "@/components/ui/Primitives";
import { CommentThread, HashtagText } from "@/components/ui/FeedBits";
import { PostCard } from "@/components/feed/PostCard";
import { matchesSearch, useComments, useFeed } from "@/components/tabs/useFeed";
import type { Post, PublicUser } from "@/types/cliq";
import { cx, formatCount } from "@/lib/utils";

type ExploreFilter = "top" | "accounts" | "posts" | "text";

/**
 * Explore.
 *
 * A sticky rounded search field, four filters, and the classic edge-to-edge
 * three-column grid (450px desktop cap) built from photos and video covers.
 */
export function PhotosTab({ search, onOpenProfile }: { search: string; onOpenProfile: (id: string) => void }) {
  const { setSearch } = useCliq();
  const { posts: photos, loading: photosLoading } = useFeed("photo");
  const { posts: videos, loading: videosLoading } = useFeed("video");
  const { posts: texts, loading: textsLoading } = useFeed("chat");

  const [filter, setFilter] = useState<ExploreFilter>("top");
  const [lightbox, setLightbox] = useState<Post | null>(null);
  const [commentTarget, setCommentTarget] = useState<Post | null>(null);
  const [draft, setDraft] = useState("");

  const loading = photosLoading || videosLoading || textsLoading;
  const active = filter === "top" || search.trim() ? filter : "top";

  useEffect(() => {
    if (search.trim() && filter === "top") setFilter("posts");
    if (!search.trim()) setFilter("top");
    // Only the query drives the filter reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const matchedPhotos = useMemo(() => photos.filter((p) => matchesSearch(p, search)), [photos, search]);
  const matchedVideos = useMemo(() => videos.filter((p) => matchesSearch(p, search)), [videos, search]);
  const matchedTexts = useMemo(() => texts.filter((p) => matchesSearch(p, search)), [texts, search]);

  const grid = useMemo(
    () =>
      [...matchedPhotos, ...matchedVideos].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [matchedPhotos, matchedVideos],
  );

  const accounts = useMemo(() => {
    const map = new Map<string, PublicUser>();
    for (const post of [...matchedPhotos, ...matchedVideos, ...matchedTexts]) {
      if (post.author && !map.has(post.author.id)) map.set(post.author.id, post.author);
    }
    return [...map.values()];
  }, [matchedPhotos, matchedVideos, matchedTexts]);

  const showGrid = active === "top" || active === "posts";
  const gridEmpty = showGrid && grid.length === 0;

  return (
    <div className="w-full pb-4">
      {/* Sticky search + filters */}
      <div className="sticky top-0 z-20 border-b border-hairline bg-[var(--chrome)] backdrop-blur-xl md:top-3 md:rounded-xl md:border md:shadow-sm">
        <div className="flex items-center gap-2 px-3 pb-2 pt-2.5">
          <div className="relative flex-1">
            <Search size={15} strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              aria-label="Search Cliq"
              className="h-9 w-full rounded-xl bg-[var(--input)] pl-9 pr-9 text-[13.5px] text-ink outline-none placeholder:text-muted"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full bg-ink/10 text-ink/70"
              >
                <X size={12} strokeWidth={2.5} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="no-scrollbar flex gap-5 overflow-x-auto px-3">
          {(
            [
              { key: "top", label: "Top" },
              { key: "accounts", label: "Accounts" },
              { key: "posts", label: "Posts" },
              { key: "text", label: "Text" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cx(
                "relative shrink-0 pb-2 pt-0.5 text-[13px] transition",
                active === key ? "font-semibold text-ink" : "text-muted",
              )}
            >
              {label}
              {active === key ? <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink" /> : null}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-3 gap-[2px] pt-[2px]">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square w-full rounded-none" />
          ))}
        </div>
      ) : active === "accounts" ? (
        accounts.length === 0 ? (
          <EmptyState icon={<Search size={24} strokeWidth={1.75} />} title="No accounts found" hint="Try a different search." />
        ) : (
          <ul className="px-3">
            {accounts.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => onOpenProfile(person.id)}
                  className="flex w-full items-center gap-3 border-b border-hairline py-3 text-left"
                >
                  <Avatar user={person} size={48} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">{person.username}</span>
                    <span className="block truncate text-[12.5px] text-muted">{person.displayName}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : active === "text" ? (
        matchedTexts.length === 0 ? (
          <EmptyState
            icon={<ImageIcon size={24} strokeWidth={1.75} />}
            title="No text posts found"
            hint="Try a different search."
          />
        ) : (
          <div>
            {matchedTexts.map((post) => (
              <PostCard key={post.id} post={post} onOpenProfile={onOpenProfile} compact />
            ))}
          </div>
        )
      ) : gridEmpty ? (
        <EmptyState
          icon={<ImageIcon size={24} strokeWidth={1.75} />}
          title={search ? "No posts match that search" : "Nothing here yet"}
          hint={search ? "Try a different search." : "Photos and reels will show up here as people post."}
        />
      ) : (
        <div className="grid grid-cols-3 gap-[2px] pt-[2px]">
          {grid.map((post) => (
            <GridTile
              key={post.id}
              post={post}
              onOpen={() => setLightbox(post)}
              onOpenComments={() => setCommentTarget(post)}
            />
          ))}
        </div>
      )}

      {lightbox ? (
        <PhotoLightbox
          post={lightbox}
          onClose={() => setLightbox(null)}
          onComment={() => {
            setCommentTarget(lightbox);
            setLightbox(null);
          }}
          onOpenProfile={(id) => {
            setLightbox(null);
            onOpenProfile(id);
          }}
        />
      ) : null}

      <CommentModal post={commentTarget} onClose={() => setCommentTarget(null)} draft={draft} setDraft={setDraft} />
    </div>
  );
}

/** Square tile with a hover overlay (engagement on desktop, icons always on mobile). */
function GridTile({ post, onOpen, onOpenComments }: { post: Post; onOpen: () => void; onOpenComments: () => void }) {
  const [broken, setBroken] = useState(false);

  return (
    <div className="group relative aspect-square overflow-hidden bg-[var(--media-backdrop)]">
      <button type="button" onClick={onOpen} className="block h-full w-full" aria-label="Open post">
        {post.mediaUrl && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.mediaUrl}
            alt={post.content || "Post"}
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="grid h-full w-full place-items-center text-faint">
            <ImageIcon size={20} strokeWidth={1.5} />
          </span>
        )}
      </button>

      {post.type === "video" ? (
        <span className="pointer-events-none absolute right-1.5 top-1.5 text-white drop-shadow">
          <Clapperboard size={14} strokeWidth={2} />
        </span>
      ) : null}

      <button
        type="button"
        onClick={onOpenComments}
        aria-label="Open comments"
        className="absolute inset-0 hidden items-center justify-center gap-4 bg-black/35 text-white opacity-0 transition group-hover:flex group-hover:opacity-100 group-focus-visible:flex group-focus-visible:opacity-100 md:flex md:opacity-0"
      >
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
          <Heart size={16} className="fill-current" /> {formatCount(post.likesCount)}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
          <Bookmark size={16} /> {formatCount(post.commentCount)}
        </span>
      </button>
    </div>
  );
}

/** Full-screen photo viewer with the author bar and actions. */
export function PhotoLightbox({
  post,
  onClose,
  onComment,
  onOpenProfile,
}: {
  post: Post;
  onClose: () => void;
  onComment: () => void;
  onOpenProfile: (id: string) => void;
}) {
  const { savedIds, toggleSaved, toast } = useCliq();
  const saved = savedIds.includes(post.id);

  return (
    <div data-theme="dark" className="fixed inset-0 z-[95] flex flex-col bg-black">
      <div className="flex h-12 shrink-0 items-center gap-3 px-3">
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center text-white">
          <X size={22} strokeWidth={1.75} />
        </button>
        {post.author ? (
          <button
            type="button"
            onClick={() => onOpenProfile(post.author!.id)}
            className="flex min-w-0 items-center gap-2.5"
          >
            <Avatar user={post.author} size={28} />
            <span className="truncate text-[13.5px] font-semibold text-white">{post.author.username}</span>
          </button>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-0 pb-2">
        {post.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.mediaUrl} alt={post.content || "Photo"} className="max-h-full max-w-full object-contain" decoding="async" />
        ) : null}
      </div>

      <div className="shrink-0 border-t border-white/10 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-4">
          <button type="button" onClick={onComment} aria-label="Comments" className="text-white">
            <Heart size={22} strokeWidth={1.85} />
          </button>
          <button type="button" onClick={onComment} className="text-[13.5px] font-semibold text-white">
            {formatCount(post.commentCount)} comments
          </button>
          <button
            type="button"
            onClick={() => {
              toggleSaved(post.id);
              toast(saved ? "Removed from saved" : "Saved", saved ? "default" : "success");
            }}
            aria-label="Save"
            className="ml-auto text-white"
          >
            <Bookmark size={22} strokeWidth={1.85} className={cx(saved && "fill-current")} />
          </button>
        </div>
        {post.content ? (
          <p className="mt-2 line-clamp-2 text-[13px] text-white/90">
            <HashtagText text={post.content} />
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function CommentModal({
  post,
  onClose,
  draft,
  setDraft,
}: {
  post: Post | null;
  onClose: () => void;
  draft: string;
  setDraft: (value: string) => void;
}) {
  const { user } = useCliq();
  const { comments, loading, add } = useComments(post?.id ?? "", Boolean(post));

  return (
    <Modal
      open={Boolean(post)}
      onClose={onClose}
      title="Comments"
      subtitle={post ? `@${post.author?.username ?? "unknown"}` : undefined}
    >
      <CommentThread
        comments={comments}
        loading={loading}
        onReply={(parentId, text) => add(text, parentId)}
        canInteract={Boolean(user)}
        toxicFilter
      />
      <div className="sticky -bottom-4 mt-3 flex items-center gap-2 border-t border-[var(--border)] bg-surface px-0 py-2.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              void add(draft);
              setDraft("");
            }
          }}
          placeholder="Add a comment..."
          className="h-10 min-w-0 flex-1 rounded-full bg-[var(--input)] px-4 text-[13.5px] text-ink outline-none placeholder:text-muted"
        />
        <button
          type="button"
          aria-label="Post comment"
          disabled={!draft.trim()}
          onClick={() => {
            if (draft.trim()) {
              void add(draft);
              setDraft("");
            }
          }}
          className="text-[13.5px] font-semibold text-[var(--accent)] transition disabled:opacity-40"
        >
          Post
        </button>
      </div>
    </Modal>
  );
}
