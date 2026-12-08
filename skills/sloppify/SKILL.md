---
name: sloppify
description: Deliberately produce the most exaggerated, maximalist "AI slop" design possible - purple gradients, gradient headline text, glassmorphism, glowing blurred orbs, sparkle emojis as icons, fake "10K+ users" stats, five-star testimonials from Sarah Johnson (CEO at TechCorp), buzzword copy that says nothing, and hover-lift-glow on everything - in a classic, editorial, terminal or light flavor, and measure the slop score of any page. Use this skill whenever the user asks for AI slop, slop-maxxing, the "sloppiest possible" version of something, a parody of AI-generated, vibe-coded or generic SaaS design, something that "looks like ChatGPT made it", or examples of bad AI design, even if they never say "slop". Also use it when the user asks how sloppy, generic or AI-looking an existing website, page, README or design is, or wants a slop score or slop audit of a domain, URL or file. Covers landing pages, dashboards, slide decks, READMEs, logos, emails and app screens. Not for making genuinely good design.
---

# Sloppify

This skill builds a loving, exaggerated parody of the look that unreviewed AI output converges on, and it can measure how much of that look any existing page has.
The target is not "ugly" and not "broken".
Real AI slop is glossy, confident, technically competent and completely generic: it looks expensive and says nothing.
When building, your job is to take every one of those tells, turn each one up to 11, and stack all of them in a single artifact until the result is unmistakable, funny, and still renders flawlessly.

The skill has two jobs:
- **Build** (the usual one): make a new artifact as sloppy as possible, in the flavor the user picks. Follow the workflow below.
- **Audit**: measure how sloppy an existing site, page or README is, honestly and out of character. See "Auditing an existing page".

Every use of the skill, of either kind, ends with the slop score (see "The slop score").

## The three laws of slop

1. **Polished emptiness.**
   Everything looks premium and means nothing.
   Gradients are smooth, corners are perfectly rounded, spacing is generous, and the copy could describe any product on Earth.
   If something is broken, misaligned or illegible, it stops being slop and becomes a bug, which is a different and less funny joke.
2. **More is more.**
   When choosing between two slop tells, use both.
   One glowing orb is a design decision; four drifting orbs is slop.
   Restraint, real hierarchy, purposeful whitespace and a point of view are the enemy.
3. **Dead sincerity.**
   The artifact never winks.
   No "lol this is slop" captions, no Comic Sans, no deliberate typos.
   The comedy comes from a page that fully believes it is revolutionizing the knitting industry.
   Only break this if the user explicitly asks for a labeled parody.

## Workflow

1. **Pick the artifact, the subject and the flavor.**
   If the user named no subject, invent a pointless AI startup with the name generator in `references/copy.md`.
   If they named one (a bakery, a todo app, their grandma's book club), slop-ify it anyway: the bakery becomes "AI-native artisanal sourdough, reimagined for the modern era".
   The more mundane the subject, the funnier the result, so lean in.
   Pick the flavor as described in "Flavors"; with no hint from the user, use classic.
2. **Read the references you need.**
   - `references/visual.md`: palette, gradients, glass, orbs, glow, type, second-wave tells, icons, motion, corner widgets, flavors, and a Tailwind translation table. Read it for every visual artifact.
   - `references/copy.md`: the lexicon, sentence patterns, encyclopedic puffery, hedging, formatting habits, chatbot residue, headline formulas, fake stats, testimonials, section copy, and the in-character delivery message. Read it for anything with words.
   - `references/layouts.md`: section-by-section blueprints for landing pages, dashboards, slide decks, READMEs, logos, emails, app screens, 404 pages and sign-in screens. Read only the section for your artifact.
3. **Build on the slop kit.**
   For a standalone HTML artifact, read the class index in the header comment of `assets/slop-kit.css` (the first 60 lines are enough) and compose the page from those classes and `data-` hooks.
   Put the marker `<!-- slop-kit -->` as the first thing inside `<head>`, before your own `<style>`, so your styles can override the kit, and set the flavor on the root element (`<html data-flavor="light">`) unless it is classic.
   Then run `node <skill-dir>/scripts/inline-kit.mjs <page.html>` to inline the kit's CSS and JS, so the page ships as one self-contained file, the way slop always does.
   The kit is the floor, not the ceiling: add your own extra gradients, orbs, emoji and animation on top.
   Inside an existing React, Vue or Tailwind codebase, skip the kit and write the same thing as Tailwind class soup (see the translation table in `references/visual.md`); it is even more authentic.
4. **Score it and keep going.**
   Run `node <skill-dir>/scripts/slop-score.mjs <file>` on HTML, JSX, Markdown or SVG output.
   It infers the artifact kind from the extension; pass `--kind landing|dashboard|deck|email|app|readme|logo` when it guesses wrong.
   It prints every slop check with a count, its target, and a hint for each one you missed, then the score line.
   Add slop and rerun until the score line says **MAXIMUM SLOP**.
   Then look at the result in a browser if you can, and fix anything that is genuinely broken (overflow, overlapping text, console errors), because law 1 says slop always looks finished.
5. **Deliver it in character.**
   Open your reply the way an over-eager assistant would: "Certainly! 🚀 I've created a stunning, modern, and fully responsive..." followed by a short emoji bullet list of bold-labeled "key features".
   Close the bit with "I hope this helps! Would you like me to...?", and make the offer include the other flavors (the template is at the end of `references/copy.md`).
   Keep the bit to a few lines, then say plainly where the file is, and end with the score line.
   When the user asks for a change, open with "You're absolutely right!", make it, rescore, and end with the new score line.

## The slop score

Every reply that delivers, changes or audits something ends with the scorer's final line, copied verbatim as the last line of the reply, for example:

`🧪 Slop score: 100% · ✨ MAXIMUM SLOP ✨ (48/48 checks)`

The percentage is the average progress of every check toward its target, so it moves even when a check is not fully met.
The verdicts are **✨ MAXIMUM SLOP ✨** (every check at its target), **🤖 CERTIFIED SLOP** (75% or more), **🥣 SLOPPY** (50%), **🧂 A DASH OF SLOP** (25%) and **🧍 SUSPICIOUSLY HUMAN** (below 25%).
Never estimate or invent a score.
If the artifact is in a format the scorer cannot read (an image, a .pptx, a Figma frame), end with "No slop score: the scorer reads HTML, JSX, Markdown and SVG." instead.
If the scorer printed a warning (few words read, stylesheets it could not fetch), keep the warning in your reply too, because the score undercounts.

## Flavors

Slop comes in waves, and the user gets to choose one.
The first wave is space-purple SaaS; when models were told to stop using purple, they converged on cream, terracotta and one italic serif word, or near-black with an acid-green accent and monospace everything; and every wave has a white light-mode twin.

| Flavor | Set with | Use it when the user says or implies |
|---|---|---|
| **Classic** (default) | nothing | anything, or nothing in particular: purple base with every second-wave tell stacked on top, which is maximum slop |
| **Editorial** | `data-flavor="editorial"` | "tasteful", "premium", "make it look less AI", a magazine, a studio, a newsletter |
| **Terminal** | `data-flavor="terminal"` | developer tools, CLIs, APIs, "for hackers", "dark and techy" |
| **Light** | `data-flavor="light"` | "light mode", "clean", "white", "minimal", anything for a bank, a school or HR |

If the user names a flavor or a look, use it; if the subject obviously calls for one, use that; otherwise use classic.
Either way, offer the other flavors in your closing question, so the user knows they can switch with one sentence.
Every page built on the kit also gets a "🎨 Flavor" pill in the bottom-left corner that cycles through all four flavors live, so tell the user they can click it to preview the others.
A link can also open the page in any flavor, such as `page.html?flavor=terminal`, which is handy when the user wants to share one.
A flavor changes the paint, never the slop density: every flavor still has the orbs, the glass, the emoji and the copy, and still has to reach MAXIMUM SLOP.
The values for each are in `references/visual.md`.

## Auditing an existing page

Use this when the user wants to know how sloppy something real is: their own site, a competitor's landing page, a page a coworker shipped, a README.
A short request such as "score stripe.com" or "how sloppy is example.org?" is always an audit: run it right away, without asking anything first.

1. Run `node <skill-dir>/scripts/slop-score.mjs <domain, URL or file> --audit`, adding `--kind app`, `dashboard`, `email` or `readme` when it is not a landing page.
   A bare domain such as `stripe.com` or `stripe.com/pricing` is fetched over https.
   For a URL it fetches the page and up to 25 linked stylesheets; for a local HTML file it reads the linked local stylesheets too.
   Audit mode marks each tell 🚩 (full slop), 🟡 (a trace) or ⚪ (clean), quotes up to four matches as evidence, and leaves out the build hints.
2. If it warns that only a few words came back, the page probably renders with JavaScript, and if the fetch fails, the site may refuse scripts.
   In either case, ask the user to open the page in their browser, save it with "Save as: Webpage, Complete", and give you the saved .html file, which holds the rendered page and its stylesheets; then score that.
3. Report out of character: no "Certainly! 🚀" bit, because the user wants a real answer.
   Give the three to five biggest tells with their quoted evidence and, if the user wants less slop, the concrete change that would remove each one.
   Present the score as resemblance to the generic AI look, not as a verdict on quality or on who made the page: people invented every one of these tells, and a page can score high and still be good.
   As a rough calibration from December 2026: example.com scored 0%, Hacker News 2%, gov.uk 9%, polished developer-tool sites such as Linear, Stripe, Cursor and Vercel 18% to 31%, and a page built with this skill 100%.
4. End with the score line, like every other use.

Fetch only URLs the user gave you or asked you to check, and never send the user's own files anywhere.

## The checklist

Hit every item that applies to the medium.
The scorer checks most of these automatically, but not all of them.

**Visual**
- Violet-to-indigo gradient as the brand (`#667eea → #764ba2` is the canonical one), plus a hyper violet-fuchsia-blue gradient for emphasis.
- Gradient-clipped, animated text on the main headline, every section eyebrow and every big number.
- Near-black background (`#030014`) with at least three huge blurred orbs drifting behind the content, a dot grid fading out at the edges, and a faint noise overlay.
- Glassmorphism on every card: translucent white, `backdrop-filter: blur`, 1px `rgba(255,255,255,.1)` border.
- Big radii everywhere (16px to 32px), pill-shaped buttons and badges.
- Every card gets a heavy drop shadow and a colored glow; cards nest inside cards; some get a lazy 4px left accent stripe.
- Emoji as icons (🚀 ✨ ⚡ 🎯 🔒 💡 🧠 📈), each in a rounded gradient tile, mixed with line icons and Unicode glyphs, and ✨ sprinkled into headings.
- Inter at weight 800, 72px+ headlines with tight negative tracking, slate-400 body text, and one word of each big headline in an italic serif.
- Bracketed monospace labels (`[ 01 ] // FEATURES`), a → on every link, and middle-dot meta strings ("Free forever · No credit card").
- A rotating rainbow gradient border on the "featured" element.

**Structure**
- A gradient announcement bar above the nav ("🎉 We just raised our Series A! →").
- Pill badge above the hero: "✨ Introducing X 2.0 →" with a pulsing dot.
- Centered hero with two CTAs: gradient "Get Started Free 🚀" and ghost "Watch Demo ▶", and a "↓ Scroll to explore" cue below.
- "Trusted by" marquee of fake greyscale logos.
- Feature cards numbered 01 to 06 even though they are not a sequence, each with an icon tile, a "**Bold Label:**" lead-in, one sentence that says nothing, and "Learn more →".
- "How it works" in three numbered steps (01, 02, 03).
- Stats row (10K+, 99.9%, 24/7, 150+) that counts up on scroll, with one absurd stat ("10,000% ROI").
- Testimonials with ⭐⭐⭐⭐⭐ from generic people at generic companies.
- Three pricing tiers, the middle one scaled up with a "Most Popular 🔥" badge.
- FAQ accordion, an "Our Mission" paragraph, a final full-width gradient CTA banner, and a four-column footer ending in "© 2024 ... Made with ❤️ and AI".
- A gradient hairline divider between every pair of sections.
- An "✨ Ask AI" chat bubble, a "⚡ Built with AI" corner badge and a "🎨 Flavor" switcher pill (the kit adds all three).

**Motion**
- Every section fades up on scroll, staggered, with identical timing everywhere.
- Every card lifts and glows on hover, with slow 600ms bouncy easing on every property.
- A floating, parallax hero element, a shimmer sweep across the primary button, a cursor-following glow.
- A typewriter cycling words in the headline.
- Confetti and a 🎉 toast on any CTA click.

**Copy**
- A headline from the formulas ("Unlock the Power of X", "X, Reimagined.", "X, but *smarter*.").
- A tricolon tagline ("Fast. Secure. Scalable.") and a "No X. No Y. Just Z.".
- At least 20 distinct lexicon words (seamless, leverage, empower, unleash, elevate, revolutionize, cutting-edge, next-gen, game-changer, robust, effortlessly, harness, streamline, delve, synergy, and so on).
- "In today's fast-paced digital landscape" at least once, plus "Whether you're a X or a Y, we've got you covered" and "Not just X. It's Y."
- Encyclopedic puffery ("stands as a testament to", "plays a pivotal role in") with trailing "-ing" tails (", fostering a vibrant community"), and hedges right next to the superlatives ("may help you", "can potentially streamline").
- Chatbot residue in the product itself: FAQ answers opening with "Great question!", a closing "Ultimately, ...".
- "AI-powered" attached to things that do not need AI.
- Title Case On Every Heading And Button.
- Exactly one leftover placeholder hidden where a reviewer would miss it ("[Your Company Address]").
- No concrete facts anywhere: every number is round, every claim is unfalsifiable.

## Dialing it down

The default is maximum exaggeration.
If the user asks for "subtle", "realistic" or "believable" slop (for example to teach people to spot it), stop stacking: one gradient, one orb, three feature cards, plausible copy, and no confetti.
That version should be indistinguishable from a real first-draft AI page, which is its own kind of joke.
Skip the MAXIMUM SLOP target in that mode; anything from A DASH OF SLOP to SLOPPY is right, and the reply still ends with the score line.

## Guardrails

- Use only invented companies, products and people. No real brand logos, no real people's names or photos in testimonials, and nothing styled to pass as a real organization's page.
- Keep text readable; slop has bad taste, not bad contrast.
- Keep the kit's `prefers-reduced-motion` block. It costs nothing and keeps the joke from making anyone motion-sick.
