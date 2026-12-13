# Weave — Threads-inspired reference clone

**Weave** is an independent reference implementation inspired by Meta Threads web, built for learning. It is **not affiliated with or endorsed by Meta**. All people, posts, topics, and data are fictional; the brand mark is an original geometric SVG. No real logos, artwork, photos, or trademarked assets are used.

A Threads-style social app: a center-column feed with For You / Following tabs, threaded posts with reply chains, likes, reposts, quotes, follows, profiles, search, topics, and an activity inbox — plus several creative enhancements (see below). Stack: Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4 + MongoDB/Mongoose 9 + Zod 4 + bcryptjs + `jose` JWT in an httpOnly cookie.

## Features

### Core
- **Auth** — register/login/logout with bcrypt-hashed passwords and a 7-day httpOnly JWT session cookie; `GET /api/auth/me` returns `{user:null}` (200) when signed out so the shell can boot anonymously.
- **Posts** — 500-character posts with a live counter, `#hashtag` topics parsed at create time, `@mention` notifications, alt text, and spoiler blur.
- **Threaded replies** — replies carry `parentId`/`rootId`/`depth`; post detail shows the ancestor chain and direct replies; a conversation-tree endpoint returns the full descendant set depth-first.
- **Like / repost / quote** — toggles with atomic counters, optimistic UI with rollback, quote embeds hydrated in one batched query.
- **Delete & hide** — authors can delete their posts or hide them for everyone (others get a 404; the author sees a "Hidden · only you" badge). Non-author mutations return ownership-hiding 404s.
- **Views** — opening a post records a view (author views excluded).

### Feeds & profiles
- **For You / Following feeds** — cursor pagination (`createdAt` + `_id`, opaque base64url cursors, limit clamped 1–50), private-author filtering applied *before* pagination so pages never come back short.
- **Profiles** — header with avatar, bio, link, counts; Posts / Replies / Reposts tabs; followers/following lists; follow/unfollow with live counts; private accounts show a lock state to non-followers.
- **Edit profile** — display name, bio, link, avatar color (strict PATCH schema; identity/count fields are rejected with 400).

### Discovery & activity
- **Search** — people / posts / topics with `escapeRegex`, min 2 chars, max 100, limit ≤ 50.
- **Topics** — browse trending topics, open a topic page with latest posts.
- **Notifications / Activity** — like, reply, follow, mention, repost, and quote notifications gated by per-type settings; unread badge, mark-one-read, mark-all-read.
- **Suggested users** — right-panel "who to follow" ranked by follower count, excluding self and already-followed accounts.
- **Settings** — profile editing, notification toggles, privacy toggles (private account, hide counts — simulated), and password change.

### Creative enhancements
1. **Conversation-tree visualizer** — post detail has a "Conversation tree" toggle that renders the full reply tree depth-first with connector lines and depth indentation, so branching arguments read like a river delta instead of a flat list.
2. **Topic story arcs** — topics can carry an ordered `TopicPost` arc (e.g. `#buildinpublic` Day 1 → Day 5); the topic page renders chapters in sequence with numbered badges above the latest-posts stream.
3. **Weekly conversation insights** — a 7d/30d dashboard with totals (posts/likes/replies) and bar-charted most-replied / most-liked posts, computed with a single aggregation plus two indexed sorts.
4. **Draft threads queue** — any composer (post, reply, or quote) can "Save draft"; drafts list with publish/discard, and publishing re-validates through the normal post pipeline.
5. **Spoiler blur + alt text** — composers can mark a post as spoiler (body hidden behind a tap-to-reveal card) and attach alt text for screen readers; both are first-class fields on the post model and render in feed, detail, and search.

## Scalability notes

- **Modular monolith**: thin route handlers (validate → session → service → envelope); services own business rules and authorization; repositories are the Mongoose models. No route imports a model directly except auth/settings/topic reads that stay trivial.
- **Indexes match queries**: compound `{createdAt:-1,_id:-1}` feed cursor, `{authorId,createdAt,_id}`, `{parentId,createdAt,_id}`, `{rootId,...}`, `{topicSlugs,createdAt,_id}`, text index on content, unique `{userId,postId}` for likes/reposts, unique `{followerId,followingId}` for follows.
- **Cursor pagination everywhere** on feeds/lists with server-side clamping (`limit` 1–50); tampered cursors are rejected with 400.
- **Lean + batched hydration**: every query uses `.lean()` + projection + limit; post hydration costs ≤4 queries regardless of page size (authors, likes, reposts, quotes via `$in` + `Map`).
- **Atomic counters** (`$inc`) for like/reply/repost/quote/view/follower counts — no read-modify-write on hot paths.
- **Stateless auth**: JWT in an httpOnly cookie; no server-side session store. Passwords bcrypt cost 12, `select:false` with explicit `+password` only at login.
- **Central error envelope**: `{error:{code,message,details?}}` for every failure; Mongoose 11000 → 409, validation → 400, DB down → 503. No stacks or secrets leak.
- **Event seam**: services `publish()` event-shaped payloads (`post.created`, `post.liked`, …) to a logged no-op in `lib/events.ts`; a future SSE/WebSocket gateway subscribes without touching services or routes.
- **Idempotent seeding**: every seeded document carries a unique `seedKey` and is upserted; running `npm run seed` twice is a no-op with identical counts. A DB-name guard refuses to seed anything but `threads_ref`.
- For production: swap `lib/db.ts` for Atlas, add real rate limiting, object storage for media (store URLs only), and replace the event no-op with a gateway.

## Setup

Prerequisites: Node 20+, a local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # adjust JWT_SECRET (≥32 chars)
npm run seed                 # creates the fictional world in threads_ref
npm run dev                  # http://127.0.0.1:4007
# or: npm run build && npm run start
```

## Environment

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `PORT` | No (default 4007 in scripts) | `4007` | Assigned port for this clone |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/threads_ref` | Mongo connection string (own `_ref` database) |
| `JWT_SECRET` | Yes | random ≥32 chars | Signs the session cookie (`jose`, HS256) |

`.env.example` is committed; the real `.env.local` is git-ignored and never committed.

## Demo accounts

All seeded accounts share the password **`Demo1234!`** (bcrypt-hashed in DB).

| Email | Username | Notes | Try first |
|---|---|---|---|
| `nova@weave.test` | `nova_builds` | Main demo account; has notifications + a saved draft | Home feed → open a post → Conversation tree |
| `mira@weave.test` | `mira_codes` | Design thread author | Profile → Replies tab |
| `eli@weave.test` | `eli_ships` | Infra poster | Search "ramen" |
| `wren@weave.test` | `wren_private` | Private account (simulated privacy) | View as nova (follower) vs a stranger |

Seeded world: **18 users, 61 posts** (deep reply trees, quotes, a spoiler post, a hidden post), 44 likes, 8 reposts, 46 follows, 5 notifications, 14 topics, 5 story-arc entries, 1 draft.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build
npm run seed && npm run seed   # second run must print identical counts
PORT=4007 npm run start &      # then, in another shell:
BASE_URL=http://127.0.0.1:4007 npm run smoke
```

`npm test` runs the `node:test` unit suite (Zod schemas, cursor round-trip/tamper rejection, clamps, regex escaping, mention/topic parsing). `npm run smoke` is a 70-check HTTP matrix with a manual cookie jar: auth failures, feed cursor walk with no duplicates, reply chains, like/repost/quote toggles, follow flips, search escaping, notification read flows, draft publish/discard, hide/delete ownership hiding, and leak checks (no `passwordHash`/secrets in any response).

## API

All responses are JSON. Success bodies are resource-shaped (e.g. `{post}`, `{posts, nextCursor}`); failures are `{error:{code,message,details?}}`.

| Method | Path | Auth | Summary |
|---|---|---|---|
| GET | `/api/health` | – | `{status:"ok"}` + DB ping |
| POST | `/api/auth/register` | – | Create account → 201 + session cookie |
| POST | `/api/auth/login` | – | Login → session cookie |
| POST | `/api/auth/logout` | – | Clear cookie |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` |
| GET | `/api/feed?tab=foryou\|following&cursor&limit` | required | Cursor-paginated feed |
| POST | `/api/posts` | required | Create post/reply (500 chars) |
| GET | `/api/posts/:id` | optional | Post + ancestor chain |
| DELETE | `/api/posts/:id` | author | Delete (non-author → 404) |
| POST | `/api/posts/:id/like` · `/repost` · `/view` | required | Toggles / view counter |
| POST | `/api/posts/:id/quote` | required | Quote post with embed |
| POST | `/api/posts/:id/hide` | author | Hide for everyone (creative) |
| GET | `/api/posts/:id/replies` · `/tree` | optional | Direct replies / full tree (creative) |
| GET | `/api/users/:username` | optional | Profile + `following`/`canViewPosts` |
| POST | `/api/users/:username/follow` | required | Follow toggle |
| GET | `/api/users/:username/posts?tab=posts\|replies\|reposts` | optional | Profile tabs, cursor-paginated |
| GET | `/api/users/:username/followers` · `/following` | optional | Follow lists |
| GET | `/api/users?limit` | required | Suggested users |
| GET | `/api/search?q&type=people\|posts\|topics` | optional | Escaped, clamped search |
| GET | `/api/topics` · `/api/topics/:slug` | optional | Topics + story arc (creative) |
| GET | `/api/notifications` · POST `/read` | required | Inbox, unread count, mark read/all |
| GET/POST | `/api/drafts` · DELETE `/api/drafts/:id` · POST `/publish` | required | Draft queue (creative) |
| GET | `/api/insights?days=7\|30` | required | Weekly insights (creative) |
| PATCH | `/api/me/profile` · `/api/me/settings` | required | Profile / notification+privacy toggles |
| POST | `/api/me/password` | required | Change password |

Error codes: `400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found` (also used for ownership hiding), `409 conflict`, `503 unavailable`, `500 internal_error`.

## Simulation boundary

Real: auth (bcrypt + JWT cookie), all CRUD, threaded-post state machine, counters, pagination, search, notification gating by settings, seed idempotence. Simulated (labeled in UI): **privacy** — private accounts restrict post visibility to followers in-app, but there is no external identity system; **hide counts** — a display preference only; **realtime** — services publish events to a no-op seam and the client polls the side panel every 30s instead of receiving pushes; **media** — alt text is stored and shown, but there is no upload pipeline (posts are text-only). The seams are `lib/events.ts` (realtime) and the `isPrivate`/`hideCounts` fields consumed by services/UI.

## Known limitations

- No image uploads or media rendering — alt text exists as a field/UI affordance only.
- No realtime push; notification badge polls every 30s, feeds refresh on navigation/action.
- No password reset or email verification (no mail adapter); password change requires the current password.
- Search is regex/substring over username, display name, topic slug/name, and post content — no ranking or typo tolerance.
- Conversation tree caps at 200 nodes and depth 20; very deep threads truncate silently (documented in the matrix).
- Single-instance local MongoDB; no rate limiting beyond server-side clamps (add a gateway limiter in production).
- SPA-style client routing (view state, no URL routes per post/profile) — share links copy a path that resolves to the app shell.
