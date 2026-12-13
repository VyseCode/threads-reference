"use client";

import { useState } from "react";
import { api } from "@/components/api";
import type { Post } from "@/components/types";
import { Avatar, Button } from "@/components/ui";
import { EyeOffIcon, ImageIcon } from "@/components/icons";

export type ComposerTarget =
  | { kind: "new" }
  | { kind: "reply"; post: Post }
  | { kind: "quote"; post: Post };

export function Composer({
  me,
  target,
  onPosted,
  onCancel,
  toast,
  autoFocus,
}: {
  me: { displayName: string; avatarColor: string; username: string };
  target: ComposerTarget;
  onPosted: (post: Post) => void;
  onCancel?: () => void;
  toast: (message: string, kind?: "success" | "error") => void;
  autoFocus?: boolean;
}) {
  const [content, setContent] = useState("");
  const [altText, setAltText] = useState("");
  const [showAlt, setShowAlt] = useState(false);
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveDraftBusy, setSaveDraftBusy] = useState(false);

  const remaining = 500 - content.length;
  const canPost = content.trim().length > 0 && content.length <= 500 && !busy;

  const submit = async () => {
    if (!canPost) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        content: content.trim(),
        altText: altText.trim(),
        spoiler,
      };
      let url = "/api/posts";
      if (target.kind === "reply") body.parentId = target.post.id;
      if (target.kind === "quote") {
        url = `/api/posts/${target.post.id}/quote`;
        delete body.parentId;
      }
      const res = await api<{ post: Post }>(url, {
        method: "POST",
        body: JSON.stringify(body),
      });
      onPosted(res.post);
      setContent("");
      setAltText("");
      setSpoiler(false);
      setShowAlt(false);
      toast(target.kind === "reply" ? "Reply posted" : target.kind === "quote" ? "Quote posted" : "Post published");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not post. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    if (!content.trim()) {
      toast("Write something first, then save the draft.", "error");
      return;
    }
    setSaveDraftBusy(true);
    try {
      const body: Record<string, unknown> = {
        content: content.trim(),
        altText: altText.trim(),
        spoiler,
      };
      if (target.kind === "reply") body.parentId = target.post.id;
      if (target.kind === "quote") body.quoteOfId = target.post.id;
      await api("/api/drafts", { method: "POST", body: JSON.stringify(body) });
      toast("Draft saved");
      setContent("");
      setAltText("");
      setSpoiler(false);
      onCancel?.();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not save draft.", "error");
    } finally {
      setSaveDraftBusy(false);
    }
  };

  return (
    <div className="flex gap-3 px-5 py-4">
      <Avatar name={me.displayName} color={me.avatarColor} size={40} />
      <div className="min-w-0 flex-1">
        {target.kind === "reply" ? (
          <p className="mb-1 text-[13px] text-text-muted">
            Replying to{" "}
            <span className="font-semibold text-text-secondary">
              @{target.post.author?.username ?? "unknown"}
            </span>
          </p>
        ) : null}
        {target.kind === "quote" ? (
          <div className="mb-2 rounded-2xl border border-border-subtle px-3.5 py-2.5">
            <p className="text-[13px] font-bold text-text-primary">
              {target.post.author?.displayName ?? "Deleted"} ·{" "}
              <span className="font-normal text-text-muted">
                @{target.post.author?.username ?? "deleted"}
              </span>
            </p>
            <p className="mt-0.5 line-clamp-2 text-sm text-text-secondary">
              {target.post.deleted ? "This post was deleted." : target.post.content}
            </p>
          </div>
        ) : null}

        <label htmlFor="composer-text" className="sr-only">
          {target.kind === "reply" ? "Write a reply" : "Start a new post"}
        </label>
        <textarea
          id="composer-text"
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 500))}
          placeholder={
            target.kind === "reply"
              ? "Post your reply"
              : target.kind === "quote"
                ? "Add your take…"
                : "Start a thread…"
          }
          rows={target.kind === "new" ? 2 : 3}
          autoFocus={autoFocus}
          className="w-full resize-none bg-transparent text-[17px] leading-snug text-text-primary outline-none placeholder:text-text-muted"
        />

        {showAlt ? (
          <div className="mt-2">
            <label htmlFor="composer-alt" className="sr-only">
              Alt text for image description
            </label>
            <input
              id="composer-alt"
              value={altText}
              onChange={(e) => setAltText(e.target.value.slice(0, 200))}
              placeholder="Describe any attached media for screen readers (alt text)"
              maxLength={200}
              className="w-full rounded-xl border border-border-subtle bg-bg-input px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-muted focus:border-text-muted"
            />
          </div>
        ) : null}

        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowAlt((v) => !v)}
            aria-pressed={showAlt}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors hover:bg-bg-hover ${
              showAlt ? "text-text-primary" : "text-text-secondary"
            }`}
          >
            <ImageIcon size={17} /> Alt text
          </button>
          <button
            type="button"
            onClick={() => setSpoiler((v) => !v)}
            aria-pressed={spoiler}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors hover:bg-bg-hover ${
              spoiler ? "text-text-primary" : "text-text-secondary"
            }`}
          >
            <EyeOffIcon size={17} /> Spoiler blur
          </button>
          <span className="flex-1" />
          <span
            className={`text-[13px] tabular-nums ${
              remaining < 0 ? "font-bold text-danger" : remaining <= 20 ? "text-danger" : "text-text-muted"
            }`}
            aria-live="polite"
          >
            {remaining}
          </span>
          <Button variant="ghost" size="sm" onClick={saveDraft} loading={saveDraftBusy} disabled={!content.trim()}>
            Save draft
          </Button>
          <Button size="md" onClick={submit} disabled={!canPost} loading={busy}>
            {target.kind === "reply" ? "Reply" : "Post"}
          </Button>
        </div>
      </div>
    </div>
  );
}
