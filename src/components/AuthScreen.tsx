"use client";

import { useState } from "react";
import { api } from "@/components/api";
import type { MeUser } from "@/components/types";
import { Button, Field, TextInput } from "@/components/ui";
import { WeaveMark } from "@/components/icons";

export function AuthScreen({ onAuthed }: { onAuthed: (user: MeUser) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        const res = await api<{ user: MeUser }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            username: username.trim().toLowerCase(),
            displayName: displayName.trim() || undefined,
            email: email.trim().toLowerCase(),
            password,
          }),
        });
        onAuthed(res.user);
      } else {
        const res = await api<{ user: MeUser }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        onAuthed(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = () => {
    setMode("login");
    setEmail("nova@weave.test");
    setPassword("Demo1234!");
    setError(null);
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-bg-app px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <WeaveMark size={52} />
          <h1 className="text-[28px] font-bold tracking-tight text-text-primary">Weave</h1>
          <p className="max-w-sm text-[15px] leading-snug text-text-secondary">
            Conversations, woven together. A fictional, Threads-inspired reference
            clone — every person and post here is invented.
          </p>
        </div>

        <div className="rounded-3xl border border-border-subtle bg-bg-panel p-6 shadow-[var(--shadow-menu)]">
          <div className="mb-5 flex rounded-full bg-bg-hover p-1" role="tablist" aria-label="Sign in or create account">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`flex-1 rounded-full py-2 text-sm font-semibold transition-colors ${
                  mode === m ? "bg-accent text-accent-text" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {m === "login" ? "Log in" : "Create account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            {mode === "register" ? (
              <>
                <Field label="Username" htmlFor="auth-username" hint="Letters, numbers, underscores and periods.">
                  <TextInput
                    id="auth-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="nova_builds"
                    autoComplete="username"
                    required
                  />
                </Field>
                <Field label="Display name (optional)" htmlFor="auth-display">
                  <TextInput
                    id="auth-display"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Nova Reyes"
                    autoComplete="name"
                  />
                </Field>
              </>
            ) : null}
            <Field label="Email" htmlFor="auth-email">
              <TextInput
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.test"
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Password" htmlFor="auth-password" hint={mode === "register" ? "At least 8 characters." : undefined}>
              <TextInput
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                required
              />
            </Field>

            {error ? (
              <p className="rounded-xl bg-bg-hover px-3.5 py-2.5 text-sm font-medium text-danger" role="alert">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" loading={busy} className="w-full">
              {mode === "login" ? "Log in" : "Create account"}
            </Button>
          </form>

          <button
            type="button"
            onClick={fillDemo}
            className="mt-4 w-full text-center text-sm font-semibold text-text-secondary underline-offset-2 hover:text-text-primary hover:underline"
          >
            Use a demo account (nova@weave.test)
          </button>
        </div>

        <p className="mt-6 text-center text-[13px] leading-relaxed text-text-muted">
          Independent reference implementation inspired by Threads. Not affiliated
          with or endorsed by Meta. All data is fictional.
        </p>
      </div>
    </div>
  );
}
