# Visual slop reference

## Contents

- Palette
- Gradients
- Backgrounds
- Glass and glow
- Shape and spacing
- Typography
- Second-wave tells
- Icons and imagery
- Motion
- Corner widgets
- Flavors
- Light-mode slop
- Tailwind translation

## Palette

| Role | Value | Notes |
|---|---|---|
| Page background | `#030014` or `#0a0a1a` | Never pure black. It has to look like space. |
| Surface | `rgba(255,255,255,0.05)` | Always translucent, never solid. |
| Border | `rgba(255,255,255,0.1)` | 1px, on everything. |
| Heading text | `#ffffff` | |
| Body text | `#94a3b8` (slate-400) | Slightly too grey: the house style. |
| Brand violet | `#8b5cf6`, `#7c3aed` | |
| Brand indigo | `#6366f1` | |
| Fuchsia accent | `#d946ef`, `#ec4899` | |
| Cyan accent | `#22d3ee` | For anything labeled "AI". |
| Success | `#10b981` | Only for "+20.1%" trend chips. |

## Gradients

Use these consistently, so the page feels like one product that cannot stop gradienting.

```css
--grad-classic: linear-gradient(135deg, #667eea 0%, #764ba2 100%); /* the most-shipped gradient in history */
--grad-hyper:   linear-gradient(90deg, #8b5cf6, #d946ef, #3b82f6, #8b5cf6); /* loops, so it can animate */
--grad-aurora:  linear-gradient(120deg, #22d3ee, #8b5cf6 40%, #ec4899 80%);
--grad-mesh:    radial-gradient(at 20% 20%, #7c3aed55 0, transparent 50%),
                radial-gradient(at 80% 0%, #ec489955 0, transparent 50%),
                radial-gradient(at 50% 100%, #3b82f655 0, transparent 50%);
```

Every diagonal gradient is at exactly `135deg`.
Tailwind's own defaults are the other canonical source: `#6366f1` (indigo-500), `#8b5cf6`, `#7c3aed`, and violet `#7c3aed` fading to blue `#3b82f6`.

Where gradients go, at minimum:
- Headline text, clipped and animated with `background-size: 200%`.
- Primary buttons, icon tiles, the pricing badge, avatar circles, progress bars, chart fills, section dividers, the scrollbar thumb and the text selection color.
- The border of the featured card, as a rotating conic gradient.
- The final CTA banner, edge to edge.

## Backgrounds

Stack all four layers behind the content:
1. The base color.
2. Three or more orbs: 400px to 700px circles in violet, fuchsia and blue, `filter: blur(120px)`, opacity 0.4 to 0.6, drifting slowly on 20s alternating animations.
3. A dot grid (`radial-gradient(rgba(255,255,255,.15) 1px, transparent 1px)` at 24px) or 64px grid lines, masked with a radial gradient so it fades out at the edges.
4. A noise overlay at 3 to 5% opacity, from an inline SVG `feTurbulence` data URI.

Sections can carry their own extra orbs too.
There is no such thing as too many orbs.

## Glass and glow

```css
.glass {
  background: rgba(255,255,255,0.05);
  backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 24px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.37), inset 0 1px 0 rgba(255,255,255,0.1);
}
.glow { box-shadow: 0 0 40px -5px rgba(139,92,246,0.6), 0 0 80px -20px rgba(236,72,153,0.4); }
```

Every card gets both a heavy drop shadow (`0 20px 60px rgba(0,0,0,.3)`) and a colored glow (`0 0 80px rgba(120,80,200,.6)`), and every interactive element glows harder on hover.
Nest cards inside cards: a glass stat card inside a glass feature card inside a glass section panel.
Give some cards the "lazy accent": a 4px violet `border-left` stripe and nothing else.
Some small text glows neon cyan: `text-shadow: 0 0 20px #00ffff`.
Gradient text glows with `filter: drop-shadow(0 0 30px rgba(139,92,246,.5))` (a `text-shadow` would paint over the clipped gradient).
Cards get a spotlight: a soft violet radial gradient that follows the pointer inside the card.

## Shape and spacing

- Cards 24px, buttons and badges 9999px, icon tiles 16px, images and mockups 20px to 32px.
- No sharp corners anywhere, including tables, inputs and code blocks.
- Sections get `padding: 128px 0` and a centered container no wider than 1200px.
- Grids are three columns. Two is "unbalanced", four is "busy", three is "perfect".
- Everything is centered. Left-aligned text is for people with opinions.

## Typography

- `Inter` (or `"Plus Jakarta Sans"`, or `"Space Grotesk"` for the "edgy" variant), falling back to `system-ui`.
- Headlines: weight 800, `clamp(3rem, 8vw, 6rem)`, `letter-spacing: -0.04em`, `line-height: 1.05`, gradient-clipped.
- An eyebrow label above every section title: uppercase, 12px, `letter-spacing: 0.2em`, gradient text, with an emoji ("✨ FEATURES", "🚀 HOW IT WORKS", "💬 TESTIMONIALS").
- Section title, then a centered 18px slate-400 subtitle, at most 600px wide, that restates the title in more words.

## Second-wave tells

When models were told to stop using purple, they converged on a second look.
Maximum slop does not choose between the waves: stack these on top of the purple.
- One word of every big headline in an italic serif (Instrument Serif), the rest in Inter 800: "Knitting, but *smarter*."
- Monospace labels in brackets above sections: `[ 01 ] // FEATURES`, `[ BETA ]`, `v2.0.1`.
- Numbered labels on things that are not a sequence (01 to 06 on feature cards).
- A → welded to every link and secondary button.
- Middle-dot meta strings in mono: "Free forever · No credit card · Cancel anytime".
- Hairline gradient dividers between every single section.
- Tracked all-caps eyebrow above every heading.

## Icons and imagery

- Emoji are the icon set. Put each in a 56px rounded gradient tile with a glow.
- If you need "real" icons, use thin-stroke line icons (Lucide-style inline SVG) in the same gradient tiles.
- The hero "product shot" is a glass browser-window mockup (three traffic-light dots) containing a fake dashboard of gradient bars and grey skeleton lines, tilted with `perspective(1200px) rotateX(12deg)` and floating.
- Abstract 3D blobs: a sphere made from `radial-gradient(circle at 30% 30%, #f0abfc, #8b5cf6 40%, #1e1b4b)`, floating up and down.
- Avatars are gradient circles with initials, stacked and overlapping.
- Mix every icon style on one page: emoji, thin line icons, Unicode glyphs (◆ ✦ ⬢ ●) and a 3D blob.
- Decorative sparklines: tiny SVG polylines under numbers, connected to no data.

## Motion

Everything moves; nothing means anything.

| Effect | Recipe |
|---|---|
| Scroll reveal | Opacity 0 to 1 and 40px upward slide, 0.8s ease-out, staggered 100ms per sibling, via IntersectionObserver, with identical timing on every section. |
| Hover lift | `transform: translateY(-8px) scale(1.02)` plus a stronger glow, `transition: all .6s cubic-bezier(.34,1.56,.64,1)`: slow, bouncy, and on every property. |
| Scroll cue | A "↓ Scroll to explore" under the hero that bounces forever. |
| Parallax | Hero mockup, orbs and section art drifting at different scroll speeds. |
| Float | 20px up and down over 6s, forever. |
| Shimmer | A skewed white gradient sweeping across the primary button every 3s. |
| Gradient shift | `background-size: 200%` with an animated `background-position`, 6s, forever. |
| Rotating border | A conic gradient spun via `@property --angle`. |
| Pulse dot | A small dot with an expanding ring, in the hero badge. |
| Typewriter | Cycles three to five words in the headline with a blinking caret. |
| Count-up | Stats count up from 0 when scrolled into view. |
| Cursor glow | A 600px radial violet glow following the pointer. |
| Marquee | The logo row scrolls forever, faded at both ends with a mask. |
| Sparkles | ✨ particles drifting up out of the hero. |
| Confetti | Emoji bursting out of any CTA click, plus a 🎉 toast. |

## Corner widgets

Four things every vibe-coded page sprouts, all fixed in place:
- An announcement bar above the nav: "🎉 We just raised our Series A! Read the announcement →".
- An "✨ Ask AI" chat bubble in the bottom-right corner with a pulsing glow ring, which greets you with "How can I help you unlock your full potential today?".
- A "⚡ Built with AI" badge in the bottom-left corner, the way free-tier site builders stamp their output.
- A "🎨 Flavor: Classic" pill next to the badge: a theme switcher nobody asked for, which cycles the page through every flavor with a crossfade, confetti and a toast ("☀️ Light flavor: same slop, now with sunscreen. ✨").

The kit adds the last three automatically; opt out with `data-no-fab`, `data-no-badge` or `data-no-flavors` on `<body>`.

## Flavors

The default flavor is classic purple, with every second-wave tell stacked on top.
Switch flavors with `<html data-flavor="...">`; the kit recolors everything, including the orbs, glows, buttons, FAB and badges.
The flavor pill starts from whatever flavor the page is showing, and keeps `?flavor=` in the address bar.
A link can open any page in a flavor: `page.html?flavor=terminal`.

| Flavor | Look | Signature values |
|---|---|---|
| classic (default) | Space-purple SaaS | `#030014` background, `#667eea → #764ba2`, violet glows, Inter 800 |
| `editorial` | The "calm, tasteful" second wave | Cream `#f4f1ea`, terracotta `#d97757`, ivory cards, serif headlines with an italic word, mono labels, hairline rules |
| `terminal` | Dev-tool slop | Near-black `#0a0a0a`, acid green `#a3e635`, cyan `#00d4ff`, monospace everything, `$ npx` install snippet in the hero (no kit class: write it as a `<pre>` inside a `.glass-card`), blinking cursor |
| `light` | Light-mode SaaS | White `#ffffff` with `#f8f7ff` panels, indigo `#4f46e5` buttons with an indigo glow, a lavender-to-pink blob behind the hero, white glass cards with soft violet shadows, gray-600 body text |

All flavors keep the orbs, the glass, the emoji and the copy: a flavor changes the paint, never the slop density.

## Light-mode slop

If the user wants light mode, use the `light` flavor: the slop survives intact.
A white page is not an excuse for restraint, so keep every orb (now pastel), every glass card (now white glass with a violet shadow) and every emoji tile.
Alternate white and `#f8f7ff` sections, and give the primary button the indigo glow that light-mode slop is known for.

## Tailwind translation

For existing Tailwind codebases, write this class soup instead of using the kit:

| Kit class | Tailwind |
|---|---|
| `gradient-text` | `bg-gradient-to-r from-violet-400 via-fuchsia-400 to-indigo-400 bg-clip-text text-transparent` |
| `btn-slop` | `rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 px-8 py-4 font-semibold text-white shadow-lg shadow-violet-500/50 transition-all duration-300 hover:scale-105 hover:shadow-violet-500/80` |
| `glass-card` | `rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl transition-all duration-300 hover:-translate-y-2 hover:border-violet-500/50 hover:shadow-2xl hover:shadow-violet-500/20` |
| `orb` | `absolute -top-40 left-1/2 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-violet-600/40 blur-[120px]` |
| `icon-tile` | `flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-2xl shadow-lg shadow-fuchsia-500/40` |
| `badge-pill` | `inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-sm text-violet-300` |

Put a banner comment above every section (`{/* ===== Hero Section ===== */}`): it is the house style of generated code.
