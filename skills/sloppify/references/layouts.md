# Layout blueprints

Read only the section for the artifact you are building.

## Contents

- Landing page
- Dashboard
- Slide deck
- README
- Logo
- Email
- Mobile app screen
- 404 page
- Sign-in screen
- Anything else

## Landing page

The canonical stack, top to bottom, every section centered, with a `.divider` between every pair of sections:

0. **Announcement bar:** "🎉 We just raised our Series A! Read the announcement →" in a gradient strip.
1. **Sticky glass navbar:** gradient logo mark, four links (Features, Pricing, Testimonials, FAQ), a ghost "Log in" and a gradient "Get Started" pill.
2. **Hero:** pulsing badge pill, a mono label (`[ v2.0 ] // NOW IN BETA`), a headline that is gradient text and has one italic serif word and a typewriter word, subheadline, two CTAs, a mono meta line ("Free forever · No credit card · Cancel anytime"), a row of five overlapping initials avatars with "⭐⭐⭐⭐⭐ Loved by 10,000+ users", a floating, tilted, parallax glass browser mockup with a fake dashboard inside, and a "↓ Scroll to explore" cue that bounces forever. Put `data-sparkles` on the hero.
3. **Trusted by:** "Trusted by innovative teams worldwide" over a greyscale logo marquee.
4. **Features:** mono label, eyebrow, title, a subtitle that restates the title, then six glass cards numbered 01 to 06 (or a bento grid with one tile spanning two columns), each with an icon tile, a "**Bold Label:**" lead-in and a "Learn more →" link. Nest a small stat card inside at least one of them.
5. **How it works:** three numbered steps (01, 02, 03) on cards with a lazy left accent stripe.
6. **Stats:** four giant gradient numbers that count up.
7. **Product deep-dive:** alternating left/right rows, text on one side and a glowing glass mockup on the other, each with a `.check-list` (the kit draws the ✅).
8. **Testimonials:** three glass quote cards with stars, initials avatars and generic job titles.
9. **Pricing:** three tiers, the middle one scaled up with an animated gradient border and a "Most Popular 🔥" badge, and a "Save 20% 🎉" note.
10. **FAQ:** a five-item accordion in a narrow column, every answer opening with "Great question!" or "Absolutely!".
11. **Mission:** "Our Mission 🌍", a paragraph of encyclopedic puffery that "stands as a testament to" the product, closed by an "Ultimately, ..." recap.
12. **Final CTA:** an edge-to-edge gradient banner with orbs inside it, a big headline, one glowing button and "No credit card required ✨".
13. **Newsletter:** "Stay in the loop 📬" with an email input and a button.
14. **Footer:** logo and tagline, four link columns, emoji social icons, the one leftover placeholder ("📍 [Your Company Address]"), and the copyright line with "Made with ❤️ and AI".

The kit adds the "✨ Ask AI" chat bubble, the "⚡ Built with AI" badge and the "🎨 Flavor" pill on its own.

## Dashboard

- Left sidebar: gradient logo, emoji nav items (🏠 Dashboard, 📊 Analytics, 👥 Customers, ⚙️ Settings), and an "Upgrade to Pro ✨" gradient card at the bottom.
- Top bar: a search box with a ⌘K hint, a bell with a red dot, and a gradient avatar.
- Greeting: "Good morning, Alex! 👋" and "Here's what's happening with your projects today."
- Four KPI glass cards: Total Revenue $45,231.89 (+20.1% from last month), Subscriptions +2,350 (+180.1%), Sales +12,234 (+19%), Active Now +573 (+201 since last hour), each with a green trend chip and a sparkline.
- A big area chart with a violet gradient fill and a glowing line (inline SVG), plus a donut chart with a gradient ring.
- A "✨ AI Insights" card with three suggestions that start with "Consider..." and a "Generate Report" gradient button.
- A "Recent Activity" list with gradient avatars and relative timestamps ("2 min ago").
- Score it with `--kind dashboard`.

## Slide deck

One slide per viewport (`100vh` with scroll-snap), arrow-key navigation, gradient background and orbs on every slide:
1. Title: "Unlocking Synergies: The Future of {X}".
2. Agenda with an emoji per line.
3. "The Problem 😩": three pain points in red-tinted glass cards.
4. "The Solution 💡": the product name in giant gradient text.
5. Three-column features slide.
6. A giant stat slide ("10x 🚀").
7. A testimonial quote slide.
8. A Q1 to Q4 roadmap timeline with glowing dots.
9. "Thank You! 🙏 Questions?"

Score it with `--kind deck`.

## README

- A centered header: gradient logo SVG, project name, a tagline with ✨, and a row of at least six shields.io badges (build passing, license MIT, PRs welcome, version, stars, "made with love").
- A "📑 Table of Contents".
- An emoji on every heading: ✨ Features, 🚀 Quick Start, 📦 Installation, 🛠️ Tech Stack, 📖 Usage, 🗺️ Roadmap (with checkboxes), 🤝 Contributing, 📄 License, 💖 Acknowledgments, ⭐ Star History.
- Features as an emoji bullet list with bold lead-ins ("**⚡ Blazing Fast** - Built for speed from the ground up").
- "Made with ❤️ by the {Product} team" at the bottom, centered.

Score it with `--kind readme` (the default for `.md`).

## Logo

An inline SVG, 512x512:
- A rounded square or hexagon filled with the classic gradient, holding an abstract mark: a sparkle, a cluster of neural-network nodes, a brain made of circuit lines, or an infinity loop.
- An `feGaussianBlur` glow behind it and a glossy white highlight along the top edge.
- Optionally a wordmark in Inter 800 with a gradient fill and a sparkle where the dot of the "i" should be.

Score it with `--kind logo` (the default for `.svg`).

## Email

600px wide and centered:
a gradient hero banner with "🎉 Welcome to {Product}!", "We're thrilled to have you on board!", three "next steps" cards with emoji, one giant pill CTA ("Get Started 🚀"), a testimonial, and a footer with social emoji and "Made with ❤️".

Score it with `--kind email`.

## Mobile app screen

A 390x844 phone frame with rounded corners and a notch, centered on a gradient backdrop with orbs, showing the app's main screen doing its actual job, not an onboarding screen:
a dating app shows the swipe deck, a todo app the list, a weather app today's forecast, a fitness app the workout in progress.
Size the content to fit inside the phone, so nothing gets cut off, and build any deck of swipe cards with the kit's `.card-stack` (the last child is the top card), so the cards behind it never show through.
Make that core interaction work with a few lines of inline JavaScript (cards that swipe or fly off on ❌ and 💖, items that check off, tabs that switch), because a slop app that actually works is funnier than a picture of one.
Then dress it in every app tell: a "Hey Alex 👋" greeting, glass cards, gradient avatars, a "✨ AI match score: 98%" chip on everything, a full-width gradient button, toasts and confetti on every action, and a frosted bottom tab bar with emoji icons and a glowing active state.
The phone is the page: it sits in the first screenful with no marketing hero, headline or sections above or below it.
On a wide screen, float two or three glass badges beside the phone ("🔥 10K+ swipes today", "⭐ 4.9 App Store"), positioned relative to the phone so they stay fully on screen, and hide them on narrow screens.

Score it with `--kind app`.

## 404 page

"Oops! 🚀 Looks like you're lost in space", a 200px gradient "404" with a glow, a floating astronaut emoji, a twinkling star field, and a "Take me home" gradient button.

Score it with `--kind app`.

## Sign-in screen

A split screen: the left half is a gradient panel with orbs, the logo, a testimonial and "Join 10,000+ teams"; the right half is a glass card with "Welcome back 👋", inputs with a violet focus glow, a gradient "Sign in ✨" button, a "Continue with SSO" button, and "Don't have an account? Sign up for free".
It is a mockup: no form action.

Score it with `--kind app`.

## Anything else

Apply the same moves to the new medium: a violet gradient, a glow, emoji as icons, three of everything, a buzzword headline, a fake stat, and ✨.
A CLI tool prints a gradient ASCII banner, a spinner and "✨ Success! 🎉"; a chart gets a gradient fill and a "+20.1%" annotation; a business card gets glassmorphism.
