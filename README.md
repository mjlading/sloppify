# sloppify ✨

**[▶ See the live demo: KnitFlow AI, knitting but smarter](https://mjlading.github.io/sloppify/)**

A Claude skill that builds the sloppiest AI-generated design possible, remakes any existing website as slop, and scores how sloppy any real website is.

| Classic | Editorial |
|---|---|
| [![The KnitFlow AI example page in the classic flavor: space-purple background, gradient headline, glowing orbs](docs/flavor-classic.webp)](https://mjlading.github.io/sloppify/?flavor=classic) | [![The same page in the editorial flavor: cream background, terracotta accents, serif headline](docs/flavor-editorial.webp)](https://mjlading.github.io/sloppify/?flavor=editorial) |
| **Terminal** | **Light** |
| [![The same page in the terminal flavor: near-black background, acid-green accents, monospace text](docs/flavor-terminal.webp)](https://mjlading.github.io/sloppify/?flavor=terminal) | [![The same page in the light flavor: white background, indigo buttons, pastel blobs](docs/flavor-light.webp)](https://mjlading.github.io/sloppify/?flavor=light) |

Purple gradients, glassmorphism, glowing orbs, sparkle emoji, "10K+ happy users" and a five-star quote from Sarah Johnson, CEO at TechCorp.
sloppify turns every tell up to 11 and stacks them all on one page that still renders flawlessly.

## Install

In Claude Code:

```
/plugin marketplace add mjlading/sloppify
/plugin install sloppify@sloppify
```

Or copy `skills/sloppify` into `~/.claude/skills/`.
On claude.ai, zip that folder and upload it under Customize → Skills, with code execution on.

## Use

```
Make an AI slop landing page for my grandma's book club
Sloppify a pricing page for a todo app, terminal flavor
Make the sloppiest possible README for a CLI that renames files
/sloppify stripe.com
/sloppify stripe.com 40%
Use sloppify to score stripe.com
```

You get one self-contained HTML file, presented in character, and every reply ends with its slop score.

Give it a domain or URL and it remakes that site's first page as slop: same name, same product, same sections, every tell turned up, with the before and after score.
Ask it to score a site instead and you get an honest audit.

By default it aims for 50% slop or more and stops as soon as it gets there.
Name a number ("40% slop") to get about that much, or ask for maximum slop to push every check to 100%.

## Flavors

| Flavor | Look | Ask for |
|---|---|---|
| **Classic** | Space-purple SaaS | anything |
| **Editorial** | Cream, terracotta, one italic serif word | "tasteful", "premium" |
| **Terminal** | Near-black, acid green, monospace | dev tools, "for hackers" |
| **Light** | White, indigo glow, pastel blobs | "light mode", "minimal" |

Every page also gets a 🎨 Flavor pill that cycles through all four live.

## The slop score

Up to 48 checks for visual, layout, motion and copy tells, from gradient headline text to "In today's fast-paced digital landscape".
Audits show the evidence:

```
🔍 Slop audit for docs/index.html (kind: landing)

VISUAL
  🚩 Gradient text.............   26 / 6   "gradient-text" "eyebrow" "step-num" "stat-number"
  🚩 Blurred orbs..............   19 / 4   "orb"
  ...

🧪 Slop score: 100% · ✨ MAXIMUM SLOP ✨ (48 of 48 tells in full, 0 traces)
```

| Page (December 2026) | Score |
|---|---|
| example.com | 0% |
| Hacker News | 2% |
| gov.uk | 9% |
| Linear, Stripe, Cursor, Vercel | 18-31% |
| [KnitFlow demo](https://mjlading.github.io/sloppify/) | 100% |

Verdicts run from 🧍 SUSPICIOUSLY HUMAN through 🧂 A DASH OF SLOP, 🥣 SLOPPY and 🤖 CERTIFIED SLOP to ✨ MAXIMUM SLOP ✨.
The score measures resemblance to the generic AI look, not quality: people invented every one of these tells.

Run it without Claude (Node.js 18+, no dependencies):

```
node skills/sloppify/scripts/slop-score.mjs stripe.com --audit
```

It takes a domain, URL or local file.
For pages that render with JavaScript, save the page from your browser and score the file.

`node skills/sloppify/scripts/grab-page.mjs stripe.com` prints the outline a remake starts from: name, nav, headings with their text, calls to action and footer.

## Guardrails

Readable text and respect for `prefers-reduced-motion`.
The copy checks draw on Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing).

## License

[MIT](LICENSE)
