/* Copied from skills/sloppify by web/sync-site.mjs. Do not edit here. */
// The slop scorer's core: pure functions with no file or network access, shared by the
// command-line scripts, the web tool's Worker and the web tool's page.

export const KINDS = ["landing", "dashboard", "deck", "email", "app", "readme", "logo"];
export const HTML = ["landing", "dashboard", "deck", "email", "app"];

const ENTITIES = {
  rsquo: "'", lsquo: "'", apos: "'", ldquo: '"', rdquo: '"', quot: '"', copy: "©", rarr: "→", larr: "←",
  middot: "·", bull: "•", hellip: "…", mdash: String.fromCharCode(8212), ndash: String.fromCharCode(8211), nbsp: " ", amp: "&", lt: "<", gt: ">", star: "☆",
};
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);


const LEXICON = [
  "unlock", "unleash", "empower", "elevat", "leverag", "harness", "streamlin", "supercharg", "revolutio",
  "transform", "reimagin", "optimi", "amplif", "accelerat", "delve", "embark", "foster", "navigat", "redefin",
  "skyrocket", "seamless", "cutting[- ]edge", "next[- ]gen", "robust", "intuitive", "powerful", "innovat",
  "scalab", "game[- ]chang", "best-in-class", "world-class", "state-of-the-art", "effortless", "blazing",
  "enterprise-grade", "ai-powered", "ai-native", "holistic", "dynamic", "bespoke", "frictionless",
  "mission-critical", "unparalleled", "comprehensive", "actionable", "vibrant", "pivotal", "synerg",
  "ecosystem", "landscape", "journey", "paradigm", "tapestry", "realm", "solution", "workflow", "insight",
  "potential", "possibilit", "superpower", "magic", "testament", "lightning", "limitless", "unmatched",
].map((stem) => new RegExp(`\\b${stem}`, "i"));

const PHRASES = [
  /fast-paced/i, /digital landscape/i, /whether you'?re/i, /got you covered/i, /unlock the power/i,
  /supercharge your/i, /next[- ]level/i, /what (?:truly |really )?matters/i, /and so much more/i,
  /say goodbye to/i, /hello to/i, /not just an? /i, /join (?:thousands|\d[\d,]*\+?)/i, /no credit card required/i,
  /reimagined/i, /the future of/i, /speed of thought/i, /smarter,? not harder/i, /level up/i, /built (?:by|for) /i,
  /it'?s time to/i, /all-in-one/i, /watch the magic/i, /get started (?:for )?free/i, /in today'?s/i,
  /take your .{1,30} to/i, /cancel anytime/i, /trusted by/i, /less about .{1,40} more about/i,
  /\bno \w+\. no \w+\. just\b/i, /equally (?:crucial|important)/i, /\bultimately,/i, /our mission is/i,
  /welcome to/i, /scale without limits/i, /reimagine what'?s possible/i, /build the future/i,
];

const PUFFERY = [
  /stands? as a/i, /serves? as a/i, /testament to/i, /pivotal role/i, /underscores?/i, /indelible/i,
  /deeply rooted/i, /rich (?:cultural )?heritage/i, /\bboasts?\b/i, /focal point/i, /setting the stage/i,
  /marks? a (?:significant )?shift/i, /reflects? broader/i, /, (?:highlighting|showcasing|fostering|ensuring|underscoring|empowering|emphasizing)\b/i,
  /experts (?:agree|say)/i, /widely regarded/i, /industry leaders/i, /resonates? with/i, /valuable insights/i,
];

// Share of h1-h3 headings (3+ words) written in Title Case, as a percentage.
const titleCaseShare = (src) => {
  const heads = [...src.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/[^\p{L}\s'-]/gu, " ").trim().split(/\s+/))
    .filter((words) => words.length >= 3);
  if (!heads.length) return 0;
  const title = heads.filter((words) => words.filter((w) => w.length >= 4).every((w) => /^\p{Lu}/u.test(w)));
  return Math.round((title.length / heads.length) * 100);
};

// Emoji drawn as pictures, not text symbols such as © ™ ↗ that also count as pictographic.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\p{Variation_Selector}/gu;
// Slop accent colors, as used inside a shadow.
const GLOW_COLOR = String.raw`rgba?\(\s*(?:139,\s*92,\s*246|168,\s*85,\s*247|217,\s*70,\s*239|236,\s*72,\s*153|99,\s*102,\s*241|124,\s*58,\s*237|163,\s*230,\s*53|217,\s*119,\s*87|var\(--accent)|#(?:8b5cf6|a855f7|d946ef|ec4899|6366f1|7c3aed|a3e635)\b`;

const MOVING = ["landing", "dashboard", "deck", "app"];
const TEXTY = [...HTML, "readme"];

// The kind a file or URL path implies: readme for Markdown, logo for SVG, landing for everything else.
export const inferKind = (path) => {
  const ext = (path.match(/\.[a-z0-9]+$/i)?.[0] ?? "").toLowerCase();
  return [".md", ".mdx", ".markdown"].includes(ext) ? "readme" : ext === ".svg" ? "logo" : "landing";
};

// Up to 25 stylesheet hrefs a page links to, as written in the page.
export const stylesheetHrefs = (html) =>
  [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((tag) => /\brel=["']?[^"'>]*stylesheet/i.test(tag))
    .map((tag) => (tag.match(/\bhref=["']([^"']+)["']/i) || [])[1])
    .filter(Boolean)
    .slice(0, 25);

// "--target 60" means within 5 points of 60%, "60+" means 60% or more, and 100 means every check.
export const parseGoal = (value) => {
  const m = String(value).trim().match(/^(\d{1,3})%?(\+?)$/);
  if (!m || Number(m[1]) > 100) throw new Error(`Unknown target "${value}". Use a percentage such as 60 or 50+.`);
  return { pct: Number(m[1]), atLeast: m[2] === "+" || Number(m[1]) === 100 };
};

export const LADDER = [
  { at: 100, name: "✨ MAXIMUM SLOP ✨", note: "Ship it to Product Hunt. 🚀" },
  { at: 75, name: "🤖 CERTIFIED SLOP", note: "Indistinguishable from a vibe-coded launch page." },
  { at: 50, name: "🥣 SLOPPY", note: "The gradients are winning." },
  { at: 25, name: "🧂 A DASH OF SLOP", note: "A few tells, but a human was clearly involved." },
  { at: 0, name: "🧍 SUSPICIOUSLY HUMAN", note: "Did you even use a gradient?" },
];

// Score one page. html is the page itself, linkedCss the text of its linked stylesheets, fetched whether it
// came from the web or a saved file (where text can hide behind JavaScript), goal a parseGoal() result.
export function scorePage({ html, linkedCss = [], kind = "landing", audit = false, goal, fetched = false }) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown kind "${kind}". Use one of: ${KINDS.join(", ")}`);
  const full = linkedCss.length ? `${html}\n<style data-linked-css>\n${linkedCss.join("\n")}\n</style>` : html;
  // Meta tags are for machines, not readers: a generator string like "v.TODO" is not a leftover placeholder.
  const authored = full
    .replace(/<meta\b[^>]*>/gi, "")
    .replace(/<style data-slop-kit>[\s\S]*?<\/style>/g, "")
    .replace(/<script data-slop-kit>[\s\S]*?<\/script>/g, "");

  // The words a visitor reads: no CSS, scripts, comments or tags, plus text-bearing attributes.
  const copy = (() => {
    if (kind === "readme") return decode(authored.replace(/<!--[\s\S]*?-->/g, " "));
    const attrs = [...authored.matchAll(/\b(?:data-typewriter|data-toast|placeholder|alt|title|aria-label)=(?:"([^"]*)"|'([^']*)')/g)]
      .map((m) => m[1] ?? m[2])
      .join(" ");
    const text = authored
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ");
    return decode(`${text} ${attrs}`);
  })();
  const words = copy.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;

  const checks = [
    // ===== Visual =====
    {
      group: "Visual", label: "Slop palette", kinds: [...HTML, "logo"], src: "full", min: { logo: 2, default: 10 },
      re: /#(?:667eea|764ba2|8b5cf6|7c3aed|6d28d9|a855f7|9333ea|6366f1|4f46e5|d946ef|c026d3|ec4899|a78bfa|c4b5fd|f0abfc|d97757|f4f1ea|a3e635|00d4ff|39ff14|00ffff)\b|\b(?:bg|text|from|via|to|border|ring|shadow|fill|stroke|outline|decoration|divide)-(?:violet|purple|indigo|fuchsia)-\d{2,3}\b|rgba?\(\s*(?:139,\s*92,\s*246|99,\s*102,\s*241|168,\s*85,\s*247|217,\s*70,\s*239|236,\s*72,\s*153|124,\s*58,\s*237|217,\s*119,\s*87|163,\s*230,\s*53|var\(--accent)/gi,
      hint: "Make it more purple: violet-to-indigo everything, fuchsia accents, violet glows.",
    },
    {
      group: "Visual", label: "Gradients", kinds: [...HTML, "logo"], src: "full", min: { logo: 2, default: 12 },
      re: /(?:linear|radial|conic)-gradient\(|<(?:linear|radial)Gradient\b|bg-gradient-to-[a-z]+|bg-(?:linear|radial|conic)(?:-to-[a-z]+|-\d+|\b)|var\(--grad-/gi,
      hint: "Gradient-fill the buttons, icon tiles, avatars, borders, dividers, chart fills and the CTA banner.",
    },
    {
      group: "Visual", label: "Gradient text", kinds: HTML, src: "authored", min: { landing: 6, deck: 4, default: 2 },
      re: /gradient-text|\beyebrow\b|step-num|stat-number|bg-clip-text|background-clip:\s*text/gi,
      hint: "Gradient-clip the headline, every section eyebrow and every big number.",
    },
    {
      group: "Visual", label: "Glassmorphism", kinds: MOVING, src: "authored", min: { landing: 8, default: 4 },
      re: /glass-|glassmorph|backdrop-filter|backdrop-blur/gi,
      hint: "Every card, the navbar and every panel should be frosted glass.",
    },
    {
      group: "Visual", label: "Blurred orbs", kinds: MOVING, src: "authored", min: { landing: 4, default: 3 },
      re: /\borb\b|blur\(\s*(?:[4-9]\d|\d{3,})px\s*\)|blur-\[\d{2,}px\]|blur-3xl/gi,
      hint: "More giant blurred orbs: behind the hero, inside the CTA banner, behind the pricing.",
    },
    {
      group: "Visual", label: "Colored glow", kinds: [...HTML, "logo"], src: "full", min: { logo: 1, default: 4 },
      // A glow is a blurred shadow (2+ digit blur radius) in a slop color, not a focus ring or a grey drop shadow.
      re: new RegExp(
        String.raw`box-shadow:[^;{}]*?[1-9]\d+px\s+(?:-?\d+px\s+)?(?:${GLOW_COLOR})|shadow-(?:violet|purple|indigo|fuchsia|pink)-\d|drop-shadow\([^)]*?(?:${GLOW_COLOR})|var\(--glow` +
          (kind === "logo" ? "|feGaussianBlur" : ""),
        "gi",
      ),
      hint: "Give the buttons, cards, icons and big numbers a violet glow.",
    },
    {
      group: "Visual", label: "Big radii", kinds: [...HTML, "logo"], src: "full", min: { logo: 1, default: 5 },
      re: /border-radius:\s*(?:1[6-9]|[2-9]\d|\d{3,})px|rounded-(?:2xl|3xl|full)\b|\brx="[1-9]\d+"/gi,
      hint: "Round everything: 24px cards, pill buttons, 16px icon tiles.",
    },
    {
      group: "Visual", label: "Emoji", kinds: TEXTY, src: "copy", min: { landing: 40, readme: 25, deck: 20, default: 15 },
      re: EMOJI,
      hint: "Emoji as icons, emoji in headings, emoji in buttons, emoji in the footer.",
    },
    {
      group: "Visual", label: "Sparkles", kinds: TEXTY, src: "copy", min: { landing: 8, default: 4 },
      re: /✨/gu,
      hint: "Sprinkle ✨ into the badge, headings, buttons, pricing and footer.",
    },
    {
      group: "Visual", label: "Emoji icon tiles", kinds: MOVING, src: "authored", min: { default: 3 },
      re: /icon-tile|class(?:Name)?="[^"]*\brounded-(?:xl|2xl)\b[^"]*\bbg-(?:gradient|linear)-to/gi,
      hint: "Put an emoji in a gradient tile at the top of every card.",
    },
    {
      group: "Visual", label: "Italic serif accent", kinds: ["landing", "deck"], src: "authored", min: 1,
      re: /serif-accent|\bfont-serif\b|Instrument Serif|Playfair Display/gi,
      hint: "Set one word of each big headline in an italic serif (.serif-accent).",
    },
    {
      group: "Visual", label: "Mono labels", kinds: MOVING, src: "authored", min: { landing: 3, default: 1 },
      re: /mono-label|class="[^"]*\bmeta\b|\bfont-mono\b|\[\s*0\d\s*\]\s*\/\//gi,
      hint: 'Add bracketed mono labels ("[ 01 ] // FEATURES") and mono meta strings.',
    },
    {
      group: "Visual", label: "Lazy accent stripes", kinds: ["landing", "dashboard"], src: "authored", min: 2,
      re: /accent-stripe|border-left:\s*[3-9]px|border-l-4/gi,
      hint: "Give some cards a 4px left accent stripe (.accent-stripe).",
    },
    {
      group: "Visual", label: "Section dividers", kinds: ["landing"], src: "authored", min: 5,
      re: /class="divider"|<hr\b/gi,
      hint: "Put a gradient .divider between every pair of sections.",
    },
    {
      group: "Visual", label: "Void dark canvas", kinds: HTML, src: "full", min: 1,
      re: /#(?:030014|09090b|0a0a0f|0a0a0a|030712|020617|0b0b0f|0c0a09)\b|\bbg-(?:slate|zinc|neutral|gray|stone)-950\b/gi,
      hint: "Use a void-black dark-mode canvas (#030014, #09090b, bg-zinc-950, bg-slate-950).",
    },

    // ===== Structure =====
    {
      group: "Structure", label: "Announcement bar", kinds: ["landing"], src: "authored", min: 1,
      re: /announce-bar|Series [A-C]\b|just raised/gi,
      hint: 'Add "🎉 We just raised our Series A! →" in an .announce-bar above the nav.',
    },
    {
      group: "Structure", label: "Bouncing scroll cue", kinds: ["landing"], src: "authored", min: 1,
      re: /scroll-cue|Scroll to explore|animate-bounce/gi,
      hint: 'Add a "↓ Scroll to explore" .scroll-cue under the hero.',
    },
    {
      group: "Structure", label: "Arrows on links", kinds: TEXTY, src: "authored", min: { landing: 8, default: 3 },
      re: /→|&rarr;|arrow-link/g,
      hint: 'Weld a → to every link and secondary button: "Learn more →".',
    },
    {
      group: "Structure", label: "Middle-dot meta strings", kinds: ["landing", "email", "deck"], src: "copy", min: { landing: 2, default: 1 },
      re: /\S\s·\s\S/g,
      hint: 'Add meta strings like "Free forever · No credit card · Cancel anytime".',
    },
    {
      group: "Structure", label: "One leftover placeholder", kinds: ["landing", "readme"], src: "authored", min: 1, max: 1,
      re: /\[(?:[Yy]our|YOUR|Insert|INSERT|Add|ADD)\b[^\]]*\]|[Ll]orem ipsum|\bTODO\b|INSERT_[A-Z_]+|alt="image"/g,
      hint: 'Hide exactly one leftover placeholder, like "[Your Company Address]" in the footer.',
    },
    {
      group: "Structure", label: "Hero badge pill", kinds: ["landing"], src: "copy", min: 1,
      re: /Introducing|Announcing|Now with AI|\bv\d+\.0\b|\bNEW\b|\bNew!/g,
      hint: 'Add "✨ Introducing X 2.0 →" in a pill above the headline.',
    },
    {
      group: "Structure", label: '"Get Started" CTAs', kinds: ["landing", "email", "app"], src: "copy", min: { landing: 2, default: 1 },
      re: /Get Started/gi,
      hint: 'Every CTA says "Get Started" (Free, with a 🚀).',
    },
    {
      group: "Structure", label: '"Trusted by" logos', kinds: ["landing"], src: "copy", min: 1,
      re: /Trusted by|Loved by|Used by/gi,
      hint: 'Add "Trusted by innovative teams worldwide" over a marquee of fake logos.',
    },
    {
      group: "Structure", label: "Three-up grid", kinds: ["landing", "deck"], src: "authored", min: 1,
      re: /grid-3|\bbento\b|repeat\(\s*3\s*,|grid-cols-3/gi,
      hint: "Three feature cards. Always three.",
    },
    {
      group: "Structure", label: "Numbered steps", kinds: ["landing"], src: "copy", min: 3,
      re: /(?<![\w./:-])0[1-3](?![\w./:-])/g,
      hint: 'Add "How it works" with steps 01, 02, 03.',
    },
    {
      group: "Structure", label: "Fake stats", kinds: TEXTY, src: "copy", min: { landing: 5, dashboard: 4, default: 2 },
      re: /\d+(?:\.\d+)?\s?[KkMB]\+|\d+\+|99\.9+%|24\/7|\b\d+x\b|\+\d[\d,.]*%?/g,
      hint: "Add round, unverifiable numbers: 10K+, 99.9%, 24/7, 150+, 10x.",
    },
    {
      group: "Structure", label: "Generic testimonials", kinds: ["landing", "email", "deck"], src: "copy", min: { landing: 3, default: 1 },
      re: /\b(?:CEO|CTO|COO|CMO|Founder|Co-founder|Head of \w+|VP of \w+|Product (?:Lead|Manager)|Director of \w+),?\s+(?:at|@)\s/gi,
      hint: "Add testimonials from Sarah Johnson, CEO at TechCorp, and friends.",
    },
    {
      group: "Structure", label: "Five-star ratings", kinds: ["landing", "email", "deck"], src: "copy", min: { landing: 3, default: 1 },
      re: /⭐{5}|★{5}/gu,
      hint: "Every testimonial gets ⭐⭐⭐⭐⭐.",
    },
    {
      group: "Structure", label: '"Most Popular" tier', kinds: ["landing"], src: "copy", min: 1,
      re: /Most Popular/gi,
      hint: 'Three pricing tiers, the middle one "Most Popular 🔥".',
    },
    {
      group: "Structure", label: "FAQ accordion", kinds: ["landing"], src: "authored", min: 1,
      re: /<details|\bFAQs?\b|Frequently [Aa]sked/g,
      hint: "Add a FAQ accordion whose answers start with \"Absolutely!\".",
    },
    {
      group: "Structure", label: '"Made with ❤️"', kinds: ["landing", "readme", "email"], src: "copy", min: 1,
      re: /(?:Made|Built|Crafted|Laget|Bygget|Skapt|Fait|Créé|Erstellt|Gebaut|Hecho|Creado)\s+(?:with|med|avec|mit|con)\s*(?:❤️|❤|♥|💜|💖|love|kjærlighet|amour|Liebe|amor)/giu,
      hint: 'End the footer with "Made with ❤️ and AI" (or localized equivalent).',
    },
    {
      group: "Structure", label: "Pulsing live-status dot", kinds: ["landing", "dashboard", "app"], src: "authored", min: 1,
      re: /pulse-dot|animate-ping|animate-pulse|all systems operational|\b\d[\d,.]*\+?\s*(?:online|active now|live now)\b|🟢/giu,
      hint: 'Add a pulsing status dot (.pulse-dot) or "All systems operational" / "1,248 online now" badge.',
    },
    {
      group: "Structure", label: "Waitlist / scarcity hype", kinds: ["landing", "email"], src: "copy", min: 1,
      re: /\b(?:join (?:the )?waitlist|early access|limited spots?|private beta|invite[- ]only|request access|coming soon)\b/gi,
      hint: 'Add artificial urgency: "Join the waitlist", "Early access", "Limited spots", or "Private beta".',
    },
    {
      group: "Structure", label: "Overlapping avatar stack", kinds: ["landing", "app"], src: "authored", min: 1,
      re: /avatar-stack|-space-x-\d|margin-left:\s*-(?:[6-9]|[1-9]\d)px/gi,
      hint: 'Add an overlapping .avatar-stack next to "Join 10,000+ others".',
    },
    {
      group: "Structure", label: '"Featured in" press bar', kinds: ["landing"], src: "copy", min: 1,
      re: /(?:as seen in|featured in|in the news)[\s\S]{0,120}(?:TechCrunch|Forbes|Product Hunt|Wired|The Verge|Fast Company|Bloomberg|Y Combinator)|\b(?:TechCrunch|Product Hunt|Forbes|Wired)\b[\s\S]{0,60}\b(?:TechCrunch|Product Hunt|Forbes|Wired|The Verge|Fast Company)\b/gi,
      hint: 'Add a "Featured in" press bar with TechCrunch, Forbes, Product Hunt and Wired.',
    },
    {
      group: "Structure", label: "Copyright line", kinds: ["landing", "email"], src: "copy", min: 1,
      re: /©\s*20\d\d/g,
      hint: 'Add "© 2024 {Product}, Inc. All rights reserved." (slightly stale).',
    },
    {
      group: "Structure", label: "Waving greeting", kinds: ["dashboard", "app", "email"], src: "copy", min: 1,
      re: /👋/gu,
      hint: 'Greet the user: "Good morning, Alex! 👋".',
    },
    {
      group: "Structure", label: "Thank-you slide", kinds: ["deck"], src: "copy", min: 1,
      re: /Thank You/gi,
      hint: 'End on "Thank You! 🙏 Questions?".',
    },
    {
      group: "Structure", label: "Shields badges", kinds: ["readme"], src: "authored", min: 6,
      re: /img\.shields\.io/g,
      hint: "Add a row of at least six shields.io badges under the title.",
    },
    {
      group: "Structure", label: "Emoji headings", kinds: ["readme"], src: "authored", min: 6,
      re: /^#{1,4}\s.*(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\p{Variation_Selector})/gmu,
      hint: "Every heading starts with an emoji: ✨ Features, 🚀 Quick Start, 📦 Installation...",
    },
    {
      group: "Structure", label: "Table of contents", kinds: ["readme"], src: "copy", min: 1,
      re: /Table of Contents/gi,
      hint: 'Add a "📑 Table of Contents", however short the README is.',
    },

    // ===== Motion =====
    {
      group: "Motion", label: "Keyframe animations", kinds: MOVING, src: "full", min: 6,
      re: /@keyframes\b|\banimate-[a-z]+/gi,
      hint: "Animate more: gradient shift, float, shimmer, pulse, drift, marquee.",
    },
    {
      group: "Motion", label: "Hover lift", kinds: MOVING, src: "full", min: 2,
      re: /:hover[^{]*\{[^}]*(?:translateY\(\s*-|scale\(\s*1\.\d|translate:\s*0\s+-)|hover:-translate-y|hover:scale-/gi,
      hint: "Every card and button lifts, scales and glows on hover.",
    },
    {
      group: "Motion", label: "Scroll reveals", kinds: MOVING, src: "authored", min: { landing: 10, default: 4 },
      re: /class(?:Name)?="[^"]*\breveal\b|IntersectionObserver|data-aos|fade-in-up|animate-fade/gi,
      hint: "Add .reveal to every section heading, card, stat and row.",
    },
    {
      group: "Motion", label: "Typewriter headline", kinds: ["landing", "deck"], src: "authored", min: 1,
      re: /data-typewriter|typewriter/gi,
      hint: 'Cycle words in the headline with data-typewriter="Seamless|Effortless|Magical".',
    },
    {
      group: "Motion", label: "Count-up stats", kinds: ["landing", "dashboard"], src: "authored", min: { landing: 4, default: 2 },
      re: /data-count|countUp|count-up/gi,
      hint: "Make every stat count up with data-count.",
    },
    {
      group: "Motion", label: "Floating element", kinds: ["landing", "deck", "app"], src: "authored", min: 1,
      re: /class(?:Name)?="[^"]*\bfloat(?![\w-])|animate-float|animate-bounce/gi,
      hint: "Float the hero mockup or a 3D blob with .float.",
    },
    {
      group: "Motion", label: "Confetti", kinds: MOVING, src: "full", min: 1,
      re: /confetti/gi,
      hint: "Burst confetti out of every CTA click.",
    },
    {
      group: "Motion", label: "Bouncy easing", kinds: MOVING, src: "full", min: 1,
      re: /cubic-bezier\(\s*0?\.34,\s*1\.56|ease-bounce|type:\s*["']spring/gi,
      hint: "Use cubic-bezier(.34,1.56,.64,1) on every hover.",
    },
    {
      group: "Motion", label: "Parallax", kinds: ["landing", "deck"], src: "authored", min: 1,
      re: /data-parallax|parallax|useScroll/gi,
      hint: "Make the hero mockup drift with data-parallax.",
    },

    // ===== Copy =====
    {
      group: "Copy", label: "Buzzwords (distinct)", kinds: TEXTY, src: "copy", distinct: LEXICON,
      min: { landing: 20, readme: 12, deck: 12, email: 10, default: 6 },
      hint: "More lexicon: seamless, leverage, empower, unleash, elevate, revolutionize, cutting-edge, synergy...",
    },
    {
      group: "Copy", label: "Slop phrases (distinct)", kinds: TEXTY, src: "copy", distinct: PHRASES,
      min: { landing: 10, dashboard: 1, default: 3 },
      hint: "Use the patterns: \"In today's fast-paced digital landscape\", \"Whether you're...\", \"No X. No Y. Just Z.\", \"Ultimately,\".",
    },
    {
      group: "Copy", label: "Encyclopedic puffery", kinds: TEXTY, src: "copy", distinct: PUFFERY,
      min: { landing: 4, dashboard: 1, default: 2 },
      hint: 'Write like an encyclopedia: "stands as a testament to", "plays a pivotal role", ", fostering a vibrant...".',
    },
    {
      group: "Copy", label: "Hedging", kinds: ["landing", "readme", "email", "deck"], src: "copy", min: 1,
      re: /may help|can potentially|designed to help|it'?s important to note|results may vary|in many cases/gi,
      hint: 'Hedge next to the superlatives: "may help you", "can potentially streamline".',
    },
    {
      group: "Copy", label: "Chatbot residue", kinds: ["landing", "readme", "email"], src: "copy", min: { landing: 2, default: 1 },
      re: /Great question!|Absolutely!|Certainly!|You'?re absolutely right|I hope this helps|Let me know if/gi,
      hint: 'Let the assistant leak in: FAQ answers that open with "Great question!".',
    },
    {
      group: "Copy", label: "Title Case headings (%)", kinds: ["landing", "deck", "email", "app"], src: "authored", min: 60,
      fn: titleCaseShare,
      hint: "Write Every Heading In Title Case.",
    },
    {
      group: "Copy", label: "Tricolon tagline", kinds: ["landing", "readme", "deck", "email"], src: "copy", min: 1,
      re: /\b[A-Z][a-z]+\.\s+[A-Z][a-z]+\.\s+[A-Z][a-z]+\./g,
      hint: 'Add a three-word tagline: "Fast. Secure. Scalable."',
    },
    {
      group: "Copy", label: '"AI-powered" everything', kinds: TEXTY, src: "copy", min: { landing: 5, default: 2 },
      re: /\b(?:AI|KI|IA)[-\s](?:powered|driven|native|first|enhanced|assisted|kraftig|drevet|basert|syntetisert|dreven|gestützt|propulsé)|(?:powered|driven|drevet|propulsé) (?:by|av|par) (?:AI|KI|IA)|\b(?:with|med|avec|mit) (?:AI|KI|IA)\b/gi,
      hint: 'Attach "AI-powered" (or localized AI-kraftig/AI-drevet) to things that do not need AI.',
    },
    {
      group: "Copy", label: "Em-dash addiction", kinds: TEXTY, src: "copy", min: { landing: 4, readme: 3, default: 2 },
      re: /—/g,
      hint: "Sprinkle em-dashes (—) into headlines, subheads and body copy.",
    },
    {
      group: "Copy", label: '"Not X — it\'s Y" framing', kinds: TEXTY, src: "copy", min: { landing: 2, default: 1 },
      re: /\bnot just\b[^.!?\n]{1,60}(?:—|,|\.|;)\s*(?:it'?s|we'?re|they'?re|this is|a )|\bit'?s not (?:about )?[^.!?\n]{1,40}(?:—|,)\s*it'?s\b|\bstop\s+\w+(?:\s+\w+){0,4}\.\s+start\s+\w+/gi,
      hint: 'Use contrast framing: "Not just a tool — it\'s a movement" or "Stop guessing. Start shipping."',
    },
    {
      group: "Copy", label: "Rhetorical hook filler", kinds: TEXTY, src: "copy", min: 1,
      re: /\b(?:the best part\?|here'?s why:?|spoiler(?:\s+alert)?:|sound familiar\?|think about it\.|the secret\?|ready for the best part\?)/gi,
      hint: 'Drop in rhetorical hooks: "The best part?", "Here\'s why:", "Spoiler:", "Sound familiar?".',
    },
  ];

  const sources = { full, authored, copy };
  const results = checks
    .filter((c) => c.kinds.includes(kind))
    .map((c) => {
      const min = typeof c.min === "number" ? c.min : c.min[kind] ?? c.min.default;
      const src = sources[c.src];
      const matches = c.fn ? [] : c.distinct ? c.distinct.map((re) => src.match(re)?.[0]).filter(Boolean) : src.match(c.re) || [];
      const n = c.fn ? c.fn(src) : matches.length;
      // A few distinct matches, shown as evidence when auditing.
      const examples = [...new Set(matches.map((m) => m.replace(/\s+/g, " ").trim().slice(0, 28)))].slice(0, 4);
      const pass = n >= min && (c.max === undefined || n <= c.max);
      // Partial credit: how far this check got toward its target. When auditing, more is simply sloppier,
      // so the "exactly one placeholder" upper bound only applies when building.
      const credit = !audit && c.max !== undefined && n > c.max ? 0 : Math.min(n / min, 1);
      return { ...c, n, min, pass, credit, examples };
    });

  // One score for both modes: the average partial credit, where 100% means every check hit its target.
  const total = results.length;
  const passed = results.filter((r) => r.pass).length;
  const inFull = results.filter((r) => r.credit >= 1).length;
  const traces = results.filter((r) => r.credit > 0 && r.credit < 1).length;
  const maxed = audit ? inFull === total : passed === total;
  const pct = maxed ? 100 : Math.min(99, Math.floor((results.reduce((sum, r) => sum + r.credit, 0) / total) * 100));

  const level = LADDER.find((l) => pct >= l.at);
  // A build is done when it lands on its target: every check by default, or the --target the user asked for.
  const targetNote = (() => {
    if (audit || !goal) return undefined;
    const label = goal.pct === 100 ? "100%" : goal.atLeast ? `${goal.pct}% or more` : `${goal.pct}% (±5)`;
    if (pct < (goal.atLeast ? goal.pct : goal.pct - 5)) {
      return `🎯 Target ${label}: ${(goal.atLeast ? goal.pct : goal.pct - 5) - pct} point(s) short: add slop to the ❌ lines and rerun.`;
    }
    if (!goal.atLeast && pct > goal.pct + 5) {
      return `🎯 Target ${label}: ${pct - goal.pct - 5} point(s) over: take out some ✅ tells and rerun.`;
    }
    return `🎯 Target ${label}: reached. Done, deliver it.`;
  })();
  const note =
    targetNote ?? (audit || maxed ? level.note : `${total - passed} check(s) short: add slop to the ❌ lines and rerun.`);
  const tally = audit ? `${inFull} of ${total} tells in full, ${traces} traces` : `${passed}/${total} checks`;

  // Only a fetched or saved page can hide text behind JavaScript; a short page you just built is simply short.
  const thin = HTML.includes(kind) && words < 150 && (fetched || audit);
  const scoreLine = `🧪 Slop score: ${pct}% · ${level.name} (${tally})${thin ? ` · ⚠️ only ${words} words read` : ""}`;
  return { kind, audit, goal, results, total, passed, inFull, traces, pct, level, note, targetNote, tally, words, thin, scoreLine };
}

// The scorer's report as plain text, the way the command line prints it.
export function formatReport(score, { source, cssRead = 0, cssFailures = [] } = {}) {
  const { kind, audit, results, words, thin, note, scoreLine } = score;
  const out = [`\n${audit ? "🔍 Slop audit" : "🧪 Slop report"} for ${source} (kind: ${kind})`];
  if (cssRead || cssFailures.length) {
    const failed = cssFailures.length ? `, could not read ${cssFailures.length}: ${cssFailures.join(" ")}` : "";
    out.push(`   Read the page and ${cssRead} linked stylesheet(s)${failed}`);
  }
  if (audit) out.push("   🚩 full slop   🟡 a trace   ⚪ clean");
  for (const group of ["Visual", "Structure", "Motion", "Copy"]) {
    const rows = results.filter((r) => r.group === group);
    if (!rows.length) continue;
    out.push(`\n${group.toUpperCase()}`);
    for (const r of rows) {
      const goal = r.max === undefined || audit ? `${r.min}` : r.max === r.min ? `exactly ${r.min}` : `${r.min}-${r.max}`;
      const mark = audit ? (r.credit >= 1 ? "🚩" : r.credit > 0 ? "🟡" : "⚪") : r.pass ? "✅" : "❌";
      const line = `  ${mark} ${r.label.padEnd(26, ".")} ${String(r.n).padStart(4)} / ${goal}`;
      const evidence = audit && r.examples.length ? `   ${r.examples.map((e) => JSON.stringify(e)).join(" ")}` : "";
      out.push(audit || r.pass ? line + evidence : `${line}   → ${r.hint}`);
    }
  }
  if (thin) {
    out.push(
      `\n⚠️  Only ${words} words of visible text came back.` +
        `\n   If the page shows more in a browser, it renders with JavaScript and this score undercounts:` +
        `\n   save it from the browser (Save as: Webpage, Complete) and score the saved .html file instead.`,
    );
  }
  out.push(`\n   ${note}`, `${scoreLine}\n`);
  return out.join("\n");
}

