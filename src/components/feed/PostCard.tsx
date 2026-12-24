"use client";

import { useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Play,
  Quote,
  Send,
  Share2,
  ThumbsDown,
  Trash2,
} from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { Avatar, Modal } from "@/components/ui/Primitives";
import { CommentThread, HashtagText } from "@/components/ui/FeedBits";
import { MediaThumb } from "@/components/ui/MediaThumb";
import { QuotedPostEmbed } from "@/components/tabs/QuotedPostEmbed";
import { ShareSheet } from "@/components/ShareSheet";
import { prependPost, useComments } from "@/components/tabs/useFeed";
import { usePostActions } from "@/components/tabs/usePostActions";
import { api } from "@/lib/api-client";
import type { Post } from "@/types/cliq";
import { censor, cx, formatCount, timeAgo } from "@/lib/utils";

const DOUBLE_TAP_MS = 280;

interface Burst {
  id: number;
  x: number;
  y: number;
}

/**
 * One feed item in Instagram's anatomy: header, media (or Threads-style text
 * body), action row, engagement block. Photo and text posts share the header and
 * action row so a mixed feed reads as one product.
 */
export function PostCard({
  post,
  onOpenProfile,
  onOpenPost,
  compact = false,
}: {
  post: Post;
  onOpenProfile: (id: string) => void;
  /** Opens the post in a full-screen viewer (photo/video posts). */
  onOpenPost?: () => void;
  /** Tighter variant used inside profile lists. */
  compact?: boolean;
}) {
  const { user, toast, savedIds, toggleSaved, settings, bump, followingIds, toggleFollow, apiError } = useCliq();
  const { react, votePoll, remove, replacePost } = usePostActions();

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [broken, setBroken] = useState(false);

  const lastTap = useRef(0);
  const burstId = useRef(0);
  const { comments, loading, add } = useComments(post.id, commentsOpen);

  const mine = post.userId === user?.id;
  const following = post.author ? followingIds.includes(post.author.id) : false;
  const saved = savedIds.includes(post.id);
  const isPhoto = post.type === "photo";
  const isVideo = post.type === "video";
  const liked = post.myReaction === "like";
  const disliked = post.myReaction === "dislike";
  const vote = post.myReaction === "upgrade" ? "up" : post.myReaction === "downgrade" ? "down" : null;
  const score = post.upgradesCount - post.downgradesCount;
  const pollTotal = post.poll ? post.poll.options.reduce((sum, o) => sum + o.votes, 0) : 0;
  const caption = censor(post.content, settings.toxicFilter);
  // The API tags untagged text posts with a default topic; that default is noise.
  const flair = post.flair && post.flair !== "#AskCliq" ? post.flair : null;
  const shownComments = commentsOpen ? comments.length : post.commentCount;

  function burstAt(x: number, y: number) {
    burstId.current += 1;
    const id = burstId.current;
    setBursts((prev) => [...prev, { id, x, y }]);
    setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 900);
  }

  function like() {
    void react(post.id, isPhoto ? "like" : "upgrade", post);
  }

  function onMediaTap(event: React.MouseEvent<HTMLDivElement>) {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      const rect = event.currentTarget.getBoundingClientRect();
      burstAt(event.clientX - rect.left, event.clientY - rect.top);
      if (!liked) like();
      return;
    }
    lastTap.current = now;
    window.setTimeout(() => {
      if (lastTap.current === now) onOpenPost?.();
    }, DOUBLE_TAP_MS);
  }

  async function pinPost() {
    try {
      const { post: updated } = await api.pinPost(post.id, !post.pinned);
      replacePost(updated);
      toast(updated.pinned ? "Pinned to your profile" : "Unpinned", "success");
    } catch (error) {
      apiError(error);
    }
  }

  const textBody = caption ? (
    <div className="px-3 pb-2">
      <p
        className={cx(
          "whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink",
          !expanded && caption.length > 140 && "cliq-clamp-2",
        )}
      >
        <HashtagText text={caption} />
      </p>
      {caption.length > 140 ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-0.5 text-[13px] text-muted">
          {expanded ? "less" : "more"}
        </button>
      ) : null}
    </div>
  ) : null;

  const photoCaption = caption ? (
    <div className="text-[13.5px] leading-[1.45] text-ink">
      <button
        type="button"
        onClick={() => post.author && onOpenProfile(post.author.id)}
        className="mr-1.5 font-semibold hover:opacity-80"
      >
        {post.author?.username ?? "unknown"}
      </button>
      <span className={cx(!expanded && caption.length > 110 && "cliq-clamp-2")}>
        <HashtagText text={caption} />
      </span>
      {caption.length > 110 ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="ml-1 text-muted">
          {expanded ? "less" : "more"}
        </button>
      ) : null}
    </div>
  ) : null;

  const extras =
    post.quotedPost || post.poll ? (
      <>
        {post.quotedPost ? <QuotedPostEmbed post={post.quotedPost} /> : null}
        {post.poll ? (
          <div className="space-y-2 pt-1">
            {post.poll.options.map((opt) => {
              const pct = pollTotal > 0 ? Math.round((opt.votes / pollTotal) * 100) : 0;
              const voted = post.poll?.votedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void votePoll(post.id, opt.id, post)}
                  className={cx(
                    "relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left transition",
                    voted ? "border-[var(--accent)]" : "border-[var(--border)] hover:border-hairline-strong",
                  )}
                >
                  <span
                    className="absolute inset-y-0 left-0 bg-[var(--accent-soft)] transition-[width] duration-500"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative flex items-center justify-between text-[13px] text-ink">
                    <span className="truncate">{opt.text}</span>
                    <span className="tabular-nums text-muted">{pct}%</span>
                  </span>
                </button>
              );
            })}
            <p className="text-[11.5px] text-muted">
              {pollTotal} vote{pollTotal === 1 ? "" : "s"} · {post.poll.votedOptionId ? "You voted" : "Tap to vote"}
            </p>
          </div>
        ) : null}
      </>
    ) : null;

  return (
    <article
      className={cx(
        compact
          ? "border-b border-hairline py-2"
          : "border-b border-hairline pb-2.5 md:mb-3 md:overflow-hidden md:rounded-xl md:border md:bg-surface",
      )}
    >
      <header className="flex items-center gap-2.5 px-3 py-2.5">
        <button
          type="button"
          onClick={() => post.author && onOpenProfile(post.author.id)}
          className="shrink-0 rounded-full transition active:opacity-80"
          aria-label="Open profile"
        >
          {post.author ? <Avatar user={post.author} size={32} /> : <span className="block h-8 w-8 rounded-full bg-ink/10" />}
        </button>

        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => post.author && onOpenProfile(post.author.id)}
              className="truncate text-[13.5px] font-semibold text-ink hover:opacity-80"
            >
              {post.author?.username ?? "unknown"}
            </button>
            {post.pinned ? <Pin size={11} strokeWidth={2} className="shrink-0 text-muted" aria-label="Pinned" /> : null}
          </div>
          <p className="truncate text-[11.5px] text-muted">
            {flair ? <span className="text-ink/70">{flair} · </span> : null}
            {timeAgo(post.createdAt)}
          </p>
        </div>

        {!mine && post.author && !following ? (
          <button
            type="button"
            onClick={() => toggleFollow(post.author!.id)}
            className="shrink-0 text-[13px] font-semibold text-[var(--accent)] transition active:opacity-60"
          >
            Follow
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="More options"
          className="-mr-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink/80 transition active:scale-90"
        >
          <MoreHorizontal size={20} strokeWidth={1.75} />
        </button>
      </header>

      {isPhoto ? (
        <div
          role="button"
          tabIndex={0}
          aria-label="Photo"
          onKeyDown={(e) => {
            if (e.key === "Enter") onOpenPost?.();
          }}
          onClick={onMediaTap}
          className="cliq-media-well cliq-tap-scale relative flex w-full cursor-pointer select-none items-center justify-center overflow-hidden"
        >
          {post.mediaUrl && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.mediaUrl}
              alt={post.content || "Cliq photo"}
              className="max-h-[585px] w-full object-contain"
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setBroken(true)}
            />
          ) : (
            <div className="grid aspect-[4/5] w-full place-items-center text-xs text-faint">Photo unavailable</div>
          )}

          {bursts.map((b) => (
            <Heart
              key={b.id}
              size={96}
              className="cliq-reel-heart pointer-events-none absolute z-20 fill-[var(--like)] text-[var(--like)] drop-shadow-lg"
              style={{ left: b.x, top: b.y }}
            />
          ))}
        </div>
      ) : null}

      {isVideo ? (
        <button
          type="button"
          onClick={onOpenPost}
          className="cliq-media-well relative block aspect-[9/16] max-h-[585px] w-full overflow-hidden"
          aria-label="Play video"
        >
          <MediaThumb url={post.mediaUrl} type={post.type} alt={post.content || "Cliq video"} badge={false} />
          <span className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
              <Play size={18} fill="currentColor" className="ml-0.5" />
            </span>
          </span>
        </button>
      ) : null}

      {/*
        Text and poll posts read top-down like Threads: author, words, poll,
        then the action row. Photo posts keep Instagram's order (media, actions,
        likes, caption).
      */}
      {!isPhoto ? textBody : null}
      {!isPhoto && extras ? <div className="space-y-2 px-3 pb-1.5">{extras}</div> : null}

      <div className="flex items-center px-3 pb-1.5 pt-2.5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={like}
            aria-label={isPhoto ? "Like" : "Upgrade"}
            aria-pressed={isPhoto ? liked : vote === "up"}
            className={cx(
              "transition-transform duration-100 active:scale-90",
              (isPhoto ? liked : vote === "up") ? "text-[var(--like)]" : "text-ink",
            )}
          >
            <Heart size={23} strokeWidth={1.85} className={cx((isPhoto ? liked : vote === "up") && "fill-current")} />
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            aria-label="Comments"
            className="text-ink transition-transform duration-100 active:scale-90"
          >
            <MessageCircle size={23} strokeWidth={1.85} />
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label="Share"
            className="text-ink transition-transform duration-100 active:scale-90"
          >
            <Send size={22} strokeWidth={1.85} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            toggleSaved(post.id);
            toast(saved ? "Removed from saved" : "Saved", saved ? "default" : "success");
          }}
          aria-label="Save"
          className="ml-auto text-ink transition-transform duration-100 active:scale-90"
        >
          <Bookmark size={23} strokeWidth={1.85} className={cx(saved && "fill-current")} />
        </button>
      </div>

      <div className="space-y-1 px-3 pb-1">
        {isPhoto ? (
          <p className="text-[13.5px] font-semibold text-ink">
            {formatCount(post.likesCount)} like{post.likesCount === 1 ? "" : "s"}
          </p>
        ) : (
          <div className="flex items-center gap-1.5 text-[12.5px] text-muted">
            <button
              type="button"
              onClick={() => void react(post.id, "upgrade", post)}
              className="font-semibold text-ink/90 hover:text-ink"
            >
              {formatCount(score)} like{score === 1 ? "" : "s"}
            </button>
            <span aria-hidden>·</span>
            <button type="button" onClick={() => setCommentsOpen(true)} className="font-semibold text-ink/90 hover:text-ink">
              {formatCount(shownComments)} repl{shownComments === 1 ? "y" : "ies"}
            </button>
          </div>
        )}

        {isPhoto ? photoCaption : null}
        {isPhoto ? extras : null}

        {isPhoto && post.commentCount > 0 ? (
          <button type="button" onClick={() => setCommentsOpen(true)} className="block text-[13px] text-muted">
            View all {formatCount(post.commentCount)} comments
          </button>
        ) : null}
      </div>

      <Modal open={commentsOpen} onClose={() => setCommentsOpen(false)} title="Comments" maxWidth="max-w-lg">
        <CommentThread
          comments={comments}
          loading={loading}
          onReply={(parentId, text) => add(text, parentId)}
          canInteract={Boolean(user)}
          toxicFilter={settings.toxicFilter}
        />
        <CommentComposer onSend={(text) => add(text)} />
      </Modal>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Options" maxWidth="max-w-sm">
        <div className="-mx-5 -my-4 divide-y divide-[var(--border)]">
          <MenuItem
            icon={<Quote size={16} strokeWidth={1.75} />}
            label="Quote repost"
            onClick={() => {
              setMenuOpen(false);
              setQuoteOpen(true);
            }}
          />
          <MenuItem
            icon={<Share2 size={16} strokeWidth={1.75} />}
            label="Share to…"
            onClick={() => {
              setMenuOpen(false);
              setShareOpen(true);
            }}
          />
          <MenuItem
            icon={<ThumbsDown size={16} strokeWidth={1.75} />}
            label={isPhoto ? (disliked ? "Remove dislike" : "Dislike post") : vote === "down" ? "Remove downgrade" : "Downgrade post"}
            onClick={() => {
              setMenuOpen(false);
              void react(post.id, isPhoto ? "dislike" : "downgrade", post);
            }}
          />
          {mine ? (
            <>
              <MenuItem
                icon={<Pencil size={16} strokeWidth={1.75} />}
                label="Edit post"
                onClick={() => {
                  setMenuOpen(false);
                  setEditOpen(true);
                }}
              />
              <MenuItem
                icon={<Pin size={16} strokeWidth={1.75} />}
                label={post.pinned ? "Unpin from profile" : "Pin to profile"}
                onClick={() => {
                  setMenuOpen(false);
                  void pinPost();
                }}
              />
              <MenuItem
                icon={<Trash2 size={16} strokeWidth={1.75} />}
                label="Delete post"
                danger
                onClick={() => {
                  setMenuOpen(false);
                  void remove(post.id);
                }}
              />
            </>
          ) : null}
        </div>
      </Modal>

      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} post={post} />

      <EditPostModal
        open={editOpen}
        initial={post.content}
        onClose={() => setEditOpen(false)}
        onSave={async (text) => {
          try {
            const { post: updated } = await api.editPost(post.id, text);
            replacePost(updated);
            toast("Post updated", "success");
            setEditOpen(false);
          } catch (error) {
            apiError(error);
          }
        }}
      />

      <QuoteRepostModal
        open={quoteOpen}
        original={post}
        onClose={() => setQuoteOpen(false)}
        onDone={() => {
          setQuoteOpen(false);
          bump();
        }}
      />
    </article>
  );
}

function CommentComposer({ onSend }: { onSend: (text: string) => Promise<void> }) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await onSend(draft.trim());
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="sticky -bottom-4 z-10 -mx-5 mt-3 flex items-center gap-2 border-t border-[var(--border)] bg-surface px-3 py-2.5">
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void send();
        }}
        placeholder="Add a comment…"
        className="h-10 min-w-0 flex-1 rounded-full bg-[var(--input)] px-4 text-[13.5px] text-ink outline-none placeholder:text-muted"
      />
      <button
        type="button"
        onClick={() => void send()}
        disabled={!draft.trim() || sending}
        className="shrink-0 text-[13.5px] font-semibold text-[var(--accent)] transition disabled:opacity-30"
      >
        Post
      </button>
    </div>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition hover:bg-ink/[0.05]",
        danger ? "text-[var(--like)]" : "text-ink",
      )}
    >
      {icon} {label}
    </button>
  );
}

function EditPostModal({
  open,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: string;
  onClose: () => void;
  onSave: (text: string) => void | Promise<void>;
}) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);

  return (
    <Modal open={open} onClose={onClose} title="Edit post" maxWidth="max-w-md">
      <textarea
        value={text}
        autoFocus
        rows={3}
        maxLength={500}
        onChange={(e) => setText(e.target.value)}
        className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--input)] p-3 text-sm text-ink outline-none focus:border-hairline-strong"
      />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-muted">{text.length}/500</span>
        <button
          type="button"
          onClick={async () => {
            if (!text.trim() || busy) return;
            setBusy(true);
            await onSave(text.trim());
            setBusy(false);
          }}
          disabled={!text.trim() || busy}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] transition disabled:opacity-40"
        >
          {busy ? "Saving..." : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function QuoteRepostModal({
  open,
  original,
  onClose,
  onDone,
}: {
  open: boolean;
  original: Post;
  onClose: () => void;
  onDone: () => void;
}) {
  const { toast, apiError } = useCliq();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <Modal open={open} onClose={onClose} title="Quote repost" maxWidth="max-w-md">
      <textarea
        value={text}
        autoFocus
        rows={3}
        maxLength={500}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add a comment"
        className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--input)] p-3 text-sm text-ink outline-none focus:border-hairline-strong"
      />
      <div className="mt-3">
        <QuotedPostEmbed
          post={{
            id: original.id,
            type: original.type,
            content: original.content,
            mediaUrl: original.mediaUrl,
            author: original.author,
            createdAt: original.createdAt,
          }}
        />
      </div>
      <button
        type="button"
        onClick={async () => {
          if (!text.trim() || busy) return;
          setBusy(true);
          try {
            const { post } = await api.createPost({ type: "chat", content: text.trim(), quotedPostId: original.id });
            await prependPost("chat", post);
            toast("Reposted", "success");
            onDone();
          } catch (error) {
            apiError(error);
          } finally {
            setBusy(false);
          }
        }}
        disabled={!text.trim() || busy}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--on-accent)] transition disabled:opacity-40"
      >
        {busy ? (
          "Posting..."
        ) : (
          <>
            <Check size={16} strokeWidth={2} /> Repost
          </>
        )}
      </button>
    </Modal>
  );
}
