"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bookmark,
  Check,
  Database,
  Film,
  Heart,
  Image as ImageIcon,
  LogOut,
  MessageCircle,
  MessageSquare,
  Palette,
  Play,
  Settings as SettingsIcon,
  Shield,
  Sparkles,
  UploadCloud,
  User,
} from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { api } from "@/lib/api-client";
import {
  browserNotificationsEnabled,
  disableBrowserNotifications,
  enableBrowserNotifications,
} from "@/lib/browser-notify";
import { Avatar, EmptyState, Modal, SectionCard, Toggle } from "@/components/ui/Primitives";
import { ACCENT_LIST } from "@/lib/theme";
import { INTEREST_OPTIONS, MESSAGE_SCOPES } from "@/lib/constants";
import { UserListModal } from "@/components/UserListModal";
import { ScoreBreakdownModal } from "@/components/ScoreBreakdownModal";
import { computeScore } from "@/lib/cliq-score";
import { useTheme } from "@/components/ThemeProvider";
import { useFeed, useStats } from "@/components/tabs/useFeed";
import type { AccentKey, Post, SessionUser } from "@/types/cliq";
import { PostCard } from "@/components/feed/PostCard";
import { cx, formatCount, meshGradient } from "@/lib/utils";

type ProfileSection = "grid" | "reels" | "text" | "saved";

export function ProfileTab() {
  const { user, apiError, fallbackMode, dbError, savedIds, settingsOpen, closeSettings, openSettings } = useCliq();
  const [editOpen, setEditOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<ProfileSection>("grid");
  const [listModal, setListModal] = useState<"followers" | "following" | null>(null);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [connections, setConnections] = useState<{ followers: string[]; following: string[] }>({
    followers: [],
    following: [],
  });

  const { posts: videoPosts } = useFeed("video");
  const { posts: photoPosts } = useFeed("photo");
  const { posts: chatPosts } = useFeed("chat");
  const { data: stats } = useStats();

  useEffect(() => {
    if (!user) return;
    void api
      .getFriends()
      .then((graph) =>
        setConnections({
          followers: graph.friends.map((f) => f.id),
          following: [...graph.friends.map((f) => f.id), ...graph.outgoing.map((o) => o.user.id)],
        }),
      )
      .catch(() => undefined);
  }, [user]);

  if (!user) return null;

  if (settingsOpen) {
    return <SettingsPanel user={user} onBack={closeSettings} fallbackMode={fallbackMode} dbError={dbError} />;
  }

  const mineVideos = videoPosts.filter((p) => p.userId === user.id);
  const minePhotos = photoPosts.filter((p) => p.userId === user.id);
  const mineChats = chatPosts.filter((p) => p.userId === user.id);
  const allPosts = [...mineVideos, ...minePhotos, ...mineChats];
  const saved = [...videoPosts, ...photoPosts, ...chatPosts]
    .filter((p) => savedIds.includes(p.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Real, explainable score derived from posts + friends + engagement + note.
  const scoreBreakdown = computeScore({
    posts: allPosts,
    friends: stats?.friends ?? 0,
    hasNote: Boolean(user.settings.note?.text),
  });

  const followers = stats?.friends ?? connections.followers.length;
  const following = stats?.following ?? connections.following.length;

  return (
    <div className="mx-auto w-full max-w-[935px] px-0 pb-6 md:px-6 md:py-8">
      <ProfileHeader
        user={user}
        postCount={stats?.posts ?? allPosts.length}
        followers={followers}
        following={following}
        onEdit={() => setEditOpen(true)}
        onSettings={openSettings}
        onOpenFollowers={() => setListModal("followers")}
        onOpenFollowing={() => setListModal("following")}
      />

      <div className="flex items-center gap-3 px-4 pb-4 pt-1 md:px-6">
        <button
          type="button"
          onClick={() => setScoreOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--input)] px-3 py-1 text-[12px] font-medium text-ink transition active:scale-95"
        >
          <Sparkles size={12} /> Cliq Score {formatCount(scoreBreakdown.total)}
        </button>
        {(user.interests ?? []).length > 0 ? (
          <p className="min-w-0 truncate text-[12px] text-muted">{(user.interests ?? []).slice(0, 4).map((i) => `#${i}`).join(" ")}</p>
        ) : null}
      </div>

      <ScoreBreakdownModal open={scoreOpen} onClose={() => setScoreOpen(false)} breakdown={scoreBreakdown} />

      <ProfileTabs active={profileTab} onChange={setProfileTab} />

      {profileTab === "grid" ? (
        <MediaGrid posts={minePhotos} kind="photos" />
      ) : profileTab === "reels" ? (
        <MediaGrid posts={mineVideos} kind="reels" />
      ) : (
        <PostList posts={profileTab === "text" ? mineChats : saved} emptyKind={profileTab} />
      )}

      <EditProfileModal open={editOpen} onClose={() => setEditOpen(false)} user={user} onError={apiError} />

      <UserListModal
        open={listModal !== null}
        title={listModal === "followers" ? "Followers" : "Following"}
        userIds={listModal === "following" ? connections.following : connections.followers}
        onClose={() => setListModal(null)}
        onOpenProfile={() => setListModal(null)}
      />
    </div>
  );
}

/** Icon tabs with a sliding indicator, like the profile grid / reels / tagged row. */
function ProfileTabs({ active, onChange }: { active: ProfileSection; onChange: (next: ProfileSection) => void }) {
  const tabs = [
    { key: "grid", label: "Grid", icon: ImageIcon },
    { key: "reels", label: "Reels", icon: Film },
    { key: "text", label: "Text", icon: MessageSquare },
    { key: "saved", label: "Saved", icon: Bookmark },
  ] as const;
  const activeIndex = tabs.findIndex((t) => t.key === active);

  return (
    <div className="relative flex border-y border-hairline">
      {tabs.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-label={label}
          aria-current={active === key ? "page" : undefined}
          className={cx(
            "flex flex-1 items-center justify-center py-2.5 transition",
            active === key ? "text-ink" : "text-muted",
          )}
        >
          <Icon size={22} strokeWidth={active === key ? 2.1 : 1.7} />
        </button>
      ))}
      <span
        aria-hidden
        className="cliq-tab-underline absolute inset-x-0 bottom-0 h-[2px] bg-ink"
        style={{ width: `${100 / tabs.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
      />
    </div>
  );
}

/** Edge-to-edge 3-column grid: square for photos, 9:16 for reels. */
function MediaGrid({ posts, kind }: { posts: Post[]; kind: "photos" | "reels" }) {
  const [preview, setPreview] = useState<Post | null>(null);
  const [broken, setBroken] = useState<string[]>([]);

  if (posts.length === 0) {
    return (
      <EmptyState
        icon={kind === "reels" ? <Film size={24} strokeWidth={1.75} /> : <ImageIcon size={24} strokeWidth={1.75} />}
        title={kind === "reels" ? "No reels yet" : "No posts yet"}
        hint={kind === "reels" ? "Videos you post will appear here." : "Photos you post will appear here."}
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-[2px] pt-[2px]">
        {posts.map((post) => (
          <button
            key={post.id}
            type="button"
            onClick={() => setPreview(post)}
            aria-label="Open post"
            className={cx(
              "group relative overflow-hidden bg-[var(--media-backdrop)]",
              kind === "reels" ? "aspect-[9/16]" : "aspect-square",
            )}
          >
            {post.mediaUrl && !broken.includes(post.id) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.mediaUrl}
                alt={post.content || "Post"}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
                onError={() => setBroken((prev) => [...prev, post.id])}
              />
            ) : (
              <span className="grid h-full w-full place-items-center text-faint">
                <ImageIcon size={20} strokeWidth={1.5} />
              </span>
            )}

            {kind === "reels" ? (
              <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-white drop-shadow">
                <Play size={11} className="fill-current" /> {formatCount(post.dislikesCount + post.likesCount)}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {preview ? <MediaModal post={preview} onClose={() => setPreview(null)} /> : null}
    </>
  );
}

function MediaModal({ post, onClose }: { post: Post; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="Post" maxWidth="max-w-2xl">
      <div className="cliq-media-well -mx-5 -mt-4 flex items-center justify-center">
        {post.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.mediaUrl} alt={post.content || "Post"} className="max-h-[70dvh] w-full object-contain" decoding="async" />
        ) : null}
      </div>
      {post.content ? <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-ink">{post.content}</p> : null}
      <div className="mt-2 flex items-center gap-4 text-[13px] text-muted">
        <span className="inline-flex items-center gap-1">
          <Heart size={14} strokeWidth={1.75} /> {formatCount(post.likesCount)}
        </span>
        <span className="inline-flex items-center gap-1">
          <MessageCircle size={14} strokeWidth={1.75} /> {formatCount(post.commentCount)}
        </span>
      </div>
    </Modal>
  );
}

/** Text posts (and saved posts) as a clean vertical list. */
function PostList({ posts, emptyKind }: { posts: Post[]; emptyKind: "text" | "saved" }) {
  if (posts.length === 0) {
    return (
      <EmptyState
        icon={emptyKind === "saved" ? <Bookmark size={24} strokeWidth={1.75} /> : <MessageSquare size={24} strokeWidth={1.75} />}
        title={emptyKind === "saved" ? "Nothing saved yet" : "No text posts yet"}
        hint={emptyKind === "saved" ? "Posts you save are collected here." : "Thoughts you share show up here."}
      />
    );
  }

  return (
    <div>
      {posts.map((post) => (
        <PostCard key={post.id} post={post} onOpenProfile={() => undefined} compact />
      ))}
    </div>
  );
}

function ProfileHeader({
  user,
  postCount,
  followers,
  following,
  onEdit,
  onSettings,
  onOpenFollowers,
  onOpenFollowing,
}: {
  user: SessionUser;
  postCount: number;
  followers: number;
  following: number;
  onEdit: () => void;
  onSettings: () => void;
  onOpenFollowers: () => void;
  onOpenFollowing: () => void;
}) {
  const stats: { label: string; value: number; onClick?: () => void }[] = [
    { label: "posts", value: postCount },
    { label: "followers", value: followers, onClick: onOpenFollowers },
    { label: "following", value: following, onClick: onOpenFollowing },
  ];

  return (
    <div className="pb-4">
      {user.bannerUrl ? (
        <div className="relative h-24 w-full overflow-hidden border-b border-hairline md:h-32 md:rounded-xl md:border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={user.bannerUrl} alt="" className="h-full w-full object-cover" decoding="async" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--cover-fade)] to-transparent" />
        </div>
      ) : null}

      <div className="flex items-center gap-6 px-4 pt-4 md:items-start md:gap-10 md:px-6 md:pt-6">
        {/* Phones: 76px avatar with the stats row beside it, like the app. */}
        <span className="shrink-0 rounded-full ring-1 ring-[var(--border)] md:hidden">
          <Avatar user={user} size={76} />
        </span>
        <div className="flex flex-1 items-center justify-around md:hidden">
          {stats.map(({ label, value, onClick }) => (
            <button key={label} type="button" onClick={onClick} disabled={!onClick} className="px-1 text-center">
              <span className="block text-[15px] font-bold text-ink">{formatCount(value)}</span>
              <span className="block text-[12px] text-muted">{label}</span>
            </button>
          ))}
        </div>

        {/* Desktop: 150px avatar on the left, everything else in one column. */}
        <span className="hidden shrink-0 md:block">
          <Avatar user={user} size={150} />
        </span>

        <div className="hidden min-w-0 flex-1 flex-col gap-4 md:flex">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="truncate text-[20px] font-normal text-ink">{user.username}</h1>
            <button
              type="button"
              onClick={onEdit}
              className="h-8 rounded-lg bg-[var(--input)] px-4 text-[13.5px] font-semibold text-ink transition active:scale-95"
            >
              Edit profile
            </button>
            <button
              type="button"
              onClick={onSettings}
              aria-label="Settings"
              className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--input)] text-ink transition active:scale-95"
            >
              <SettingsIcon size={16} strokeWidth={2} />
            </button>
          </div>

          <div className="flex gap-8 text-[14.5px]">
            {stats.map(({ label, value, onClick }) => (
              <button key={label} type="button" onClick={onClick} disabled={!onClick} className="text-left disabled:cursor-default">
                <span className="mr-1 font-semibold text-ink">{formatCount(value)}</span>
                <span className="text-ink/90">{label}</span>
              </button>
            ))}
          </div>

          <div>
            <p className="text-[14px] font-semibold text-ink">{user.displayName}</p>
            {user.bio ? <p className="mt-0.5 whitespace-pre-line text-[14px] leading-[1.4] text-ink">{user.bio}</p> : null}
          </div>
        </div>
      </div>

      {/* Phones: name, bio, then a full-width action row. */}
      <div className="px-4 md:hidden">
        <p className="mt-3 text-[13.5px] font-semibold text-ink">{user.displayName}</p>
        {user.bio ? <p className="mt-0.5 whitespace-pre-line text-[13.5px] leading-[1.4] text-ink">{user.bio}</p> : null}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="h-8 flex-1 rounded-lg bg-[var(--input)] text-[13px] font-semibold text-ink transition active:scale-[0.98]"
          >
            Edit profile
          </button>
          <button
            type="button"
            onClick={onSettings}
            aria-label="Settings"
            className="grid h-8 w-10 place-items-center rounded-lg bg-[var(--input)] text-ink transition active:scale-95"
          >
            <SettingsIcon size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}

function EditProfileModal({
  open,
  onClose,
  user,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
  onError: (error: unknown) => void;
}) {
  const { theme } = useTheme();
  const { refreshUser, toast } = useCliq();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [age, setAge] = useState(user.age ? String(user.age) : "");
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? "");
  const [bannerUrl, setBannerUrl] = useState(user.bannerUrl ?? "");
  const [interests, setInterests] = useState<string[]>(user.interests);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(user.displayName);
    setBio(user.bio);
    setAge(user.age ? String(user.age) : "");
    setAvatarUrl(user.avatarUrl ?? "");
    setBannerUrl(user.bannerUrl ?? "");
    setInterests(user.interests);
  }, [open, user]);

  async function save() {
    setBusy(true);
    try {
      await api.updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        age: age.trim() ? Number(age) : null,
        avatarUrl: avatarUrl.trim() || null,
        bannerUrl: bannerUrl.trim() || null,
        interests,
      });
      await refreshUser();
      toast("Profile updated", "success");
      onClose();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  }

  function readImage(file: File, apply: (value: string) => void) {
    const reader = new FileReader();
    reader.onload = () => apply(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  }

  const inputClass =
    "w-full rounded-lg border border-hairline bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-hairline-strong";

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-hairline bg-surface p-3">
          <Avatar
            user={{ id: user.id, username: user.username, displayName: displayName || user.displayName, avatarUrl: avatarUrl || null }}
            size={52}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{displayName || user.displayName}</p>
            <p className="truncate text-xs text-muted">@{user.username}</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink/10 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink/15">
            <ImageIcon size={13} strokeWidth={1.75} /> Avatar
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readImage(file, setAvatarUrl);
              }}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Display name</span>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} className={inputClass} />
        </label>

        <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Age</span>
            <input
              value={age}
              onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Avatar image URL</span>
            <input
              value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-hairline bg-surface p-3">
          <span className="h-12 w-20 shrink-0 overflow-hidden rounded-md" style={{ backgroundImage: bannerUrl ? undefined : meshGradient(user.username, theme) }}>
            {bannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bannerUrl} alt="" className="h-full w-full object-cover"  loading="lazy" decoding="async" />
            ) : null}
          </span>
          <span className="min-w-0 flex-1 text-xs text-muted">Cover banner — leave empty for an auto gradient</span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink/10 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink/15">
            <UploadCloud size={13} strokeWidth={1.75} /> Banner
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readImage(file, setBannerUrl);
              }}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Bio</span>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={300} className={cx(inputClass, "resize-none")} />
        </label>

        <div>
          <span className="mb-1.5 block text-xs font-medium text-muted">Interests</span>
          <div className="flex flex-wrap gap-1.5">
            {INTEREST_OPTIONS.map((interest) => {
              const active = interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => setInterests((prev) => (active ? prev.filter((i) => i !== interest) : [...prev, interest]))}
                  className={cx(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition",
                    active ? "bg-ink text-canvas" : "bg-surface text-muted hover:text-ink/90",
                  )}
                >
                  {active ? <Check size={12} strokeWidth={2.5} /> : null}
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-ink disabled:opacity-50"
        >
          {busy ? "Saving..." : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function SettingsPanel({
  user,
  onBack,
  fallbackMode,
  dbError,
}: {
  user: SessionUser;
  onBack: () => void;
  fallbackMode: boolean;
  dbError: string | null;
}) {
  const { settings, updateSettings, logOut, toast, mediaUnconfigured } = useCliq();
  const [pushEnabled, setPushEnabled] = useState(false);

  useEffect(() => {
    setPushEnabled(browserNotificationsEnabled());
  }, []);

  return (
    <div className="mx-auto w-full max-w-[620px] px-4 py-6">
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg bg-ink/10 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink/15"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> Back
        </button>
        <h2 className="text-base font-semibold text-ink">Settings</h2>
      </div>

      {fallbackMode ? (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-[var(--down)]/40 bg-[var(--down)]/10 p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--down)]" />
          <div className="text-xs leading-relaxed text-[var(--down)]">
            <p className="font-semibold">Storage is running in fallback mode</p>
            <p className="mt-1 text-[var(--down)]">
              Cliq is using a temporary in-memory store, so data may disappear when the server restarts. Set{" "}
              <code className="rounded bg-surface-2 px-1">DATABASE_URL</code> and{" "}
              <code className="rounded bg-surface-2 px-1">CLIQ_SESSION_SECRET</code>, then redeploy.
            </p>
            {dbError ? (
              <p className="mt-2 break-words rounded-lg bg-surface-2 px-2.5 py-2 font-mono text-[11px] text-[var(--down)]">{dbError}</p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[var(--up)]/30 bg-[var(--up)]/10 px-4 py-3 text-xs font-medium text-[var(--up)]">
          <Database size={14} strokeWidth={1.75} /> Connected to your database — your data is persisted.
        </div>
      )}

      {mediaUnconfigured ? (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-[var(--down)]/40 bg-[var(--down)]/10 p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--down)]" />
          <div className="text-xs leading-relaxed text-[var(--down)]">
            <p className="font-semibold">Direct media uploads are off</p>
            <p className="mt-1 text-[var(--down)]">
              Set <code className="rounded bg-surface-2 px-1">NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME</code> and{" "}
              <code className="rounded bg-surface-2 px-1">NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET</code> in Vercel, then
              redeploy. Until then you can still paste image and video URLs.
            </p>
          </div>
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[var(--up)]/30 bg-[var(--up)]/10 px-4 py-3 text-xs font-medium text-[var(--up)]">
          <UploadCloud size={14} strokeWidth={1.75} /> Media uploads are enabled.
        </div>
      )}

      <SectionCard className="mb-4">
        <SectionTitle icon={<User size={15} strokeWidth={1.75} />} title="Account" />
        <div className="mt-3 space-y-2 text-sm">
          <Row label="Username" value={`@${user.username}`} />
          <Row label="Email" value={user.email || "Not set"} />
        </div>
      </SectionCard>

      <SectionCard className="mb-4">
        <SectionTitle icon={<Shield size={15} strokeWidth={1.75} />} title="Privacy" />
        <div className="mt-3">
          <Toggle
            checked={settings.privateProfile}
            onChange={(v) => {
              void updateSettings({ privateProfile: v });
              toast(v ? "Profile is now private" : "Profile is public", v ? "success" : "default");
            }}
            label="Private profile"
            hint="Only approved followers can see your posts"
          />
          <div className="border-b border-hairline py-3.5">
            <p className="text-sm font-medium text-ink">Who can message me</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MESSAGE_SCOPES.map((scope) => (
                <button
                  key={scope.key}
                  type="button"
                  onClick={() => {
                    void updateSettings({ whoCanMessage: scope.key });
                    toast(`Messages: ${scope.label}`, "success");
                  }}
                  className={cx(
                    "rounded-full px-3 py-1 text-xs font-medium transition",
                    settings.whoCanMessage === scope.key ? "bg-ink text-canvas" : "bg-surface text-muted hover:text-ink/90",
                  )}
                >
                  {scope.label}
                </button>
              ))}
            </div>
          </div>
          <Toggle
            checked={settings.showOnline}
            onChange={(v) => void updateSettings({ showOnline: v })}
            label="Show activity status"
            hint="Let friends see when you're active"
          />
          <Toggle
            checked={settings.hideDislikes}
            onChange={(v) => {
              void updateSettings({ hideDislikes: v });
              toast(v ? "Dislike counts hidden" : "Dislike counts visible", "success");
            }}
            label="Hide dislike counts on my posts"
          />
          <Toggle
            checked={settings.toxicFilter}
            onChange={(v) => void updateSettings({ toxicFilter: v })}
            label="Word filter"
            hint="Softens unkind words in content you view"
          />
        </div>
      </SectionCard>

      <SectionCard className="mb-4">
        <SectionTitle icon={<Palette size={15} strokeWidth={1.75} />} title="Appearance" />
        <div className="mt-3">
          <p className="text-sm font-medium text-ink">Accent color</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ACCENT_LIST.map((accent) => (
              <button
                key={accent.key}
                type="button"
                onClick={() => {
                  void updateSettings({ accent: accent.key as AccentKey });
                  toast(`${accent.label} applied`, "success");
                }}
                className={cx(
                  "rounded-lg border px-3 py-2 text-left transition",
                  settings.accent === accent.key ? "border-ink" : "border-hairline hover:border-hairline-strong",
                )}
              >
                <span className="block h-2 w-full rounded-full" style={{ background: accent.gradient }} />
                <span className="mt-1.5 block text-xs font-medium text-ink">{accent.label}</span>
              </button>
            ))}
          </div>
          <Toggle
            checked={settings.autoplay}
            onChange={(v) => void updateSettings({ autoplay: v })}
            label="Autoplay videos"
            hint="Videos start playing as you scroll the feed"
          />
        </div>
      </SectionCard>

      <SectionCard className="mb-4">
        <SectionTitle icon={<Bell size={15} strokeWidth={1.75} />} title="Notifications" />
        <div className="mt-3">
          <Toggle checked={settings.notifCliqUp} onChange={(v) => void updateSettings({ notifCliqUp: v })} label="Follow requests" />
          <Toggle checked={settings.notifMessages} onChange={(v) => void updateSettings({ notifMessages: v })} label="Direct messages" />
          <Toggle checked={settings.notifVotes} onChange={(v) => void updateSettings({ notifVotes: v })} label="Likes & upgrades" />
          <Toggle checked={settings.notifComments} onChange={(v) => void updateSettings({ notifComments: v })} label="Comments" />
          <Toggle
            checked={pushEnabled}
            onChange={(v) => {
              if (!v) {
                disableBrowserNotifications();
                setPushEnabled(false);
                toast("Notifications turned off", "default");
                return;
              }
              void enableBrowserNotifications().then((granted) => {
                setPushEnabled(granted);
                toast(granted ? "Notifications enabled" : "Your browser blocked notifications", granted ? "success" : "danger");
              });
            }}
            label="Browser notifications"
            hint="Get native device alerts for new activity"
          />
        </div>
      </SectionCard>

      <SectionCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Shield size={13} strokeWidth={1.75} /> Passwords are hashed. Sessions are httpOnly.
        </div>
        <button
          type="button"
          onClick={() => void logOut()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-ink/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--like)] transition hover:bg-ink/15"
        >
          <LogOut size={13} strokeWidth={1.75} /> Log out
        </button>
      </SectionCard>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted">{icon}</span>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2">
      <span className="text-xs text-muted">{label}</span>
      <span className="truncate text-xs font-medium text-ink/90">{value}</span>
    </div>
  );
}
