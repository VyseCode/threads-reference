# Weave — Feature Matrix

Brand: **Weave** (fictional). Inspired by Meta Threads web; not affiliated. Port 4007, DB `threads_ref`.

Tiers: T0 core loop · T1 product completeness · T2 depth · T3 polish. Creative rows marked ★.

| # | Feature | Actor | Workflow | Data / API | UI surface | Edge cases | Tier |
|---|---|---|---|---|---|---|---|
| 1 | Register | guest | form → 201 + cookie → feed | `POST /api/auth/register` | AuthScreen | dup email/handle 409, weak pw 400 | T0 |
| 2 | Login / logout | user | credentials → httpOnly cookie | `POST /api/auth/login|logout` | AuthScreen, rail menu | wrong pw 401, tampered token 401 | T0 |
| 3 | Session boot | any | `GET /me` → `{user:null}` 200 when anon | `GET /api/auth/me` | app shell | invalid ObjectId → null | T0 |
| 4 | Compose post (500 chars) | user | composer → post appears in feed | `POST /api/posts` | composer card | empty/>500 400, char counter | T0 |
| 5 | Reply (threaded) | user | reply → nested under parent, counts++ | `POST /api/posts` w/ parentId | post detail + composer | reply to hidden/deleted 404 | T0 |
| 6 | Post detail + reply chain | user | open post → ancestors + descendants | `GET /api/posts/[id]`, `/replies` | detail view | deep chain, deleted ancestor placeholder | T0 |
| 7 | Like toggle | user | heart → count ±1, notification | `POST /api/posts/[id]/like` | action bar | self-like no notif, idempotent toggle | T0 |
| 8 | Repost toggle | user | repost → appears in feeds/profile | `POST /api/posts/[id]/repost` | action bar | repost of reply allowed | T0 |
| 9 | Quote post | user | quote composer embeds original | `POST /api/posts/[id]/quote` | quote card in feed | quote of deleted → placeholder | T0 |
| 10 | Delete own post | author | menu → delete → gone everywhere | `DELETE /api/posts/[id]` | post menu | non-author 404 (hidden) | T0 |
| 11 | View counter | user | open post → views++ (once/session-ish) | `POST /api/posts/[id]/view` | detail header | author views excluded | T1 |
| 12 | For You feed | user | cursor-paginated reverse-chron | `GET /api/feed?tab=foryou` | feed tabs | empty → EmptyState | T0 |
| 13 | Following feed | user | only followed authors + self | `GET /api/feed?tab=following` | feed tabs | follows nobody → empty state + suggestions | T0 |
| 14 | Cursor pagination | user | "Load more" walks without dup/gap | `cursor` param, limit clamp 1..50 | feed footer | tampered cursor 400 | T1 |
| 15 | Follow / unfollow | user | profile button toggles, counts update | `POST /api/users/[u]/follow` | profile, user rows | self-follow 400 | T0 |
| 16 | Profile header | any | avatar, name, bio, counts, follow btn | `GET /api/users/[u]` | profile view | unknown handle 404 | T0 |
| 17 | Profile tabs: Posts | any | top-level posts only | `GET /api/users/[u]/posts?tab=posts` | profile tabs | empty state | T0 |
| 18 | Profile tabs: Replies | any | replies only | `?tab=replies` | profile tabs | — | T1 |
| 19 | Profile tabs: Reposts | any | reposted posts w/ reposter banner | `?tab=reposts` | profile tabs | — | T1 |
| 20 | Followers / Following lists | any | paginated user rows | `GET .../followers|following` | profile sub-views | private account simulated | T1 |
| 21 | Edit profile | owner | bio/name/avatar color/link → saved | `PATCH /api/me/profile` | settings + edit modal | locked fields 400 (strict) | T1 |
| 22 | Search people | user | q → matching users | `GET /api/search?type=people` | search view | `.*` escaped, min 2 chars | T1 |
| 23 | Search posts | user | q → matching post text | `?type=posts` | search view | empty q → 400 | T1 |
| 24 | Search topics | user | q → topics by name | `?type=topics` | search view | — | T1 |
| 25 | Topics browse | user | topic cards w/ post counts | `GET /api/topics` | discover panel | — | T2 |
| 26 | Topic detail | user | posts in topic, story arc order | `GET /api/topics/[slug]` | topic view | unknown slug 404 | T2 |
| 27 | ★ Topic threads (story arcs) | user | group posts into ordered arc, read sequentially | `TopicPost.position`, topic view | topic view "Story arc" | gaps tolerated | ★T2 |
| 28 | Notifications inbox | user | likes/replies/follows/mentions/reposts | `GET /api/notifications` | activity view | unread badge count | T1 |
| 29 | Mark read / mark all | user | single + bulk read | `POST /api/notifications/read` | activity view | other user's notif 404 | T1 |
| 30 | Mentions | user | `@handle` in post → mention notif | parsed in post service | composer hint | unknown handle ignored | T1 |
| 31 | Settings: profile | owner | name/bio/avatar/link | `PATCH /api/me/profile` | settings view | — | T1 |
| 32 | Settings: notifications | owner | per-type toggles gate notif creation | `PATCH /api/me/settings` | settings view | toggles off → no notif rows | T1 |
| 33 | Settings: privacy (simulated) | owner | private account, hide counts toggles | `PATCH /api/me/settings` | settings view | private → followers-only visibility | T2 |
| 34 | Settings: security | owner | change password (bcrypt) | `POST /api/me/password` | settings view | wrong current 401 | T2 |
| 35 | ★ Conversation-tree visualizer | user | nested replies w/ connector lines + depth indent | `GET /api/posts/[id]/tree` | post detail "Tree" toggle | depth cap 6, collapse deep branches | ★T1 |
| 36 | ★ Weekly insights | user | most-replied/liked posts chart (7d) | `GET /api/insights?days=7` | insights panel | no data → empty state | ★T2 |
| 37 | ★ Draft threads queue | user | save draft → list → publish/discard | `POST/GET/DELETE /api/drafts`, `/publish` | drafts view | publish validates like post | ★T2 |
| 38 | ★ Hide-for-everyone moderation | author | hide own post → others see placeholder, author sees banner | `POST /api/posts/[id]/hide` | post menu + detail | non-author 404 | ★T2 |
| 39 | ★ Alt-text + spoiler blur | author | alt text field; spoiler blurs body until tap | `Post.altText`, `Post.spoiler` | composer toggles, post card | spoiler w/o reveal click | ★T2 |
| 40 | Suggested users (right panel) | user | top non-followed by follower count | `GET /api/users?suggested=1` | right panel | excludes self/followed | T1 |
| 41 | Who-to-follow follow buttons | user | inline follow from panel/search | follow API | right panel, search | — | T1 |
| 42 | Hashtag → topic link | user | `#tag` in post links to topic | parsed at create | post body render | unknown tag → plain text | T2 |
| 43 | Mention link | user | `@handle` links to profile | parsed at render | post body render | — | T2 |
| 44 | Relative timestamps | any | "2h", "3d" formatting | client util | post rows | future dates clamp | T3 |
| 45 | Optimistic like/repost | user | instant UI, reconcile on response | client state | action bar | failure → rollback + toast | T3 |
| 46 | Toasts | user | success/error feedback | ui primitive | global | aria-live polite | T3 |
| 47 | Skeletons / empty / error states | any | every list view | ui primitives | all views | retry button | T3 |
| 48 | Keyboard: `/` focus search, Esc closes layers | user | global shortcuts | client | app shell | inputs excluded | T3 |
| 49 | Theme toggle (light/dark) | user | CSS-var tokens flip | client + localStorage | rail footer | respects prefers-color-scheme default | T3 |
| 50 | Health endpoint | ops | `GET /api/health` 200 + db ping | `GET /api/health` | — | DB down → 503 | T1 |
| 51 | Ownership-hiding 404s | server | non-owner delete/hide → 404 not 403 | services | — | existence never leaks | T1 |
| 52 | Central error envelope | server | `{error:{code,message}}` everywhere | `lib/api.ts` | client api wrapper | no stack/secret leakage | T1 |
| 53 | Idempotent seed | ops | seed twice = no-op, counts printed | `scripts/seed.ts` | — | DB-name guard | T1 |
| 54 | Rate-limit-ish clamps | server | limit/page clamped, search ≤50 | pagination lib | — | limit=9999 → 50 | T2 |

All rows verified via unit tests + HTTP smoke (`scripts/smoke.mjs`) + manual curl cookie-jar pass.
