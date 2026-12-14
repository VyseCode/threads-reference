"use client";

import { useState } from "react";
import { api } from "@/components/api";
import type { Post } from "@/components/types";
import { Avatar, Button } from "@/components/ui";
import { EyeOffIcon, ImageIcon, PollIcon } from "@/components/icons";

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
  const [pollOn, setPollOn] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollDuration, setPollDuration] = useState(24);
  const [busy, setBusy] = useState(false);
  const [saveDraftBusy, setSaveDraftBusy] = useState(false);

  const remaining = 500 - content.length;
  const cleanPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const pollValid =
    !pollOn ||
    (cleanPollOptions.length >= 2 &&
      cleanPollOptions.length <= 4 &&
      cleanPollOptions.every((o) => o.length <= 25) &&
      new Set(cleanPollOptions.map((o) => o.toLowerCase())).size === cleanPollOptions.length);
  const canPost = content.trim().length > 0 && content.length <= 500 && pollValid && !busy;

  const pollPayload = () =>
    pollOn && pollValid ? { options: cleanPollOptions, durationHours: pollDuration } : undefined;

  const resetPoll = () => {
    setPollOn(false);
    setPollOptions(["", ""]);
    setPollDuration(24);
  };

  const submit = async () => {
    if (!canPost) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        content: content.trim(),
        altText: altText.trim(),
        spoiler,
      };
      const poll = pollPayload();
      if (poll) body.poll = poll;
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
      resetPoll();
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
      const poll = pollPayload();
      if (poll) body.poll = poll;
      if (target.kind === "reply") body.parentId = target.post.id;
      if (target.kind === "quote") body.quoteOfId = target.post.id;
      await api("/api/drafts", { method: "POST", body: JSON.stringify(body) });
      toast("Draft saved");
      setContent("");
      setAltText("");
      setSpoiler(false);
      resetPoll();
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

        {pollOn ? (
          <div className="mt-3 flex flex-col gap-2" role="group" aria-label="Poll options">
            {pollOptions.map((option, i) => (
              <div key={i} className="flex items-center gap-2">
                <label htmlFor={`composer-poll-${i}`} className="sr-only">
                  Poll option {i + 1}
                </label>
                <input
                  id={`composer-poll-${i}`}
                  value={option}
                  onChange={(e) =>
                    setPollOptions((prev) => prev.map((o, j) => (j === i ? e.target.value.slice(0, 25) : o)))
                  }
                  placeholder={`Option ${i + 1}`}
                  maxLength={25}
                  className="min-w-0 flex-1 rounded-full border border-border-subtle bg-bg-input px-3.5 py-2 text-sm text-text-primary outline-none placeholder:text-text-muted focus:border-text-muted"
                />
                {pollOptions.length > 2 ? (
                  <button
                    type="button"
                    aria-label={`Remove option ${i + 1}`}
                    onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))}
                    className="rounded-full px-2 py-1 text-[13px] font-medium text-text-secondary hover:bg-bg-hover"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
            {pollOptions.length < 4 ? (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ""])}
                className="self-start rounded-full px-2.5 py-1 text-[13px] font-semibold text-text-secondary hover:bg-bg-hover"
              >
                + Add option
              </button>
            ) : null}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Poll duration">
              {[
                { hours: 1, label: "1 hour" },
                { hours: 6, label: "6 hours" },
                { hours: 24, label: "24 hours" },
                { hours: 168, label: "7 days" },
              ].map((d) => (
                <button
                  key={d.hours}
                  type="button"
                  aria-pressed={pollDuration === d.hours}
                  onClick={() => setPollDuration(d.hours)}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    pollDuration === d.hours
                      ? "bg-accent text-accent-text"
                      : "bg-bg-hover text-text-secondary hover:bg-bg-active"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {!pollValid ? (
              <p className="text-[13px] text-danger" role="alert">
                Add 2–4 different options (25 characters max each) to post this poll.
              </p>
            ) : null}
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
          {target.kind !== "quote" ? (
            <button
              type="button"
              onClick={() => setPollOn((v) => !v)}
              aria-pressed={pollOn}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors hover:bg-bg-hover ${
                pollOn ? "text-text-primary" : "text-text-secondary"
              }`}
            >
              <PollIcon size={17} /> Poll
            </button>
          ) : null}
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
