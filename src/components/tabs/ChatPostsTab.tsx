"use client";

import { useState } from "react";
import {
  BarChart2,
  Bookmark,
  Check,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Quote,
  Repeat2,
  Send,
  Share,
  Trash2,
} from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { Avatar, EmptyState, IconButton, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { CommentThread, HashtagText, VoteBar } from "@/components/ui/FeedBits";
import { StoryNotesBar } from "@/components/stories/StoryNotesBar";
import { QuotedPostEmbed } from "@/components/tabs/QuotedPostEmbed";
import { ShareSheet } from "@/components/ShareSheet";
import { matchesSearch, prependPost, useComments, useFeed } from "@/components/tabs/useFeed";
import { useScrollDirection } from "@/lib/use-scroll-direction";
import { usePostActions } from "@/components/tabs/usePostActions";
import { api } from "@/lib/api-client";
import { FLAIRS } from "@/lib/constants";
import type { Post } from "@/types/cliq";
import { censor, cx, timeAgo } from "@/lib/utils";

type FeedMode = "for-you" | "following";

export function ChatPostsTab({ search, onOpenProfile }: { search: string; onOpenProfile: (id: string) => void }) {
  const { posts, loading } = useFeed("chat");
  const { setCreateOpen, followingIds } = useCliq();
  const [mode, setMode] = useState<FeedMode>("for-you");
  const appBarHidden = useScrollDirection();

  const matched = posts.filter((p) => matchesSearch(p, search));
  const visible =
    mode === "following" ? matched.filter((p) => p.author && followingIds.includes(p.author.id)) : matched;

  return (
    <div className="min-h-[60dvh]">
      {/* Sticky header: For you / Following */}
      <div
        className={cx(
          "sticky z-30 flex h-12 border-b border-hairline bg-[var(--chrome)] backdrop-blur-xl transition-[top] duration-200",
          appBarHidden ? "top-0" : "top-14",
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
            className="relative flex flex-1 items-center justify-center transition-colors duration-150 active:bg-ink/[0.03]"
          >
            <span className={cx("text-[15px]", mode === key ? "font-semibold text-ink" : "font-normal text-muted")}>
              {label}
            </span>
            {mode === key ? <span className="absolute inset-x-0 bottom-0 mx-auto h-0.5 w-10 rounded-full bg-ink" /> : null}
          </button>
        ))}
      </div>

      {/* Stories ring bar + 24h notes, in one hairline-bounded strip. */}
      <div className="border-b border-hairline px-4 py-2.5">
        <StoryNotesBar bare onOpenProfile={onOpenProfile} />
      </div>

      <Composer />

      {loading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<MessageCircle size={26} strokeWidth={1.75} />}
          title={search ? "No posts match that search" : mode === "following" ? "No posts from people you follow" : "No posts yet"}
          hint={
            search
              ? "Try a different search."
              : mode === "following"
                ? "Follow people to see their posts here."
                : "Be the first to post — ask a question or share a hot take."
          }
          actionLabel={mode === "for-you" && !search ? "Create a post" : undefined}
          onAction={mode === "for-you" && !search ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        visible.map((post) => <PostRow key={post.id} post={post} onOpenProfile={onOpenProfile} />)
      )}
    </div>
  );
}

function Composer() {
  const { user, toast, apiError, bump } = useCliq();
  const [text, setText] = useState("");
  const [flair, setFlair] = useState(FLAIRS[0]);
  const [pollMode, setPollMode] = useState(false);
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [busy, setBusy] = useState(false);
  /**
   * Collapsed by default.
   *
   * Previously this row always rendered a six-pill hashtag cloud plus a poll
   * builder, which dominated the top of the feed. Now it is a single prompt line
   * that expands into the full composer on tap — one tap to write, and the feed
   * gets its space back.
   */
  const [expanded, setExpanded] = useState(false);

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const { post } = await api.createPost({
        type: "chat",
        content: text.trim(),
        flair: flair.label,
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

  // Collapsed: a single quiet prompt line. Tapping it reveals the composer.
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="flex w-full items-center gap-2.5 border-b border-hairline px-3 py-2 text-left transition-colors duration-150 active:bg-ink/[0.04] md:gap-3 md:px-4 md:py-3"
      >
        {user ? <Avatar user={user} size={36} /> : null}
        <span className="flex-1 text-[13.5px] text-muted md:text-[15px]">What&apos;s on your mind?</span>
        <span className="rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-ink/70">Post</span>
      </button>
    );
  }

  return (
    <div className="flex gap-2.5 border-b border-hairline px-3 py-2.5 md:gap-3 md:p-4">
      {user ? <Avatar user={user} size={40} /> : null}
      <div className="min-w-0 flex-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={500}
          autoFocus
          placeholder="What's on your mind?"
          className="w-full resize-none bg-transparent py-1.5 text-[15px] text-ink outline-none placeholder:text-muted"
        />

        {/* Flairs only appear once the composer is open. */}
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
          {FLAIRS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setFlair(f)}
              className={cx(
                "shrink-0 rounded-full px-2.5 py-1 text-xs transition",
                flair.label === f.label
                  ? "bg-ink font-semibold text-canvas"
                  : "bg-surface text-muted hover:text-ink/90",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {pollMode ? (
          <div className="mt-3 space-y-2">
            {options.map((opt, i) => (
              <input
                key={i}
                value={opt}
                onChange={(e) => setOptions((prev) => prev.map((p, idx) => (idx === i ? e.target.value : p)))}
                placeholder={`Option ${i + 1}`}
                className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-hairline-strong"
              />
            ))}
            {options.length < 4 ? (
              <button
                type="button"
                onClick={() => setOptions((prev) => [...prev, ""])}
                className="text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Add option
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 flex items-center justify-between border-t border-hairline pt-3">
          <div className="flex items-center gap-1 text-muted">
            <IconButton icon={<ImageIcon size={18} strokeWidth={1.75} />} title="Media" />
            <button
              type="button"
              onClick={() => setPollMode((v) => !v)}
              title="Poll"
              className={cx(
                "grid h-8 w-8 place-items-center rounded-full transition",
                pollMode ? "text-[var(--accent)]" : "text-muted hover:text-ink/90",
              )}
            >
              <BarChart2 size={18} strokeWidth={1.75} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!text.trim() || busy}
            className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-canvas transition hover:bg-ink disabled:opacity-40"
          >
            {busy ? "Posting..." : "Post"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PostRow({ post, onOpenProfile }: { post: Post; onOpenProfile: (id: string) => void }) {
  const { user, toast, savedIds, toggleSaved, settings, bump, apiError } = useCliq();
  const { react, votePoll, remove, replacePost } = usePostActions();

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const { comments, loading, add } = useComments(post.id, commentsOpen);

  const saved = savedIds.includes(post.id);
  const mine = post.userId === user?.id;
  const hideCounts = settings.hideDislikes && mine;
  const vote = post.myReaction === "upgrade" ? "up" : post.myReaction === "downgrade" ? "down" : null;
  const score = post.upgradesCount - post.downgradesCount;
  const pollTotal = post.poll ? post.poll.options.reduce((sum, o) => sum + o.votes, 0) : 0;

  async function pinPost(id: string, pinned: boolean) {
    try {
      const { post: updated } = await api.pinPost(id, pinned);
      replacePost(updated);
      toast(pinned ? "Pinned to your profile" : "Unpinned", "success");
    } catch (error) {
      apiError(error);
    }
  }

  return (
    <article className="flex gap-2.5 border-b border-hairline px-3 py-2 transition-colors hover:bg-ink/[0.03] md:gap-3 md:px-4 md:py-3.5">
      <button
        type="button"
        onClick={() => post.author && onOpenProfile(post.author.id)}
        className="shrink-0 self-start rounded-full transition hover:opacity-90"
        aria-label="Open profile"
      >
        {post.author ? (
          <>
            <span className="md:hidden">
              <Avatar user={post.author} size={32} />
            </span>
            <span className="hidden md:inline-flex">
              <Avatar user={post.author} size={40} />
            </span>
          </>
        ) : (
          <span className="block h-8 w-8 rounded-full bg-ink/10 md:h-10 md:w-10" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => post.author && onOpenProfile(post.author.id)}
            className="truncate text-[13px] font-semibold text-ink hover:underline md:text-[15px]"
          >
            {post.author?.displayName ?? "Cliq User"}
          </button>
          <span className="truncate text-[11px] text-muted md:text-sm">@{post.author?.username ?? "unknown"}</span>
          <span className="shrink-0 text-[11px] text-muted md:text-sm">· {timeAgo(post.createdAt)}</span>
          {post.pinned ? (
            <span className="ml-1 inline-flex items-center gap-1 text-[11px] text-muted">
              <Pin size={11} strokeWidth={1.75} /> Pinned
            </span>
          ) : null}

          <button
            type="button"
            aria-label="Post options"
            onClick={() => setMenuOpen(true)}
            className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition-transform duration-150 hover:bg-ink/[0.06] hover:text-ink active:scale-90"
          >
            <MoreHorizontal size={18} strokeWidth={1.75} />
          </button>
        </header>

        {post.content ? (
          <p className="mt-1 text-[13.5px] leading-snug text-[var(--ink)] md:text-[15px]">
            <HashtagText text={censor(post.content, settings.toxicFilter)} />
          </p>
        ) : null}

        {post.quotedPost ? <QuotedPostEmbed post={post.quotedPost} /> : null}

        {post.poll ? (
          <div className="mt-3 space-y-2">
            {post.poll.options.map((opt) => {
              const pct = pollTotal > 0 ? Math.round((opt.votes / pollTotal) * 100) : 0;
              const voted = post.poll?.votedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void votePoll(post.id, opt.id, post)}
                  className={cx(
                    "relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left transition",
                    voted ? "border-[var(--accent)]" : "border-hairline hover:border-hairline-strong",
                  )}
                >
                  <span className="absolute inset-y-0 left-0 bg-ink/10 transition-[width] duration-500" style={{ width: `${pct}%` }} />
                  <span className="relative flex items-center justify-between text-sm text-ink">
                    <span className="truncate">{opt.text}</span>
                    <span className="tabular-nums text-ink/70">{pct}%</span>
                  </span>
                </button>
              );
            })}
            <p className="text-xs text-muted">
              {pollTotal} vote{pollTotal === 1 ? "" : "s"} · {post.poll.votedOptionId ? "You voted" : "Tap to vote"}
            </p>
          </div>
        ) : null}

        <div className="mt-2 flex w-full items-center justify-between text-muted md:mt-3 md:max-w-[420px]">
          <VoteBar
            score={hideCounts ? 0 : score}
            vote={vote}
            onUp={() => void react(post.id, "upgrade", post)}
            onDown={() => void react(post.id, "downgrade", post)}
            size="sm"
          />
          <IconButton
            icon={<MessageCircle size={22} strokeWidth={1.75} className="md:h-[18px] md:w-[18px]" />}
            count={commentsOpen ? comments.length : post.commentCount}
            onClick={() => setCommentsOpen((v) => !v)}
            title="Comments"
          />
          <IconButton
            icon={<Repeat2 size={22} strokeWidth={1.75} className="md:h-[18px] md:w-[18px]" />}
            count={0}
            onClick={() => {
              setQuoteOpen(true);
            }}
            title="Repost"
          />
          <IconButton
            icon={<Bookmark size={22} strokeWidth={1.75} className={cx("md:h-[18px] md:w-[18px]", saved && "fill-current")} />}
            active={saved}
            onClick={() => {
              toggleSaved(post.id);
              toast(saved ? "Removed from Saved" : "Saved", saved ? "default" : "success");
            }}
            title="Save"
          />
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-full transition-colors duration-150 hover:text-ink/90"
            aria-label="Share post"
          >
            <Share size={22} strokeWidth={1.75} className="md:h-[18px] md:w-[18px]" />
          </button>
        </div>

          <Modal
            open={commentsOpen}
            onClose={() => setCommentsOpen(false)}
            title={`Comments · ${post.commentCount}`}
            maxWidth="max-w-lg"
          >
            <CommentThread
              comments={comments}
              loading={loading}
              onReply={(parentId, text) => add(text, parentId)}
              canInteract={Boolean(user)}
              toxicFilter={settings.toxicFilter}
            />
            <div className="sticky bottom-0 -mx-5 -mb-4 mt-3 flex items-center gap-2 border-t border-hairline bg-surface px-4 py-3">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && draft.trim()) {
                    void add(draft);
                    setDraft("");
                  }
                }}
                placeholder="Add a comment…"
                className="min-w-0 flex-1 rounded-full border border-hairline bg-surface-2 px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:border-hairline-strong"
              />
              <button
                type="button"
                onClick={() => {
                  if (draft.trim()) {
                    void add(draft);
                    setDraft("");
                  }
                }}
                disabled={!draft.trim()}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] transition-transform duration-150 disabled:opacity-30 active:scale-90"
                aria-label="Send reply"
              >
                <Send size={16} strokeWidth={1.75} />
              </button>
            </div>
          </Modal>
      </div>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Post" maxWidth="max-w-sm">
        <div className="-mx-5 -my-4 divide-y divide-hairline">
          <MenuItem
            icon={<Quote size={16} strokeWidth={1.75} />}
            label="Quote repost"
            onClick={() => {
              setQuoteOpen(true);
              setMenuOpen(false);
            }}
          />
          {mine ? (
            <>
              <MenuItem
                icon={<Pencil size={16} strokeWidth={1.75} />}
                label="Edit post"
                onClick={() => {
                  setEditOpen(true);
                  setMenuOpen(false);
                }}
              />
              <MenuItem
                icon={<Pin size={16} strokeWidth={1.75} />}
                label={post.pinned ? "Unpin from profile" : "Pin to profile"}
                onClick={() => {
                  void pinPost(post.id, !post.pinned);
                  setMenuOpen(false);
                }}
              />
              <MenuItem
                icon={<Trash2 size={16} strokeWidth={1.75} />}
                label="Delete post"
                danger
                onClick={() => {
                  void remove(post.id);
                  setMenuOpen(false);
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

/** One row inside a post's 3-dot menu. */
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
        "flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition hover:bg-ink/10",
        danger ? "text-[var(--like)]" : "text-ink/90",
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
        className="w-full resize-none rounded-lg border border-hairline bg-black p-3 text-sm text-ink outline-none focus:border-hairline-strong"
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
          className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-canvas transition hover:bg-ink disabled:opacity-40"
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
        className="w-full resize-none rounded-lg border border-hairline bg-black p-3 text-sm text-ink outline-none focus:border-hairline-strong"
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
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-ink disabled:opacity-40"
      >
        {busy ? "Posting..." : (
          <>
            <Check size={16} strokeWidth={2} /> Repost
          </>
        )}
      </button>
    </Modal>
  );
}
