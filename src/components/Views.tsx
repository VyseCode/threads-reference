"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatCount } from "@/components/api";
import type { AppNotification, Draft, MeUser, Post, Topic, User } from "@/components/types";
import { Avatar, Button, EmptyState, ErrorState, Field, Modal, PostSkeleton, Switch, Tabs, TextArea, TextInput } from "@/components/ui";
import { PostCard, FollowButton } from "@/components/PostCard";
import { Composer, type ComposerTarget } from "@/components/Composer";
import {
  BookmarkIcon,
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  LayersIcon,
  SearchIcon,
  SparklesIcon,
  TreeIcon,
} from "@/components/icons";

export type Nav = {
  openPost: (id: string) => void;
  openProfile: (username: string) => void;
  openTopic: (slug: string) => void;
  toast: (message: string, kind?: "success" | "error") => void;
  setComposer: (t: ComposerTarget | null) => void;
  refreshMe: () => Promise<void>;
};

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (cancelled) return;
      setLoading(true);
      setError(null);
      loader()
        .then((result) => {
          if (!cancelled) setData(result);
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(e instanceof Error ? e.message : "Could not load.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  return { data, error, loading, reload, setData };
}

function postHandlers(nav: Nav, onChanged?: (p: Post) => void, onDeleted?: (id: string) => void) {
  return {
    onOpenPost: nav.openPost,
    onOpenProfile: nav.openProfile,
    onOpenTopic: nav.openTopic,
    onReply: (post: Post) => nav.setComposer({ kind: "reply", post }),
    onQuote: (post: Post) => nav.setComposer({ kind: "quote", post }),
    onChanged: onChanged ?? (() => {}),
    onDeleted: onDeleted ?? (() => {}),
    toast: nav.toast,
  };
}

/* ---------------- Home / Feed ---------------- */
export function HomeView({ me, nav }: { me: MeUser; nav: Nav }) {
  const [tab, setTab] = useState<"foryou" | "following">("foryou");
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextCursor: string | null, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ tab, limit: "20" });
        if (nextCursor) params.set("cursor", nextCursor);
        const res = await api<{ posts: Post[]; nextCursor: string | null }>(
          `/api/feed?${params.toString()}`,
        );
        setPosts((prev) => (append ? [...prev, ...res.posts] : res.posts));
        setCursor(res.nextCursor);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the feed.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [tab],
  );

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) void load(null, false);
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [load]);

  const handlers = postHandlers(nav, undefined, (id) =>
    setPosts((prev) => prev.filter((p) => p.id !== id)),
  );

  return (
    <div>
      <div className="sticky top-0 z-20 border-b border-border-subtle bg-bg-app/90 backdrop-blur">
        <Tabs
          tabs={[
            { id: "foryou", label: "For you" },
            { id: "following", label: "Following" },
          ]}
          active={tab}
          onChange={(id) => setTab(id as "foryou" | "following")}
        />
      </div>

      <div className="border-b border-border-subtle">
        <Composer
          me={me}
          target={{ kind: "new" }}
          onPosted={(post) => {
            if (tab === "foryou") setPosts((prev) => [post, ...prev]);
          }}
          toast={nav.toast}
        />
      </div>

      {loading ? (
        <div>
          <PostSkeleton />
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(null, false)} />
      ) : posts.length === 0 ? (
        <EmptyState
          title={tab === "following" ? "Nothing here yet" : "No posts yet"}
          body={
            tab === "following"
              ? "Posts from people you follow will show up here. Follow a few people to get started."
              : "Be the first to start a thread."
          }
        />
      ) : (
        <div className="divide-y divide-border-subtle">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} handlers={handlers} showThreadLine={post.replyCount > 0} />
          ))}
        </div>
      )}

      {cursor ? (
        <div className="flex justify-center py-5">
          <Button variant="secondary" onClick={() => void load(cursor, true)} loading={loadingMore}>
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- Post detail ---------------- */
export function PostDetailView({ id, me, nav }: { id: string; me: MeUser; nav: Nav }) {
  const [showTree, setShowTree] = useState(false);
  const { data, error, loading, reload } = useLoad(
    async () => {
      const [detail, tree] = await Promise.all([
        api<{ post: Post; ancestors: Post[] }>(`/api/posts/${id}`),
        api<{ root: Post; nodes: Post[] }>(`/api/posts/${id}/tree`),
      ]);
      return { detail, tree };
    },
    [id],
  );

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) {
        void api(`/api/posts/${id}/view`, { method: "POST" }).catch(() => {});
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [id, data]);

  if (loading) {
    return (
      <div>
        <PostSkeleton />
        <PostSkeleton />
      </div>
    );
  }
  if (error || !data) {
    return <ErrorState message={error ?? "Post not found."} onRetry={() => void reload()} />;
  }

  const { post, ancestors } = data.detail;
  const handlers = postHandlers(nav, () => void reload(), () => void reload());

  return (
    <div>
      <div className="divide-y divide-border-subtle">
        {ancestors.map((a) => (
          <PostCard key={a.id} post={a} handlers={handlers} />
        ))}
      </div>

      <div className="border-y border-border-subtle bg-bg-hover/40">
        <PostCard post={post} handlers={handlers} showThreadLine={false} />
        <div className="flex items-center gap-2 px-5 pb-3 text-[13px] text-text-muted">
          <EyeIcon size={15} /> {formatCount(post.viewCount)} views
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setShowTree((v) => !v)}
            aria-pressed={showTree}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition-colors hover:bg-bg-hover ${
              showTree ? "bg-bg-active text-text-primary" : "text-text-secondary"
            }`}
          >
            <TreeIcon size={16} /> Conversation tree
          </button>
        </div>
      </div>

      <div className="border-b border-border-subtle">
        <Composer
          me={me}
          target={{ kind: "reply", post }}
          onPosted={() => void reload()}
          toast={nav.toast}
        />
      </div>

      {showTree ? (
        <div className="px-2 py-2">
          <p className="px-3 pt-2 pb-1 text-[13px] font-semibold tracking-wide text-text-muted uppercase">
            Full conversation tree
          </p>
          {data.tree.nodes.map((node) => (
            <div
              key={node.id}
              style={{ marginLeft: Math.min(6, Math.max(0, node.depth - post.depth)) * 22 }}
              className="relative"
            >
              <span
                className="absolute top-0 bottom-0 -left-3 w-px bg-border-subtle"
                aria-hidden
              />
              <PostCard post={node} handlers={handlers} compact />
            </div>
          ))}
          {data.tree.nodes.length <= 1 ? (
            <p className="px-5 py-4 text-sm text-text-muted">No replies yet — this conversation is just getting started.</p>
          ) : null}
        </div>
      ) : (
        <div className="divide-y divide-border-subtle">
          {data.tree.nodes
            .filter((n) => n.parentId === post.id)
            .map((reply) => (
              <PostCard key={reply.id} post={reply} handlers={handlers} />
            ))}
          {data.tree.nodes.filter((n) => n.parentId === post.id).length === 0 ? (
            <EmptyState title="No replies yet" body="Start the conversation below." />
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ---------------- Profile ---------------- */
export function ProfileView({ username, me, nav }: { username: string; me: MeUser; nav: Nav }) {
  const [tab, setTab] = useState<"posts" | "replies" | "reposts">("posts");
  const [listKind, setListKind] = useState<"followers" | "following" | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const { data, error, loading, reload } = useLoad(
    async () => {
      const [profile, posts] = await Promise.all([
        api<{ user: User }>(`/api/users/${username}`),
        api<{ user: User; posts: Post[]; nextCursor: string | null }>(
          `/api/users/${username}/posts?tab=${tab}&limit=20`,
        ),
      ]);
      return { profile: profile.user, posts: posts.posts };
    },
    [username, tab],
  );

  const toggleFollow = async (handle: string) => {
    try {
      await api(`/api/users/${handle}/follow`, { method: "POST" });
      await reload();
      await nav.refreshMe();
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not update follow.", "error");
      throw e;
    }
  };

  if (loading) {
    return (
      <div>
        <PostSkeleton />
        <PostSkeleton />
      </div>
    );
  }
  if (error || !data) {
    return <ErrorState message={error ?? "Profile not found."} onRetry={() => void reload()} />;
  }

  const user = data.profile;
  const isMe = user.username === me.username;
  const handlers = postHandlers(nav, () => void reload(), () => void reload());

  return (
    <div>
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-[24px] leading-tight font-bold text-text-primary">
              {user.displayName}
            </h1>
            <p className="text-[15px] text-text-secondary">@{user.username}</p>
          </div>
          <Avatar name={user.displayName} color={user.avatarColor} size={72} />
        </div>

        {user.bio ? <p className="mt-3 text-[15px] leading-snug text-text-primary">{user.bio}</p> : null}
        {user.link ? (
          <a
            href={user.link.startsWith("http") ? user.link : `https://${user.link}`}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block truncate text-[15px] font-medium text-text-secondary underline-offset-2 hover:underline"
          >
            {user.link}
          </a>
        ) : null}

        <div className="mt-3 flex items-center gap-4 text-sm text-text-secondary">
          <button type="button" className="hover:underline" onClick={() => setListKind("followers")}>
            <span className="font-bold text-text-primary">{formatCount(user.followerCount)}</span> followers
          </button>
          <button type="button" className="hover:underline" onClick={() => setListKind("following")}>
            <span className="font-bold text-text-primary">{formatCount(user.followingCount)}</span> following
          </button>
          <span>
            <span className="font-bold text-text-primary">{formatCount(user.postCount)}</span> posts
          </span>
          {user.isPrivate ? (
            <span className="rounded-full bg-bg-hover px-2 py-0.5 text-[12px] font-semibold">Private</span>
          ) : null}
        </div>

        <div className="mt-4">
          {isMe ? (
            <Button variant="secondary" className="w-full" onClick={() => setEditOpen(true)}>
              Edit profile
            </Button>
          ) : (
            <FollowButton username={user.username} following={Boolean(user.following)} onToggle={toggleFollow} />
          )}
        </div>
      </div>

      <Tabs
        tabs={[
          { id: "posts", label: "Posts" },
          { id: "replies", label: "Replies" },
          { id: "reposts", label: "Reposts" },
        ]}
        active={tab}
        onChange={(id) => setTab(id as "posts" | "replies" | "reposts")}
      />

      {!user.canViewPosts && !isMe ? (
        <EmptyState
          title="This account is private"
          body="Follow this account to see their posts and replies."
        />
      ) : data.posts.length === 0 ? (
        <EmptyState
          title={tab === "reposts" ? "No reposts yet" : tab === "replies" ? "No replies yet" : "No posts yet"}
          body={isMe ? "Share your first thread from the home feed." : "When they post, it will show up here."}
        />
      ) : (
        <div className="divide-y divide-border-subtle">
          {data.posts.map((post) => (
            <PostCard key={post.id} post={post} handlers={handlers} showThreadLine={post.replyCount > 0} />
          ))}
        </div>
      )}

      <FollowListModal
        username={user.username}
        kind={listKind}
        onClose={() => setListKind(null)}
        nav={nav}
        onToggle={toggleFollow}
      />
      {isMe ? (
        <EditProfileModal open={editOpen} me={me} onClose={() => setEditOpen(false)} nav={nav} onSaved={() => void reload()} />
      ) : null}
    </div>
  );
}

function FollowListModal({
  username,
  kind,
  onClose,
  nav,
  onToggle,
}: {
  username: string;
  kind: "followers" | "following" | null;
  onClose: () => void;
  nav: Nav;
  onToggle: (u: string) => Promise<void>;
}) {
  const { data, loading, error } = useLoad(
    async () => {
      if (!kind) return { users: [] as (User & { following: boolean })[] };
      const res = await api<{ users: (User & { following: boolean })[] }>(
        `/api/users/${username}/${kind}?limit=50`,
      );
      return res;
    },
    [username, kind],
  );

  return (
    <Modal open={kind !== null} onClose={onClose} title={kind === "followers" ? "Followers" : "Following"}>
      {loading ? (
        <div className="flex flex-col gap-3 py-2">
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : error ? (
        <ErrorState message={error} />
      ) : !data || data.users.length === 0 ? (
        <EmptyState title="Nobody here yet" body="This list is empty." />
      ) : (
        <div className="flex flex-col divide-y divide-border-subtle">
          {data.users.map((u) => (
            <UserRow key={u.id} user={u} nav={nav} onToggle={onToggle} />
          ))}
        </div>
      )}
    </Modal>
  );
}

export function UserRow({
  user,
  nav,
  onToggle,
  meUsername,
}: {
  user: User & { following?: boolean };
  nav: Nav;
  onToggle: (u: string) => Promise<void>;
  meUsername?: string;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Avatar
        name={user.displayName}
        color={user.avatarColor}
        size={44}
        onClick={() => nav.openProfile(user.username)}
      />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          className="block max-w-full truncate text-[15px] font-bold text-text-primary hover:underline"
          onClick={() => nav.openProfile(user.username)}
        >
          {user.displayName}
        </button>
        <p className="truncate text-sm text-text-muted">@{user.username}</p>
        {user.bio ? <p className="truncate text-sm text-text-secondary">{user.bio}</p> : null}
      </div>
      {meUsername !== user.username ? (
        <FollowButton username={user.username} following={Boolean(user.following)} onToggle={onToggle} small />
      ) : null}
    </div>
  );
}

function EditProfileModal({
  open,
  me,
  onClose,
  nav,
  onSaved,
}: {
  open: boolean;
  me: MeUser;
  onClose: () => void;
  nav: Nav;
  onSaved: () => void;
}) {
  const [displayName, setDisplayName] = useState(me.displayName);
  const [bio, setBio] = useState(me.bio);
  const [link, setLink] = useState(me.link);
  const [avatarColor, setAvatarColor] = useState(me.avatarColor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (cancelled) return;
      setDisplayName(me.displayName);
      setBio(me.bio);
      setLink(me.link);
      setAvatarColor(me.avatarColor);
      setError(null);
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, me]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: displayName.trim(),
          bio: bio.trim(),
          link: link.trim(),
          avatarColor,
        }),
      });
      nav.toast("Profile updated");
      await nav.refreshMe();
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={displayName || me.displayName} color={avatarColor} size={56} />
          <Field label="Avatar color" htmlFor="edit-color">
            <input
              id="edit-color"
              type="color"
              value={avatarColor}
              onChange={(e) => setAvatarColor(e.target.value)}
              className="h-10 w-16 cursor-pointer rounded-lg border border-border-subtle bg-transparent"
            />
          </Field>
        </div>
        <Field label="Display name" htmlFor="edit-name">
          <TextInput id="edit-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
        </Field>
        <Field label="Bio" htmlFor="edit-bio" hint={`${bio.length}/160`}>
          <TextArea id="edit-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={160} />
        </Field>
        <Field label="Link" htmlFor="edit-link">
          <TextInput id="edit-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="yoursite.example" maxLength={120} />
        </Field>
        {error ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={busy} disabled={!displayName.trim()}>
            Save
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------- Search ---------------- */
export function SearchView({ me, nav }: { me: MeUser; nav: Nav }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<"posts" | "people" | "topics">("posts");
  const [submitted, setSubmitted] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const { data, error, loading } = useLoad(
    async () => {
      if (submitted.trim().length < 2) return null;
      if (type === "people") {
        return api<{ users: (User & { following: boolean })[] }>(
          `/api/search?q=${encodeURIComponent(submitted)}&type=people&limit=20`,
        );
      }
      if (type === "topics") {
        return api<{ topics: Topic[] }>(
          `/api/search?q=${encodeURIComponent(submitted)}&type=topics&limit=20`,
        );
      }
      return api<{ posts: Post[] }>(
        `/api/search?q=${encodeURIComponent(submitted)}&type=posts&limit=20`,
      );
    },
    [submitted, type],
  );

  const toggleFollow = async (handle: string) => {
    try {
      await api(`/api/users/${handle}/follow`, { method: "POST" });
      await nav.refreshMe();
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not update follow.", "error");
      throw e;
    }
  };

  const handlers = postHandlers(nav);

  return (
    <div>
      <div className="sticky top-0 z-20 border-b border-border-subtle bg-bg-app/90 px-5 py-3 backdrop-blur">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(q.trim());
          }}
          className="relative"
        >
          <SearchIcon size={18} />
          <label htmlFor="search-input" className="sr-only">
            Search Weave
          </label>
          <input
            ref={inputRef}
            id="search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people, posts, topics…  ( / )"
            className="w-full rounded-full border border-border-subtle bg-bg-input py-2.5 pr-4 pl-10 text-[15px] text-text-primary outline-none placeholder:text-text-muted focus:border-text-muted"
          />
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-muted">
            <SearchIcon size={18} />
          </span>
        </form>
        <div className="mt-3 flex gap-2" role="tablist" aria-label="Search type">
          {(["posts", "people", "topics"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={type === t}
              onClick={() => setType(t)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                type === t ? "bg-accent text-accent-text" : "bg-bg-hover text-text-secondary hover:bg-bg-active"
              }`}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {submitted.trim().length < 2 ? (
        <EmptyState
          title="Search Weave"
          body="Try a name, a handle like @nova, or a topic like #buildinpublic. Press / anywhere to jump here."
        />
      ) : loading ? (
        <div>
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : error ? (
        <ErrorState message={error} />
      ) : type === "people" && data && "users" in data ? (
        data.users.length === 0 ? (
          <EmptyState title={`No people match “${submitted}”`} body="Try a different spelling or handle." />
        ) : (
          <div className="divide-y divide-border-subtle px-5">
            {data.users.map((u) => (
              <UserRow key={u.id} user={u} nav={nav} onToggle={toggleFollow} meUsername={me.username} />
            ))}
          </div>
        )
      ) : type === "topics" && data && "topics" in data ? (
        data.topics.length === 0 ? (
          <EmptyState title={`No topics match “${submitted}”`} body="Topics appear when people post with a #hashtag." />
        ) : (
          <div className="divide-y divide-border-subtle">
            {data.topics.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => nav.openTopic(t.slug)}
                className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-bg-hover"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-bg-hover text-lg font-bold text-text-primary">
                  #
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-text-primary">{t.name}</span>
                  <span className="block text-sm text-text-muted">
                    {formatCount(t.postCount)} posts
                  </span>
                </span>
                <ChevronDownIcon size={18} />
              </button>
            ))}
          </div>
        )
      ) : data && "posts" in data ? (
        data.posts.length === 0 ? (
          <EmptyState title={`No posts match “${submitted}”`} body="Try different keywords." />
        ) : (
          <div className="divide-y divide-border-subtle">
            {data.posts.map((p) => (
              <PostCard key={p.id} post={p} handlers={handlers} />
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}

/* ---------------- Activity ---------------- */
const NOTIF_VERB: Record<string, string> = {
  like: "liked your post",
  reply: "replied to your post",
  follow: "started following you",
  mention: "mentioned you",
  repost: "reposted your post",
  quote: "quoted your post",
};

export function ActivityView({ nav }: { nav: Nav }) {
  const { data, error, loading, reload } = useLoad(
    async () =>
      api<{ notifications: AppNotification[]; unreadCount: number }>(
        "/api/notifications?limit=30",
      ),
    [],
  );

  const markAll = async () => {
    try {
      await api("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ all: true }),
      });
      await reload();
      nav.toast("All caught up");
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not mark read.", "error");
    }
  };

  const markOne = async (id: string) => {
    try {
      await api("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      await reload();
    } catch {
      /* best effort */
    }
  };

  if (loading) {
    return (
      <div>
        <PostSkeleton />
        <PostSkeleton />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  const items = data?.notifications ?? [];
  const unread = data?.unreadCount ?? 0;

  return (
    <div>
      <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3">
        <h1 className="text-[20px] font-bold text-text-primary">Activity</h1>
        {unread > 0 ? (
          <Button variant="secondary" size="sm" onClick={() => void markAll()}>
            <CheckIcon size={15} /> Mark all read ({unread})
          </Button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No activity yet" body="Likes, replies, follows and mentions will land here." />
      ) : (
        <div className="divide-y divide-border-subtle">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex gap-3 px-5 py-4 ${n.read ? "" : "bg-bg-hover/60"}`}
            >
              {n.actor ? (
                <Avatar
                  name={n.actor.displayName}
                  color={n.actor.avatarColor}
                  size={40}
                  onClick={() => nav.openProfile(n.actor!.username)}
                />
              ) : (
                <span className="h-10 w-10 rounded-full bg-bg-active" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] text-text-primary">
                  <span className="font-bold">{n.actor?.displayName ?? "Someone"}</span>{" "}
                  <span className="text-text-secondary">{NOTIF_VERB[n.type] ?? "interacted with you"}</span>
                  {!n.read ? <span className="ml-2 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-label="Unread" /> : null}
                </p>
                {n.post ? (
                  <button
                    type="button"
                    className="mt-0.5 line-clamp-2 block text-left text-sm text-text-muted hover:text-text-secondary"
                    onClick={() => {
                      void markOne(n.id);
                      nav.openPost(n.post!.id);
                    }}
                  >
                    {n.post.content}
                  </button>
                ) : null}
                <p className="mt-1 text-[13px] text-text-muted">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.read ? (
                <Button variant="ghost" size="sm" onClick={() => void markOne(n.id)}>
                  Mark read
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Topic ---------------- */
export function TopicView({ slug, nav }: { slug: string; nav: Nav }) {
  const { data, error, loading, reload } = useLoad(
    async () =>
      api<{ topic: Topic; arc: Post[]; recent: Post[] }>(`/api/topics/${slug}`),
    [slug],
  );
  const handlers = postHandlers(nav, () => void reload(), () => void reload());

  if (loading) {
    return (
      <div>
        <PostSkeleton />
        <PostSkeleton />
      </div>
    );
  }
  if (error || !data) return <ErrorState message={error ?? "Topic not found."} onRetry={() => void reload()} />;

  return (
    <div>
      <div className="border-b border-border-subtle px-5 py-5">
        <p className="text-[13px] font-semibold tracking-wide text-text-muted uppercase">Topic</p>
        <h1 className="mt-1 text-[24px] font-bold text-text-primary">#{data.topic.slug}</h1>
        {data.topic.description ? (
          <p className="mt-1 text-[15px] text-text-secondary">{data.topic.description}</p>
        ) : null}
        <p className="mt-1 text-sm text-text-muted">{formatCount(data.topic.postCount)} posts</p>
      </div>

      {data.arc.length > 0 ? (
        <div className="border-b border-border-subtle">
          <p className="px-5 pt-4 pb-1 text-[13px] font-semibold tracking-wide text-text-muted uppercase">
            Story arc — read in order
          </p>
          <div className="divide-y divide-border-subtle">
            {data.arc.map((post, i) => (
              <div key={post.id} className="relative">
                <span className="absolute top-4 left-5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[12px] font-bold text-accent-text">
                  {i + 1}
                </span>
                <div className="pl-8">
                  <PostCard post={post} handlers={handlers} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <p className="px-5 pt-4 pb-1 text-[13px] font-semibold tracking-wide text-text-muted uppercase">
        Latest in #{data.topic.slug}
      </p>
      {data.recent.length === 0 ? (
        <EmptyState title="No posts yet" body="Posts tagged with this topic will appear here." />
      ) : (
        <div className="divide-y divide-border-subtle">
          {data.recent.map((post) => (
            <PostCard key={post.id} post={post} handlers={handlers} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Drafts ★ ---------------- */
export function DraftsView({ nav }: { nav: Nav }) {
  const { data, error, loading, reload } = useLoad(
    async () => api<{ drafts: Draft[] }>("/api/drafts"),
    [],
  );

  const publish = async (id: string) => {
    try {
      const res = await api<{ post: Post }>(`/api/drafts/${id}/publish`, { method: "POST" });
      nav.toast("Draft published");
      await reload();
      nav.openPost(res.post.id);
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not publish draft.", "error");
    }
  };

  const discard = async (id: string) => {
    try {
      await api(`/api/drafts/${id}`, { method: "DELETE" });
      nav.toast("Draft discarded");
      await reload();
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not discard draft.", "error");
    }
  };

  if (loading) return <PostSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  const drafts = data?.drafts ?? [];
  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border-subtle px-5 py-4">
        <LayersIcon size={22} />
        <h1 className="text-[20px] font-bold text-text-primary">Draft threads</h1>
      </div>
      <p className="border-b border-border-subtle px-5 py-3 text-sm text-text-secondary">
        Half-finished thoughts live here. Use “Save draft” in any composer, then
        publish when they are ready.
      </p>
      {drafts.length === 0 ? (
        <EmptyState title="No drafts" body="Start writing in the composer and choose “Save draft”." />
      ) : (
        <div className="divide-y divide-border-subtle">
          {drafts.map((d) => (
            <div key={d.id} className="px-5 py-4">
              <p className="text-[15px] leading-snug whitespace-pre-wrap text-text-primary">{d.content}</p>
              <div className="mt-1 flex flex-wrap gap-2 text-[13px] text-text-muted">
                {d.spoiler ? <span className="rounded-full bg-bg-hover px-2 py-0.5 font-semibold">Spoiler</span> : null}
                {d.altText ? <span className="rounded-full bg-bg-hover px-2 py-0.5 font-semibold">Alt text set</span> : null}
                {d.parentId ? <span className="rounded-full bg-bg-hover px-2 py-0.5 font-semibold">Reply draft</span> : null}
                {d.quoteOfId ? <span className="rounded-full bg-bg-hover px-2 py-0.5 font-semibold">Quote draft</span> : null}
                <span>{new Date(d.createdAt).toLocaleString()}</span>
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => void publish(d.id)}>
                  Publish
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void discard(d.id)}>
                  Discard
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Saved (bookmarks) ---------------- */
export function SavedView({ nav }: { nav: Nav }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextCursor: string | null, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "20" });
        if (nextCursor) params.set("cursor", nextCursor);
        const res = await api<{ posts: Post[]; nextCursor: string | null }>(
          `/api/me/bookmarks?${params.toString()}`,
        );
        setPosts((prev) => (append ? [...prev, ...res.posts] : res.posts));
        setCursor(res.nextCursor);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load your saved posts.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) void load(null, false);
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [load]);

  const handlers = postHandlers(nav, undefined, (id) =>
    setPosts((prev) => prev.filter((p) => p.id !== id)),
  );

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border-subtle px-5 py-4">
        <BookmarkIcon size={22} />
        <h1 className="text-[20px] font-bold text-text-primary">Saved</h1>
      </div>
      <p className="border-b border-border-subtle px-5 py-3 text-sm text-text-secondary">
        Posts you bookmarked, newest first. Only you can see this list — saves
        are private and never shown as public counts.
      </p>
      {loading ? (
        <div>
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(null, false)} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          body="Tap the bookmark icon on any post to keep it here for later."
        />
      ) : (
        <div className="divide-y divide-border-subtle">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} handlers={handlers} showThreadLine={post.replyCount > 0} />
          ))}
        </div>
      )}
      {cursor ? (
        <div className="flex justify-center py-5">
          <Button variant="secondary" onClick={() => void load(cursor, true)} loading={loadingMore}>
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- Insights ★ ---------------- */
export function InsightsView({ nav }: { nav: Nav }) {
  const [days, setDays] = useState(7);
  const { data, error, loading, reload } = useLoad(
    async () =>
      api<{
        days: number;
        totals: { posts: number; likes: number; replies: number };
        mostReplied: Post[];
        mostLiked: Post[];
      }>(`/api/insights?days=${days}`),
    [days],
  );
  const handlers = postHandlers(nav);

  if (loading) return <PostSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;
  if (!data) return null;

  const maxReplies = Math.max(1, ...data.mostReplied.map((p) => p.replyCount));
  const maxLikes = Math.max(1, ...data.mostLiked.map((p) => p.likeCount));

  const bar = (value: number, max: number) => (
    <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-bg-hover">
      <span
        className="block h-full rounded-full bg-accent transition-all"
        style={{ width: `${Math.max(4, Math.round((value / max) * 100))}%` }}
      />
    </span>
  );

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border-subtle px-5 py-4">
        <SparklesIcon size={22} />
        <h1 className="text-[20px] font-bold text-text-primary">Conversation insights</h1>
        <span className="flex-1" />
        <div className="flex gap-1.5" role="tablist" aria-label="Time window">
          {[7, 30].map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={days === d}
              onClick={() => setDays(d)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                days === d ? "bg-accent text-accent-text" : "bg-bg-hover text-text-secondary hover:bg-bg-active"
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 border-b border-border-subtle px-5 py-4">
        {[
          { label: "Posts", value: data.totals.posts },
          { label: "Likes", value: data.totals.likes },
          { label: "Replies", value: data.totals.replies },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-border-subtle px-4 py-3 text-center">
            <p className="text-[22px] font-bold text-text-primary">{formatCount(s.value)}</p>
            <p className="text-[13px] text-text-muted">{s.label} · last {days} days</p>
          </div>
        ))}
      </div>

      <p className="px-5 pt-4 pb-1 text-[13px] font-semibold tracking-wide text-text-muted uppercase">
        Most replied
      </p>
      {data.mostReplied.length === 0 ? (
        <EmptyState title="No data yet" body="Posts from the last few days will chart here." />
      ) : (
        <div className="divide-y divide-border-subtle">
          {data.mostReplied.map((p) => (
            <div key={p.id}>
              <PostCard post={p} handlers={handlers} compact />
              <div className="px-5 pb-3">{bar(p.replyCount, maxReplies)}</div>
            </div>
          ))}
        </div>
      )}

      <p className="border-t border-border-subtle px-5 pt-4 pb-1 text-[13px] font-semibold tracking-wide text-text-muted uppercase">
        Most liked
      </p>
      {data.mostLiked.length === 0 ? (
        <EmptyState title="No data yet" body="Liked posts will chart here." />
      ) : (
        <div className="divide-y divide-border-subtle">
          {data.mostLiked.map((p) => (
            <div key={p.id}>
              <PostCard post={p} handlers={handlers} compact />
              <div className="px-5 pb-3">{bar(p.likeCount, maxLikes)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Settings ---------------- */
export function SettingsView({ me, nav }: { me: MeUser; nav: Nav }) {
  const [displayName, setDisplayName] = useState(me.displayName);
  const [bio, setBio] = useState(me.bio);
  const [link, setLink] = useState(me.link);
  const [avatarColor, setAvatarColor] = useState(me.avatarColor);
  const [isPrivate, setIsPrivate] = useState(me.isPrivate);
  const [hideCounts, setHideCounts] = useState(me.hideCounts);
  const [notify, setNotify] = useState(me.notifications);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (cancelled) return;
      setDisplayName(me.displayName);
      setBio(me.bio);
      setLink(me.link);
      setAvatarColor(me.avatarColor);
      setIsPrivate(me.isPrivate);
      setHideCounts(me.hideCounts);
      setNotify(me.notifications);
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [me]);

  const saveProfile = async () => {
    setBusy(true);
    try {
      await api("/api/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: displayName.trim(),
          bio: bio.trim(),
          link: link.trim(),
          avatarColor,
        }),
      });
      nav.toast("Profile saved");
      await nav.refreshMe();
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not save profile.", "error");
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      await api("/api/me/settings", {
        method: "PATCH",
        body: JSON.stringify({
          isPrivate,
          hideCounts,
          notifyLikes: notify.likes,
          notifyReplies: notify.replies,
          notifyFollows: notify.follows,
          notifyMentions: notify.mentions,
          notifyReposts: notify.reposts,
        }),
      });
      nav.toast("Settings saved");
      await nav.refreshMe();
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not save settings.", "error");
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      nav.toast("Enter your current password and a new password of 8+ characters.", "error");
      return;
    }
    setBusy(true);
    try {
      await api("/api/me/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      nav.toast("Password changed");
      setCurrentPassword("");
      setNewPassword("");
    } catch (e) {
      nav.toast(e instanceof Error ? e.message : "Could not change password.", "error");
    } finally {
      setBusy(false);
    }
  };

  const row = (label: string, desc: string, control: React.ReactNode) => (
    <div className="flex items-center gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-text-primary">{label}</p>
        <p className="text-sm text-text-muted">{desc}</p>
      </div>
      {control}
    </div>
  );

  return (
    <div className="px-5 py-5">
      <h1 className="text-[24px] font-bold text-text-primary">Settings</h1>
      <p className="mt-1 text-sm text-text-muted">Signed in as {me.email}</p>

      <section className="mt-6" aria-label="Profile">
        <h2 className="text-[17px] font-bold text-text-primary">Profile</h2>
        <div className="mt-3 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={displayName || me.displayName} color={avatarColor} size={56} />
            <Field label="Avatar color" htmlFor="settings-color">
              <input
                id="settings-color"
                type="color"
                value={avatarColor}
                onChange={(e) => setAvatarColor(e.target.value)}
                className="h-10 w-16 cursor-pointer rounded-lg border border-border-subtle bg-transparent"
              />
            </Field>
          </div>
          <Field label="Display name" htmlFor="settings-name">
            <TextInput id="settings-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
          </Field>
          <Field label="Bio" htmlFor="settings-bio" hint={`${bio.length}/160`}>
            <TextArea id="settings-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={160} />
          </Field>
          <Field label="Link" htmlFor="settings-link">
            <TextInput id="settings-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="yoursite.example" maxLength={120} />
          </Field>
          <div>
            <Button onClick={() => void saveProfile()} loading={busy} disabled={!displayName.trim()}>
              Save profile
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-8 border-t border-border-subtle pt-5" aria-label="Notifications">
        <h2 className="text-[17px] font-bold text-text-primary">Notifications</h2>
        <div className="divide-y divide-border-subtle">
          {row("Likes", "When someone likes your post", <Switch label="Notify on likes" checked={notify.likes} onChange={(v) => setNotify({ ...notify, likes: v })} />)}
          {row("Replies", "When someone replies to you", <Switch label="Notify on replies" checked={notify.replies} onChange={(v) => setNotify({ ...notify, replies: v })} />)}
          {row("Follows", "When someone follows you", <Switch label="Notify on follows" checked={notify.follows} onChange={(v) => setNotify({ ...notify, follows: v })} />)}
          {row("Mentions", "When someone mentions @you", <Switch label="Notify on mentions" checked={notify.mentions} onChange={(v) => setNotify({ ...notify, mentions: v })} />)}
          {row("Reposts", "When someone reposts you", <Switch label="Notify on reposts" checked={notify.reposts} onChange={(v) => setNotify({ ...notify, reposts: v })} />)}
        </div>
      </section>

      <section className="mt-8 border-t border-border-subtle pt-5" aria-label="Privacy">
        <h2 className="text-[17px] font-bold text-text-primary">Privacy</h2>
        <div className="divide-y divide-border-subtle">
          {row("Private account", "Only followers can see your posts (simulated privacy).", <Switch label="Private account" checked={isPrivate} onChange={setIsPrivate} />)}
          {row("Hide counts", "Hide follower and like counts on your profile (simulated).", <Switch label="Hide counts" checked={hideCounts} onChange={setHideCounts} />)}
        </div>
        <div className="mt-3">
          <Button onClick={() => void saveSettings()} loading={busy}>
            Save notification &amp; privacy settings
          </Button>
        </div>
      </section>

      <section className="mt-8 border-t border-border-subtle pt-5" aria-label="Security">
        <h2 className="text-[17px] font-bold text-text-primary">Security</h2>
        <div className="mt-3 flex flex-col gap-4">
          <Field label="Current password" htmlFor="settings-current">
            <TextInput id="settings-current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          <Field label="New password" htmlFor="settings-new" hint="At least 8 characters.">
            <TextInput id="settings-new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <div>
            <Button variant="secondary" onClick={() => void changePassword()} loading={busy}>
              Change password
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
