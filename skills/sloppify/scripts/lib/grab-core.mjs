// The page grabber's core: turns one page's HTML into the outline a remake starts from.
// Pure functions with no file or network access, shared by grab-page.mjs and the web tool's Worker.

const ENTITIES = {
  rsquo: "'", lsquo: "'", apos: "'", ldquo: '"', rdquo: '"', quot: '"', copy: "©", rarr: "→", larr: "←",
  middot: "·", bull: "•", hellip: "…", mdash: "-", ndash: "-", nbsp: " ", amp: "&", lt: "<", gt: ">", reg: "®", trade: "™",
};
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
const text = (fragment) => decode(fragment.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decode(m[1] ?? m[2] ?? m[3]) : undefined;
};
const blocks = (src, tag) => [...src.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))].map((m) => m[1]);

// Everything a remake needs from one page, as structured data.
export function grabPage(html) {
  const meta = (key) => {
    const tag = [...html.matchAll(/<meta\b[^>]*>/gi)]
      .map((m) => m[0])
      .find((t) => [attr(t, "name"), attr(t, "property")].some((v) => v?.toLowerCase() === key));
    return tag ? attr(tag, "content")?.trim() : undefined;
  };

  // Everything a visitor cannot read is dropped before any extraction.
  const body = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|iframe)\b[\s\S]*?<\/\1>/gi, " ");

  const navHtml = blocks(body, "nav").join(" ") || blocks(body, "header").join(" ");
  const footerHtml = blocks(body, "footer").join(" ");
  const mainHtml = body.replace(/<nav\b[\s\S]*?<\/nav>/gi, " ").replace(/<footer\b[\s\S]*?<\/footer>/gi, " ");

  const seen = new Set();
  const fresh = (s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase());

  const nav = [...navHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
    .map((m) => ({ label: text(m[2]) || attr(m[1], "aria-label") || "", href: attr(m[1], "href") || "" }))
    .filter((l) => l.label && l.label.length < 60 && fresh(`nav:${l.label}`))
    .slice(0, 30);

  // The page in reading order: headings, paragraphs, list items and quotes, with short duplicates removed.
  const outline = [];
  for (const m of mainHtml.matchAll(/<(h[1-6]|p|li|blockquote|figcaption|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = m[1].toLowerCase();
    const t = text(m[2]);
    if (!t || t.length < 2 || !fresh(t)) continue;
    outline.push(tag.startsWith("h") ? `${tag.toUpperCase()} ${clip(t, 160)}` : `   ${tag === "li" ? "•" : tag === "blockquote" ? "❝" : "¶"} ${clip(t, 240)}`);
    if (outline.length >= 160) break;
  }

  const ctas = [
    ...[...mainHtml.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)].map((m) => text(m[1])),
    ...[...mainHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
      .filter((m) => /\b(?:btn|button|cta)/i.test(attr(m[1], "class") || "") || /button/i.test(attr(m[1], "role") || ""))
      .map((m) => text(m[2])),
  ].filter((t) => t && t.length < 60 && fresh(`cta:${t}`)).slice(0, 20);

  const alts = [...body.matchAll(/<img\b[^>]*>/gi)]
    .map((m) => attr(m[0], "alt")?.trim())
    .filter((a) => a && fresh(`alt:${a}`))
    .slice(0, 20);

  return {
    title: text(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""),
    siteName: meta("og:site_name") || meta("application-name"),
    description: meta("description") || meta("og:description"),
    themeColor: meta("theme-color"),
    lang: attr(html.match(/<html\b[^>]*>/i)?.[0] ?? "", "lang"),
    words: text(body).split(/\s+/).filter((w) => /\p{L}/u.test(w)).length,
    nav,
    outline,
    ctas,
    alts,
    footer: text(footerHtml),
  };
}

// The grab as the plain-text outline the command line prints and the remake prompt carries.
export function formatGrab(grab, { target, finalUrl } = {}) {
  const out = [];
  if (target) out.push(`📄 Page grab for ${target}${finalUrl && finalUrl !== target ? ` (landed on ${finalUrl})` : ""}`, "");
  const field = (label, value) => value && out.push(`${label}: ${value}`);
  field("Title", grab.title);
  field("Site name", grab.siteName);
  field("Description", grab.description);
  field("Theme color", grab.themeColor);
  field("Language", grab.lang);
  out.push(`Words: ${grab.words}`);
  const section = (label, lines) => lines.length && out.push("", label, ...lines);
  section("NAV", grab.nav.map((l) => `- ${l.label}${l.href ? `  (${clip(l.href, 60)})` : ""}`));
  section("OUTLINE (reading order)", grab.outline);
  section("CALLS TO ACTION", grab.ctas.map((c) => `- ${c}`));
  section("IMAGE ALT TEXT", grab.alts.map((a) => `- ${clip(a, 120)}`));
  section("FOOTER", grab.footer ? [clip(grab.footer, 600)] : []);
  if (grab.words < 150 || grab.outline.length < 5) {
    out.push(
      "",
      `⚠️ Only ${grab.words} words came back: the page is either tiny or renders with JavaScript.`,
      "   If it looks fuller in a browser, save it from there (Save as: Webpage, Complete) and pass the saved .html file.",
    );
  }
  return out.join("\n");
}
