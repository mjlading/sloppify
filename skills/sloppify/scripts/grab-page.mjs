#!/usr/bin/env node
// Print the content outline of one existing page, so it can be remade as slop.
//
// Usage: node grab-page.mjs <file, URL or bare domain>
//
// Reads only the page it is given (no crawling) and prints what a remake needs: the name, title and
// description, the nav labels, every heading in order with the text under it, the calls to action,
// image alt text and the footer. It reads the HTML as served, so a page that renders with JavaScript
// comes back nearly empty; save it from a browser and pass the saved .html file instead.

import { existsSync, readFileSync } from "node:fs";
import { extname, resolve } from "node:path";

let target = process.argv[2];
if (!target) {
  console.error("Usage: node grab-page.mjs <file, URL or bare domain>");
  process.exit(1);
}
// A bare domain such as "stripe.com" or "example.org/pricing" means its https:// page, unless it is a local file.
if (
  !/^https?:\/\//i.test(target) &&
  !existsSync(target) &&
  ![".html", ".htm"].includes(extname(target).toLowerCase()) &&
  /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:[/?#].*)?$/i.test(target)
) {
  target = `https://${target}`;
}
const isUrl = /^https?:\/\//i.test(target);

let html, finalUrl;
try {
  if (isUrl) {
    const res = await fetch(target, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; slop-score/1.0)" },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
    finalUrl = res.url;
  } else {
    html = readFileSync(resolve(target), "utf8");
    finalUrl = resolve(target);
  }
} catch (err) {
  console.error(`Could not read ${target}: ${err.cause?.message || err.message}`);
  if (isUrl) {
    console.error(
      "If it opens in a browser, the site may block scripts: save it from the browser (Save as: Webpage, Complete) and pass the saved .html file.",
    );
  }
  process.exit(1);
}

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

const blocks = (src, tag) => [...src.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))].map((m) => m[1]);
const navHtml = blocks(body, "nav").join(" ") || blocks(body, "header").join(" ");
const footerHtml = blocks(body, "footer").join(" ");
const mainHtml = body
  .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
  .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ");

const seen = new Set();
const fresh = (s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase());

const navLinks = [...navHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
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

const words = text(body).split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
const title = text(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
const lang = attr(html.match(/<html\b[^>]*>/i)?.[0] ?? "", "lang");

const out = [`📄 Page grab for ${target}${finalUrl !== target ? ` (landed on ${finalUrl})` : ""}`, ""];
const field = (label, value) => value && out.push(`${label}: ${value}`);
field("Title", title);
field("Site name", meta("og:site_name") || meta("application-name"));
field("Description", meta("description") || meta("og:description"));
field("Theme color", meta("theme-color"));
field("Language", lang);
out.push(`Words: ${words}`);
const section = (label, lines) => lines.length && out.push("", label, ...lines);
section("NAV", navLinks.map((l) => `- ${l.label}${l.href ? `  (${clip(l.href, 60)})` : ""}`));
section("OUTLINE (reading order)", outline);
section("CALLS TO ACTION", ctas.map((c) => `- ${c}`));
section("IMAGE ALT TEXT", alts.map((a) => `- ${clip(a, 120)}`));
const footer = text(footerHtml);
section("FOOTER", footer ? [clip(footer, 600)] : []);

if (words < 150 || outline.length < 5) {
  out.push(
    "",
    `⚠️ Only ${words} words came back: the page is either tiny or renders with JavaScript.`,
    "   If it looks fuller in a browser, save it from there (Save as: Webpage, Complete) and pass the saved .html file.",
  );
}
console.log(out.join("\n"));
