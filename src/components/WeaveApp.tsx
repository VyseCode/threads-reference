"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatCount } from "@/components/api";
import type { MeUser, Topic, User, View } from "@/components/types";
import { AuthScreen } from "@/components/AuthScreen";
import { Composer, type ComposerTarget } from "@/components/Composer";
import { FollowButton } from "@/components/PostCard";
import {
  ActivityView,
  DraftsView,
  HomeView,
  InsightsView,
  PostDetailView,
  ProfileView,
  SearchView,
  SettingsView,
  TopicView,
  UserRow,
} from "@/components/Views";
import { Avatar, Button, IconButton, Menu, MenuItem, Modal, Toasts, useToast } from "@/components/ui";
import {
  ActivityIcon,
  ComposeIcon,
  HomeIcon,
  LayersIcon,
  LogoutIcon,
  MoonIcon,
  ProfileIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  SunIcon,
  WeaveMark,
} from "@/components/icons";

function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (cancelled) return;
      const stored = window.localStorage.getItem("weave-theme");
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const initial = stored ? stored === "dark" : prefersDark;
      setDark(initial);
      document.documentElement.dataset.theme = initial ? "dark" : "light";
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, []);
  const toggle = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.dataset.theme = next ? "dark" : "light";
      try {
        window.localStorage.setItem("weave-theme", next ? "dark" : "light");
      } catch {
        /* private mode */
      }
      return next;
    });
  };
  return { dark, toggle };
}

export default function WeaveApp() {
  const [me, setMe] = useState<MeUser | null>(null);
  const [booted, setBooted] = useState(false);
  const [view, setView] = useState<View>({ kind: "home" });
  const [composer, setComposer] = useState<ComposerTarget | null>(null);
  const [unread, setUnread] = useState(0);
  const [suggested, setSuggested] = useState<User[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const { toasts, push } = useToast();
  const { dark, toggle } = useTheme();
  const scrollRef = useRef<HTMLDivElement>(null);

  const toast = useCallback((message: string, kind: "success" | "error" = "success") => push(message, kind), [push]);

  const refreshMe = useCallback(async () => {
    try {
      const res = await api<{ user: MeUser | null }>("/api/auth/me");
      setMe(res.user);
    } catch {
      setMe(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) {
        void (async () => {
          await refreshMe();
          setBooted(true);
        })();
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [refreshMe]);

  const loadSidePanel = useCallback(async () => {
    try {
      const [usersRes, topicsRes, notifRes] = await Promise.all([
        api<{ users: User[] }>("/api/users?limit=5"),
        api<{ topics: Topic[] }>("/api/topics"),
        api<{ unreadCount: number }>("/api/notifications?limit=1"),
      ]);
      setSuggested(usersRes.users);
      setTopics(topicsRes.topics.slice(0, 6));
      setUnread(notifRes.unreadCount);
    } catch {
      /* panel is decorative on failure */
    }
  }, []);

  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) void loadSidePanel();
    }, 0);
    const interval = window.setInterval(() => {
      if (!cancelled) void loadSidePanel();
    }, 30000);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
      window.clearInterval(interval);
    };
  }, [me, loadSidePanel]);

  const navigate = useCallback((next: View) => {
    setView(next);
    scrollRef.current?.scrollTo({ top: 0 });
  }, []);

  const nav = {
    openPost: (id: string) => navigate({ kind: "post", id }),
    openProfile: (username: string) => navigate({ kind: "profile", username }),
    openTopic: (slug: string) => navigate({ kind: "topic", slug }),
    toast,
    setComposer: (t: ComposerTarget | null) => setComposer(t),
    refreshMe,
  };

  const logout = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* still clear locally */
    }
    setMe(null);
    setView({ kind: "home" });
    setMenuOpen(false);
  };

  const toggleFollow = async (handle: string) => {
    try {
      await api(`/api/users/${handle}/follow`, { method: "POST" });
      await refreshMe();
      await loadSidePanel();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not update follow.", "error");
      throw e;
    }
  };

  if (!booted) {
    return (
      <div className="flex h-full items-center justify-center bg-bg-app">
        <WeaveMark size={44} />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="h-full">
        <AuthScreen
          onAuthed={(user) => {
            setMe(user);
            setView({ kind: "home" });
          }}
        />
        <Toasts toasts={toasts} />
      </div>
    );
  }

  const railItems: { id: string; label: string; icon: React.ReactNode; active: boolean; onClick: () => void; badge?: number }[] = [
    {
      id: "home",
      label: "Home",
      icon: <HomeIcon size={26} filled={view.kind === "home"} />,
      active: view.kind === "home",
      onClick: () => navigate({ kind: "home" }),
    },
    {
      id: "search",
      label: "Search",
      icon: <SearchIcon size={26} />,
      active: view.kind === "search",
      onClick: () => navigate({ kind: "search" }),
    },
    {
      id: "compose",
      label: "New post",
      icon: <ComposeIcon size={26} />,
      active: false,
      onClick: () => setComposer({ kind: "new" }),
    },
    {
      id: "activity",
      label: "Activity",
      icon: <ActivityIcon size={26} filled={view.kind === "activity"} />,
      active: view.kind === "activity",
      onClick: () => navigate({ kind: "activity" }),
      badge: unread,
    },
    {
      id: "drafts",
      label: "Drafts",
      icon: <LayersIcon size={24} />,
      active: view.kind === "drafts",
      onClick: () => navigate({ kind: "drafts" }),
    },
    {
      id: "insights",
      label: "Insights",
      icon: <SparklesIcon size={24} />,
      active: view.kind === "insights",
      onClick: () => navigate({ kind: "insights" }),
    },
    {
      id: "profile",
      label: "Profile",
      icon: <ProfileIcon size={26} filled={view.kind === "profile"} />,
      active: view.kind === "profile",
      onClick: () => navigate({ kind: "profile", username: me.username }),
    },
  ];

  const title =
    view.kind === "home"
      ? "Home"
      : view.kind === "search"
        ? "Search"
        : view.kind === "activity"
          ? "Activity"
          : view.kind === "drafts"
            ? "Drafts"
            : view.kind === "insights"
              ? "Insights"
              : view.kind === "settings"
                ? "Settings"
                : view.kind === "topic"
                  ? `#${view.slug}`
                  : view.kind === "profile"
                    ? `@${view.username}`
                    : "Post";

  return (
    <div className="flex h-full bg-bg-app text-text-primary">
      {/* Left rail (desktop) */}
      <header className="hidden w-[76px] shrink-0 flex-col items-center border-r border-border-subtle py-4 md:flex">
        <button
          type="button"
          aria-label="Weave home"
          onClick={() => navigate({ kind: "home" })}
          className="mb-6 rounded-full p-1 transition-transform hover:scale-105 focus-visible:outline-2"
        >
          <WeaveMark size={32} />
        </button>
        <nav className="flex flex-col items-center gap-1.5" aria-label="Primary">
          {railItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              className={`relative flex h-12 w-12 items-center justify-center rounded-2xl transition-colors focus-visible:outline-2 ${
                item.active ? "text-text-primary" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
              }`}
            >
              {item.icon}
              {item.badge ? (
                <span className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">
                  {item.badge > 9 ? "9+" : item.badge}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
        <span className="flex-1" />
        <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={toggle}>
          {dark ? <SunIcon size={22} /> : <MoonIcon size={22} />}
        </IconButton>
        <span className="relative mt-2">
          <button
            type="button"
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-full focus-visible:outline-2"
          >
            <Avatar name={me.displayName} color={me.avatarColor} size={40} />
          </button>
          <Menu open={menuOpen} onClose={() => setMenuOpen(false)} align="left">
            <div className="px-4 py-2.5">
              <p className="text-sm font-bold text-text-primary">{me.displayName}</p>
              <p className="text-[13px] text-text-muted">@{me.username}</p>
            </div>
            <MenuItem
              onClick={() => {
                setMenuOpen(false);
                navigate({ kind: "profile", username: me.username });
              }}
            >
              <ProfileIcon size={17} /> View profile
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuOpen(false);
                navigate({ kind: "settings" });
              }}
            >
              <SettingsIcon size={17} /> Settings
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuOpen(false);
                void logout();
              }}
            >
              <LogoutIcon size={17} /> Log out
            </MenuItem>
          </Menu>
        </span>
      </header>

      {/* Center column */}
      <div className="flex min-w-0 flex-1 justify-center">
        <main className="flex w-full max-w-[630px] flex-col border-x border-border-subtle">
          <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-2.5 md:hidden">
            <WeaveMark size={24} />
            <span className="text-[17px] font-bold">{title}</span>
            <span className="flex-1" />
            <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={toggle}>
              {dark ? <SunIcon size={20} /> : <MoonIcon size={20} />}
            </IconButton>
            <button
              type="button"
              aria-label="Account menu"
              onClick={() => navigate({ kind: "settings" })}
              className="rounded-full focus-visible:outline-2"
            >
              <Avatar name={me.displayName} color={me.avatarColor} size={32} />
            </button>
          </div>

          <div ref={scrollRef} className="weave-scroll min-h-0 flex-1 overflow-y-auto">
            {view.kind === "home" ? <HomeView me={me} nav={nav} /> : null}
            {view.kind === "search" ? <SearchView me={me} nav={nav} /> : null}
            {view.kind === "activity" ? <ActivityView nav={nav} /> : null}
            {view.kind === "profile" ? <ProfileView username={view.username} me={me} nav={nav} /> : null}
            {view.kind === "post" ? <PostDetailView id={view.id} me={me} nav={nav} /> : null}
            {view.kind === "topic" ? <TopicView slug={view.slug} nav={nav} /> : null}
            {view.kind === "drafts" ? <DraftsView nav={nav} /> : null}
            {view.kind === "insights" ? <InsightsView nav={nav} /> : null}
            {view.kind === "settings" ? <SettingsView me={me} nav={nav} /> : null}
          </div>
        </main>
      </div>

      {/* Right panel */}
      <aside className="hidden w-[340px] shrink-0 overflow-y-auto px-6 py-5 xl:block" aria-label="Suggestions">
        <h2 className="text-[17px] font-bold text-text-primary">Suggested for you</h2>
        <div className="mt-2 divide-y divide-border-subtle">
          {suggested.length === 0 ? (
            <p className="py-3 text-sm text-text-muted">Follow everyone already — nice.</p>
          ) : (
            suggested.map((u) => (
              <UserRow key={u.id} user={u} nav={nav} onToggle={toggleFollow} meUsername={me.username} />
            ))
          )}
        </div>

        <h2 className="mt-6 text-[17px] font-bold text-text-primary">Trending topics</h2>
        <div className="mt-2 flex flex-col">
          {topics.length === 0 ? (
            <p className="py-3 text-sm text-text-muted">No topics yet.</p>
          ) : (
            topics.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => navigate({ kind: "topic", slug: t.slug })}
                className="rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-bg-hover"
              >
                <span className="block text-[15px] font-bold text-text-primary">#{t.slug}</span>
                <span className="block text-[13px] text-text-muted">{formatCount(t.postCount)} posts</span>
              </button>
            ))
          )}
        </div>

        <p className="mt-8 text-[12px] leading-relaxed text-text-muted">
          Weave is a fictional reference clone. Not affiliated with Meta Threads.
        </p>
      </aside>

      {/* Mobile bottom bar */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-border-subtle bg-bg-app/95 py-2 backdrop-blur md:hidden"
        aria-label="Primary mobile"
      >
        {railItems.slice(0, 5).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            aria-label={item.label}
            aria-current={item.active ? "page" : undefined}
            className={`relative flex h-11 w-11 items-center justify-center rounded-2xl focus-visible:outline-2 ${
              item.active ? "text-text-primary" : "text-text-secondary"
            }`}
          >
            {item.icon}
            {item.badge ? (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-0.5 text-[10px] font-bold text-white">
                {item.badge > 9 ? "9+" : item.badge}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      {/* Composer modal */}
      <Modal
        open={composer !== null}
        onClose={() => setComposer(null)}
        title={
          composer?.kind === "reply"
            ? "Reply"
            : composer?.kind === "quote"
              ? "Quote post"
              : "New thread"
        }
      >
        {composer ? (
          <div className="-mx-5 -my-2">
            <Composer
              me={me}
              target={composer}
              autoFocus
              toast={toast}
              onCancel={() => setComposer(null)}
              onPosted={(post) => {
                setComposer(null);
                if (composer.kind === "new" || composer.kind === "quote") {
                  navigate({ kind: "post", id: post.id });
                } else {
                  navigate({ kind: "post", id: post.id });
                }
                void loadSidePanel();
              }}
            />
          </div>
        ) : null}
      </Modal>

      <Toasts toasts={toasts} />
    </div>
  );
}
