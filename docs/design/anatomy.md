# Weave — Anatomy Map (Threads web-inspired, fictional brand)

Reference studied: Threads web desktop (center-column social feed). Recreated with
original CSS-var tokens, fictional name/logo ("Weave" wordmark + simple woven-knot
SVG mark drawn from primitives), fictional people/data. No copied assets.

## Layout (desktop ≥1024px)

- **Left icon rail** (~76px wide, fixed): logo mark top-center; vertical icon stack
  (Home, Search, Compose, Activity, Profile) centered; bottom: theme toggle +
  avatar menu. Icons 26px, stroke 1.8, rounded caps. Active icon filled.
- **Center column** (max-width 630px, bordered left/right 1px subtle): owns scroll.
  Header row: feed tabs ("For you" / "Following") centered, underline indicator.
  Composer card at top (avatar + textarea + Post button). Post rows separated by
  1px hairlines.
- **Right panel** (~340px, fixed, hidden <1100px): "Suggested for you" user rows,
  "Trending topics" list, footer micro-links. Panel itself does not scroll with feed.
- **Post row anatomy**: 40px avatar left; name (600) + handle (muted) + time (muted)
  on line 1; body 15px/1.45; optional quote card (bordered, radius 12); action bar
  (like/reply/repost/share icons 18px + counts, muted → accent on active).
  Reply rows indent with a vertical connector line under the avatar (Threads'
  signature thread line), 1px, border-subtle.
- **Composer modal**: centered dialog, radius 16, shadow level 2, backdrop dim.
- **Profile header**: 88px avatar right-aligned name block, bio, link, follower
  counts row, Follow/Edit button (pill, black on light / white on dark).
- **Activity view**: rows with small avatar stack + verb text + snippet.

## Typography

System sans stack (`-apple-system, "Segoe UI", Roboto, Helvetica, Arial`).
Scale: 12 (micro) / 13 (meta) / 14 (secondary) / 15 (body) / 17 (composer) /
20 (view titles) / 24 (profile name). Weights 400/500/600/700. Letter-spacing
0 on body; view titles 600.

## Color tokens (light default, dark via `[data-theme=dark]`)

Light: bg-app #ffffff, bg-hover #f5f5f5, text-primary #0f1419-ish neutral
(#101010), text-secondary #606770, border-subtle #e6e6e6, accent #000000
(buttons invert), danger #e0245e-ish → use neutral red #d92d20.
Dark: bg-app #101010, bg-panel #1c1c1c, text-primary #f5f5f5, border #2a2a2a.
Separation via hairline borders + lightness steps, shadows only on menus/modals.

## Radii / spacing

4px base scale (4/8/12/16/20/24/32). Radii: pills 999, cards 12, modals 16,
inputs 10, avatars full. Post row padding 16px vertical / 20px horizontal.

## Motion

120–180ms ease-out on opacity/background/transform. Icon press: scale 0.92.
Like burst: quick scale pulse. `prefers-reduced-motion` collapses to fade.

## Responsive

- ≥1100px: rail + center + right panel.
- 768–1099px: rail + center (right panel hidden).
- <768px: single column; rail becomes bottom bar (Home/Search/Compose/Activity/
  Profile), 56px, touch targets ≥44px. Header tabs sticky.

## Icons

Inline SVG set in `components/icons.tsx`: home, search, compose (pen-square),
activity (heart/bell), profile (person), like (heart outline/filled), reply
(bubble), repost (repeat arrows), share (paper plane), more (dots), close (x),
check, chevron-down, eye, eye-off, image, sparkles (insights), layers (drafts),
tree (conversation tree), shield (moderation), sun/moon. 24px grid, stroke 1.8,
`currentColor`. No emoji as UI icons (emoji only inside fictional post text).
