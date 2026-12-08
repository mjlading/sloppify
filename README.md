# sloppify ✨

**[▶ See the live demo: KnitFlow AI, knitting but smarter](https://mjlading.github.io/sloppify/)**

A Claude skill that makes the most exaggerated AI-slop designs possible, and scores how sloppy any website is.
The demo above is a page it made.

| Classic | Editorial |
|---|---|
| [![The KnitFlow AI example page in the classic flavor: space-purple background, gradient headline, glowing orbs](docs/flavor-classic.webp)](https://mjlading.github.io/sloppify/?flavor=classic) | [![The same page in the editorial flavor: cream background, terracotta accents, serif headline](docs/flavor-editorial.webp)](https://mjlading.github.io/sloppify/?flavor=editorial) |
| **Terminal** | **Light** |
| [![The same page in the terminal flavor: near-black background, acid-green accents, monospace text](docs/flavor-terminal.webp)](https://mjlading.github.io/sloppify/?flavor=terminal) | [![The same page in the light flavor: white background, indigo buttons, pastel blobs](docs/flavor-light.webp)](https://mjlading.github.io/sloppify/?flavor=light) |

Click a screenshot to open that flavor live, then try the 🎨 Flavor pill in the corner.

Unreviewed AI output converges on one look: purple gradients, glassmorphism, glowing blurred orbs, sparkle emoji as icons, "10K+ happy users", five-star testimonials from Sarah Johnson (CEO at TechCorp), and copy that says nothing.
It is glossy, confident, technically competent and completely generic.

sloppify does two things with that look:
- **Build:** it takes every tell, turns each one up to 11, and stacks all of them in one page that still renders flawlessly.
  The comedy comes from a page that fully believes it is revolutionizing the knitting industry.
- **Audit:** it measures how much of that look any real website, page or README has, and shows the evidence.

## Install

### Claude Code (plugin)

In a Claude Code session:

```
/plugin marketplace add mjlading/sloppify
/plugin install sloppify@sloppify
```

Or from a terminal:

```
claude plugin marketplace add mjlading/sloppify
claude plugin install sloppify@sloppify
```

### Claude Code (by hand)

Copy the `skills/sloppify` folder into `~/.claude/skills/`.

### Claude apps

Zip the `skills/sloppify` folder and upload it on claude.ai under Customize → Skills.
Code execution has to be on.
Scoring a live website needs network access from code execution, which the apps may not allow; building pages and scoring files work either way.

## Usage

Just ask.
The skill triggers on anything about AI slop, even if you never say "slop".

```
Make an AI slop landing page for my grandma's book club
Sloppify a pricing page for a todo app, terminal flavor
Make the sloppiest possible README for a CLI that renames files
Use sloppify to score stripe.com
How sloppy is my landing page? (attach or point to the file)
```

A build gives you one self-contained HTML file, delivered in character ("Certainly! 🚀 I've created a stunning, modern, and fully responsive..."), and every reply ends with the slop score.

## Flavors

Slop comes in waves, and you get to pick one.
Name a flavor or describe a look; with no hint you get classic.

| Flavor | Look | Ask for it with |
|---|---|---|
| **Classic** | Space-purple SaaS with every tell stacked on top | anything |
| **Editorial** | Cream, terracotta and one italic serif word: the "tasteful" second wave | "tasteful", "premium", "make it look less AI" |
| **Terminal** | Near-black, acid green, monospace everything | developer tools, CLIs, "for hackers" |
| **Light** | White, indigo buttons with an indigo glow, pastel blobs | "light mode", "clean", "minimal" |

Every page also gets a 🎨 Flavor pill in the corner that cycles through all four live, with a crossfade, confetti and a toast.
A flavor changes the paint, never the slop density.

## The slop score

The scorer runs up to 48 checks in four groups (visual, structure, motion and copy), picked for the kind of artifact: landing page, dashboard, deck, email, app screen, README or logo.
Each check counts one tell, such as gradient-clipped headline text, blurred orbs, fake round-number stats, "In today's fast-paced digital landscape", or Title Case On Every Heading.
The score is the average progress of all checks toward their targets, so it moves even when a check is only partly met.

| Score | Verdict |
|---|---|
| every check at its target | ✨ MAXIMUM SLOP ✨ |
| 75% or more | 🤖 CERTIFIED SLOP |
| 50% or more | 🥣 SLOPPY |
| 25% or more | 🧂 A DASH OF SLOP |
| below 25% | 🧍 SUSPICIOUSLY HUMAN |

When auditing, each tell is marked 🚩 (full slop), 🟡 (a trace) or ⚪ (clean), with quoted matches as evidence:

```
🔍 Slop audit for docs/index.html (kind: landing)

VISUAL
  🚩 Gradient text.............   26 / 6   "gradient-text" "eyebrow" "step-num" "stat-number"
  🚩 Blurred orbs..............   19 / 4   "orb"
  🚩 Big radii.................   16 / 5   "border-radius: 9999px" "border-radius: 16px" "border-radius: 20px" "border-radius: 32px"
  ...

🧪 Slop score: 100% · ✨ MAXIMUM SLOP ✨ (48 of 48 tells in full, 0 traces)
```

As a rough calibration from December 2026: example.com scored 0%, Hacker News 2%, gov.uk 9%, polished developer-tool sites such as Linear, Stripe, Cursor and Vercel 18% to 31%, and the [KnitFlow demo](https://mjlading.github.io/sloppify/) 100%.
The score measures resemblance to the generic AI look, not quality or authorship: people invented every one of these tells, and a page can score high and still be good.

### Running the scorer on its own

It needs only Node.js 18 or newer, with no dependencies.

```
node skills/sloppify/scripts/slop-score.mjs stripe.com --audit
node skills/sloppify/scripts/slop-score.mjs path/to/page.html --audit
node skills/sloppify/scripts/slop-score.mjs README.md --audit
```

It takes a bare domain, a URL or a local file, and reads linked stylesheets too.
Pass `--kind landing|dashboard|deck|email|app|readme|logo` when it guesses the kind wrong, and leave out `--audit` to get build hints for every missed check.
For pages that render with JavaScript, or sites that refuse scripts, save the page from your browser ("Save as: Webpage, Complete") and score the saved file.

## What's inside

```
skills/sloppify/
├── SKILL.md                  the workflow, flavors, audit steps and checklist
├── references/
│   ├── visual.md             palette, gradients, glass, orbs, motion, flavors, Tailwind translation
│   ├── copy.md               the lexicon, sentence patterns, puffery, headlines, delivery message
│   └── layouts.md            blueprints for landing pages, dashboards, decks, READMEs, emails and more
├── assets/
│   ├── slop-kit.css          the slop design system, with four flavors
│   └── slop-kit.js           scroll reveals, typewriter, count-ups, confetti, the Ask AI bubble, the flavor pill
└── scripts/
    ├── inline-kit.mjs        inlines the kit so a page ships as one file
    └── slop-score.mjs        the slop scorer
docs/index.html               the KnitFlow demo, a finished page at 100% (served by GitHub Pages)
```

## Guardrails

- Only invented companies, products and people: no real logos, names or photos, and nothing styled to pass as a real organization's page.
- Slop has bad taste, not bad contrast: text stays readable.
- Every page respects `prefers-reduced-motion`.

The copy checks draw on Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) guide.

## License

[MIT](LICENSE)
