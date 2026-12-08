#!/usr/bin/env node
// Measure how much AI slop a page contains, category by category.
//
// Usage: node slop-score.mjs <file, URL or bare domain> [--kind landing|dashboard|deck|email|app|readme|logo] [--audit]
//                            [--target N | --target N+]
//
// Build mode (default) is for pages made with the sloppify skill: every check is listed, with a hint for each miss.
// Audit mode (--audit) is for any existing site or file: it reports the slop tells it found, without hints.
// --target says when a build is done: "--target 60" means within 5 points of 60%, "--target 50+" means 50% or more,
// and "--target 100" means every check. Without it, a build is done at 100%.
//
// URLs are fetched together with their linked stylesheets, and local HTML files get their linked local
// stylesheets too, so a page saved from a browser ("Save as: Webpage, Complete") is scored with its real CSS.
// The kind defaults to readme for .md, logo for .svg and landing for everything else.
// Checks about the shipped page (palette, gradients, glow, radii, keyframes) read everything, CSS included.
// Checks about what was composed (glass cards, orbs, copy, emoji) ignore the inlined sloppify kit,
// so the kit alone cannot carry the score.
// The checks themselves live in lib/slop-core.mjs, shared with the web tool.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { KINDS, formatReport, inferKind, parseGoal, scorePage, stylesheetHrefs } from "./lib/slop-core.mjs";
import { fetchText, normalizeTarget } from "./lib/fetch-page.mjs";

let target, kind, goalArg, audit = false;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--kind") kind = args[++i];
  else if (args[i].startsWith("--kind=")) kind = args[i].slice(7);
  else if (args[i] === "--audit") audit = true;
  else if (args[i] === "--target") goalArg = args[++i];
  else if (args[i].startsWith("--target=")) goalArg = args[i].slice(9);
  else target = args[i];
}
if (!target) {
  console.error(`Usage: node slop-score.mjs <file-or-url> [--kind ${KINDS.join("|")}] [--audit] [--target N | --target N+]`);
  process.exit(1);
}
let goal;
try {
  goal = goalArg === undefined ? undefined : parseGoal(goalArg);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
target = normalizeTarget(target, existsSync);
const isUrl = /^https?:\/\//i.test(target);
kind ||= inferKind(isUrl ? new URL(target).pathname : target);
if (!KINDS.includes(kind)) {
  console.error(`Unknown kind "${kind}". Use one of: ${KINDS.join(", ")}`);
  process.exit(1);
}

// ===== Loading: the page itself, then its linked stylesheets =====
const readUrl = async (url) =>
  url.startsWith("file:") ? { text: readFileSync(fileURLToPath(url), "utf8"), url } : fetchText(url);

let page;
try {
  page = await readUrl(isUrl ? target : pathToFileURL(resolve(target)).href);
} catch (err) {
  console.error(`Could not read ${target}: ${err.cause?.message || err.message}`);
  if (isUrl) {
    console.error(
      "If it opens in a browser, the site may block scripts: save it from the browser (Save as: Webpage, Complete) and score the saved .html file.",
    );
  }
  process.exit(1);
}

const linkedCss = [];
const cssFailures = [];
if (!["readme", "logo"].includes(kind)) {
  const hrefs = stylesheetHrefs(page.text);
  const results = await Promise.allSettled(hrefs.map((href) => readUrl(new URL(href, page.url).href)));
  results.forEach((r, i) => (r.status === "fulfilled" ? linkedCss.push(r.value.text) : cssFailures.push(hrefs[i])));
}

const score = scorePage({ html: page.text, linkedCss, kind, audit, goal, fetched: isUrl });
console.log(formatReport(score, { source: isUrl ? page.url : target, cssRead: linkedCss.length, cssFailures }));
