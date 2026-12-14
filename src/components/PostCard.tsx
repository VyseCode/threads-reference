"use client";

import { useState, type ReactNode } from "react";
import { api, formatCount, formatRelativeTime } from "@/components/api";
import type { Post } from "@/components/types";
import { Avatar, Button, IconButton, Menu, MenuItem } from "@/components/ui";
import {
  CheckIcon,
  EyeOffIcon,
  HeartIcon,
  MoreIcon,
  PollIcon,
  QuoteIcon,
  ReplyIcon,
  RepostIcon,
  ShareIcon,
  ShieldIcon,
  TrashIcon,
} from "@/components/icons";

type Handlers = {
  onOpenPost: (id: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenTopic: (slug: string) => void;
  onReply: (post: Post) => void;
  onQuote: (post: Post) => void;
  onChanged: (post: Post) => void;
  onDeleted: (id: string) => void;
  toast: (message: string, kind?: "success" | "error") => void;
};

function formatPollEndsIn(endsAt: string): string {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "Ended";
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)}m left`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h left`;
  const days = Math.floor(hours / 24);
  return `${days}d left`;
}

function PollCard({
  post,
  readOnly,
  onVoted,
  toast,
}: {
  post: Post;
  readOnly?: boolean;
  onVoted?: (post: Post) => void;
  toast: (message: string, kind?: "success" | "error") => void;
}) {
  const poll = post.poll;
  const [busy, setBusy] = useState(false);
  if (!poll) return null;

  const vote = async (optionIndex: number) => {
    if (busy || poll.expired || readOnly) return;
    setBusy(true);
    try {
      const res = await api<{ post: Post }>(`/api/posts/${post.id}/poll`, {
        method: "POST",
        body: JSON.stringify({ optionIndex }),
      });
      onVoted?.(res.post);
      toast("Vote recorded");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not record your vote.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3" role="group" aria-label="Poll">
      <div className="flex flex-col gap-2">
        {poll.options.map((option, i) => {
          const pct = poll.percentages?.[i] ?? 0;
          const isMine = poll.myVote === i;
          if (poll.showResults) {
            return (
              <button
                key={i}
                type="button"
                disabled={poll.expired || readOnly || busy}
                onClick={() => void vote(i)}
                aria-pressed={isMine}
                className={`relative overflow-hidden rounded-full border px-4 py-2.5 text-left text-[15px] transition-colors ${
                  isMine
                    ? "border-text-primary font-semibold text-text-primary"
                    : "border-border-subtle text-text-secondary hover:border-text-muted"
                } ${poll.expired || readOnly ? "cursor-default" : "cursor-pointer"}`}
              >
                <span
                  className={`absolute inset-y-0 left-0 ${isMine ? "bg-bg-active" : "bg-bg-hover"}`}
                  style={{ width: `${pct}%` }}
                  aria-hidden
                />
                <span className="relative flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{option}</span>
                  {isMine ? <CheckIcon size={16} /> : null}
                  <span className="tabular-nums">{pct}%</span>
                </span>
              </button>
            );
          }
          return (
            <button
              key={i}
              type="button"
              disabled={busy}
              onClick={() => void vote(i)}
              className="rounded-full border border-border-subtle px-4 py-2.5 text-left text-[15px] font-medium text-text-primary transition-colors hover:border-text-muted hover:bg-bg-hover disabled:opacity-60"
            >
              {option}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[13px] text-text-muted">
        <PollIcon size={14} />
        {poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"} ·{" "}
        {poll.expired ? "Poll ended" : formatPollEndsIn(poll.endsAt)}
        {!poll.showResults && !poll.expired ? " · Vote to see results" : ""}
      </p>
    </div>
  );
}

function renderContent(
  content: string,
  onOpenProfile: (u: string) => void,
  onOpenTopic: (s: string) => void,
): ReactNode {
  const parts = content.split(/(@[a-z0-9_.]{2,30}|#[a-z0-9_]{2,40})/gi);
  return parts.map((part, i) => {
    if (part.startsWith("@")) {
      const handle = part.slice(1).toLowerCase();
      return (
        <button
          key={i}
          type="button"
          className="font-medium text-text-primary underline decoration-border-subtle underline-offset-2 hover:decoration-text-primary"
          onClick={(e) => {
            e.stopPropagation();
            onOpenProfile(handle);
          }}
        >
          {part}
        </button>
      );
    }
    if (part.startsWith("#")) {
      const slug = part.slice(1).toLowerCase();
      return (
        <button
          key={i}
          type="button"
          className="font-medium text-text-primary underline decoration-border-subtle underline-offset-2 hover:decoration-text-primary"
          onClick={(e) => {
            e.stopPropagation();
            onOpenTopic(slug);
          }}
        >
          {part}
        </button>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function PostCard({
  post,
  handlers,
  showThreadLine = true,
  compact = false,
}: {
  post: Post;
  handlers: Handlers;
  showThreadLine?: boolean;
  compact?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [reposted, setReposted] = useState(post.repostedByMe);
  const [repostCount, setRepostCount] = useState(post.repostCount);
  const [pollPost, setPollPost] = useState(post);
  const [likePop, setLikePop] = useState(false);

  if (post.deleted) {
    return (
      <div className="px-5 py-4 text-sm text-text-muted italic">
        This post was deleted.
      </div>
    );
  }

  const author = post.author;
  const isSpoilerHidden = post.spoiler && !revealed;

  const doLike = async () => {
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!liked);
    setLikeCount(likeCount + (liked ? -1 : 1));
    if (!liked) {
      setLikePop(true);
      window.setTimeout(() => setLikePop(false), 260);
    }
    try {
      const res = await api<{ liked: boolean; likeCount: number }>(
        `/api/posts/${post.id}/like`,
        { method: "POST" },
      );
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      handlers.toast("Could not update like. Try again.", "error");
    }
  };

  const doRepost = async () => {
    const prev = reposted;
    const prevCount = repostCount;
    setReposted(!reposted);
    setRepostCount(repostCount + (reposted ? -1 : 1));
    try {
      const res = await api<{ reposted: boolean; repostCount: number }>(
        `/api/posts/${post.id}/repost`,
        { method: "POST" },
      );
      setReposted(res.reposted);
      setRepostCount(res.repostCount);
      handlers.toast(res.reposted ? "Reposted to your profile" : "Repost removed");
    } catch {
      setReposted(prev);
      setRepostCount(prevCount);
      handlers.toast("Could not repost. Try again.", "error");
    }
  };

  const doDelete = async () => {
    setMenuOpen(false);
    try {
      await api(`/api/posts/${post.id}`, { method: "DELETE" });
      handlers.onDeleted(post.id);
      handlers.toast("Post deleted");
    } catch (e) {
      handlers.toast(e instanceof Error ? e.message : "Could not delete post.", "error");
    }
  };

  const doHide = async () => {
    setMenuOpen(false);
    try {
      const res = await api<{ post: Post }>(`/api/posts/${post.id}/hide`, { method: "POST" });
      handlers.onChanged(res.post);
      handlers.toast("Post hidden for everyone. Only you can see it now.");
    } catch (e) {
      handlers.toast(e instanceof Error ? e.message : "Could not hide post.", "error");
    }
  };

  const doShare = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
      handlers.toast("Link copied to clipboard");
    } catch {
      handlers.toast("Copy this link: /post/" + post.id);
    }
  };

  return (
    <article
      className="relative flex gap-3 px-5 py-4 transition-colors hover:bg-bg-hover/60"
      aria-label={`Post by ${author?.displayName ?? "unknown"}`}
    >
      {/* Avatar + thread line */}
      <div className="relative flex shrink-0 flex-col items-center">
        {author ? (
          <Avatar
            name={author.displayName}
            color={author.avatarColor}
            size={40}
            onClick={() => handlers.onOpenProfile(author.username)}
          />
        ) : (
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-bg-active text-sm font-semibold text-text-muted">
            ?
          </span>
        )}
        {showThreadLine ? (
          <span className="mt-1 w-px flex-1 bg-border-subtle" aria-hidden />
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        {/* Header row */}
        <div className="flex items-center gap-1.5">
          {author ? (
            <button
              type="button"
              className="truncate text-[15px] font-bold text-text-primary hover:underline"
              onClick={() => handlers.onOpenProfile(author.username)}
            >
              {author.displayName}
            </button>
          ) : (
            <span className="text-[15px] font-bold text-text-muted">Deleted user</span>
          )}
          {author ? (
            <span className="truncate text-sm text-text-muted">@{author.username}</span>
          ) : null}
          <span className="text-text-muted" aria-hidden>
            ·
          </span>
          <button
            type="button"
            className="shrink-0 text-sm text-text-muted hover:text-text-secondary"
            onClick={() => handlers.onOpenPost(post.id)}
            aria-label="Open post"
          >
            {formatRelativeTime(post.createdAt)}
          </button>
          {post.hidden ? (
            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-bg-active px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
              <ShieldIcon size={12} /> Hidden · only you
            </span>
          ) : null}
          <span className="flex-1" />
          <span className="relative">
            <IconButton label="Post options" onClick={() => setMenuOpen((v) => !v)}>
              <MoreIcon size={18} />
            </IconButton>
            <Menu open={menuOpen} onClose={() => setMenuOpen(false)}>
              <MenuItem
                onClick={() => {
                  setMenuOpen(false);
                  handlers.onOpenPost(post.id);
                }}
              >
                Open conversation
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setMenuOpen(false);
                  handlers.onQuote(post);
                }}
              >
                <QuoteIcon size={16} /> Quote post
              </MenuItem>
              {post.isMine && !post.hidden ? (
                <MenuItem onClick={doHide}>
                  <ShieldIcon size={16} /> Hide for everyone
                </MenuItem>
              ) : null}
              {post.isMine ? (
                <MenuItem onClick={doDelete} danger>
                  <TrashIcon size={16} /> Delete post
                </MenuItem>
              ) : null}
            </Menu>
          </span>
        </div>

        {/* Body */}
        {isSpoilerHidden ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="mt-1 flex w-full flex-col items-start gap-1 rounded-xl border border-border-subtle bg-bg-input px-4 py-3 text-left"
            aria-label="Reveal spoiler post"
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-primary">
              <EyeOffIcon size={16} /> Spoiler hidden
            </span>
            <span className="text-sm text-text-muted">Tap to reveal this post.</span>
          </button>
        ) : (
          <div
            className="mt-0.5 cursor-pointer text-[15px] leading-[1.45] whitespace-pre-wrap text-text-primary"
            onClick={() => handlers.onOpenPost(post.id)}
          >
            {renderContent(post.content, handlers.onOpenProfile, handlers.onOpenTopic)}
          </div>
        )}

        {post.altText ? (
          <p className="mt-1.5 text-[13px] text-text-muted">
            <span className="font-semibold">Alt text:</span> {post.altText}
          </p>
        ) : null}

        {pollPost.poll ? (
          <PollCard
            post={pollPost}
            onVoted={(updated) => {
              setPollPost(updated);
              handlers.onChanged(updated);
            }}
            toast={handlers.toast}
          />
        ) : null}

        {/* Quote embed */}
        {post.quote && !compact ? (
          <button
            type="button"
            onClick={() => handlers.onOpenPost(post.quote!.id)}
            className="mt-3 w-full rounded-2xl border border-border-subtle px-4 py-3 text-left transition-colors hover:bg-bg-hover"
          >
            <span className="flex items-center gap-2">
              {post.quote.author ? (
                <Avatar name={post.quote.author.displayName} color={post.quote.author.avatarColor} size={24} />
              ) : null}
              <span className="text-sm font-bold text-text-primary">
                {post.quote.author?.displayName ?? "Deleted"}
              </span>
              <span className="text-[13px] text-text-muted">
                @{post.quote.author?.username ?? "deleted"} · {formatRelativeTime(post.quote.createdAt)}
              </span>
            </span>
            <span className="mt-1.5 line-clamp-3 block text-[15px] leading-snug text-text-primary">
              {post.quote.deleted ? "This post was deleted." : post.quote.content}
            </span>
            {post.quote.poll ? (
              <span className="mt-2 block" onClick={(e) => e.stopPropagation()}>
                <PollCard post={post.quote} readOnly toast={handlers.toast} />
              </span>
            ) : null}
          </button>
        ) : null}

        {/* Topics */}
        {post.topicSlugs.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {post.topicSlugs.map((slug) => (
              <button
                key={slug}
                type="button"
                onClick={() => handlers.onOpenTopic(slug)}
                className="rounded-full bg-bg-hover px-2.5 py-1 text-[12px] font-semibold text-text-secondary transition-colors hover:bg-bg-active"
              >
                #{slug}
              </button>
            ))}
          </div>
        ) : null}

        {/* Actions */}
        <div className="mt-2.5 flex items-center gap-1 text-text-secondary">
          <button
            type="button"
            onClick={doLike}
            aria-label={liked ? "Unlike" : "Like"}
            aria-pressed={liked}
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium transition-colors hover:bg-bg-hover ${
              liked ? "text-like" : ""
            }`}
          >
            <span className={likePop ? "weave-like-pop inline-flex" : "inline-flex"}>
              <HeartIcon size={19} filled={liked} />
            </span>
            {likeCount > 0 ? formatCount(likeCount) : null}
          </button>
          <button
            type="button"
            onClick={() => handlers.onReply(post)}
            aria-label="Reply"
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium transition-colors hover:bg-bg-hover"
          >
            <ReplyIcon size={19} />
            {post.replyCount > 0 ? formatCount(post.replyCount) : null}
          </button>
          <button
            type="button"
            onClick={doRepost}
            aria-label={reposted ? "Undo repost" : "Repost"}
            aria-pressed={reposted}
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium transition-colors hover:bg-bg-hover ${
              reposted ? "text-text-primary" : ""
            }`}
          >
            <RepostIcon size={19} />
            {repostCount > 0 ? formatCount(repostCount) : null}
          </button>
          <button
            type="button"
            onClick={() => handlers.onQuote(post)}
            aria-label="Quote"
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium transition-colors hover:bg-bg-hover"
          >
            <QuoteIcon size={18} />
            {post.quoteCount > 0 ? formatCount(post.quoteCount) : null}
          </button>
          <button
            type="button"
            onClick={doShare}
            aria-label="Share (copy link)"
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium transition-colors hover:bg-bg-hover"
          >
            <ShareIcon size={18} />
          </button>
          <span className="ml-auto text-[12px] text-text-muted">
            {formatCount(post.viewCount)} views
          </span>
        </div>
      </div>
    </article>
  );
}

export function FollowButton({
  username,
  following,
  onToggle,
  small,
}: {
  username: string;
  following: boolean;
  onToggle: (username: string) => Promise<void>;
  small?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState(following);
  return (
    <Button
      size={small ? "sm" : "md"}
      variant={state ? "secondary" : "primary"}
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await onToggle(username);
          setState((v) => !v);
        } finally {
          setBusy(false);
        }
      }}
    >
      {state ? "Following" : "Follow"}
    </Button>
  );
}
