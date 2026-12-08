#!/usr/bin/env node
// Copy the skill's shared code and the slop kit into docs/vendor/, which GitHub Pages serves to the web tool.
//
// Usage: node web/sync-site.mjs           copy the files
//        node web/sync-site.mjs --check   fail if docs/vendor/ is out of date (used by CI)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skill = join(root, "skills", "sloppify");
const vendor = join(root, "docs", "vendor");
const FILES = [
  ["scripts/lib/slop-core.mjs", "slop-core.mjs"],
  ["scripts/lib/inline-core.mjs", "inline-core.mjs"],
  ["assets/slop-kit.css", "slop-kit.css"],
  ["assets/slop-kit.js", "slop-kit.js"],
];
const BANNER = "Copied from skills/sloppify by web/sync-site.mjs. Do not edit here.";
const withBanner = (name, text) => (name.endsWith(".css") || name.endsWith(".js") || name.endsWith(".mjs") ? `/* ${BANNER} */\n${text}` : text);

const check = process.argv.includes("--check");
let stale = 0;
if (!check) mkdirSync(vendor, { recursive: true });
for (const [from, to] of FILES) {
  // Line endings are compared as LF, since a Windows checkout turns them into CRLF.
  const lf = (s) => s.replace(/\r\n/g, "\n");
  const want = withBanner(to, lf(readFileSync(join(skill, from), "utf8")));
  const path = join(vendor, to);
  const have = existsSync(path) ? lf(readFileSync(path, "utf8")) : null;
  if (have === want) continue;
  if (check) {
    console.error(`docs/vendor/${to} is out of date with skills/sloppify/${from}`);
    stale++;
  } else {
    writeFileSync(path, want);
    console.log(`Updated docs/vendor/${to}`);
  }
}
if (check && stale) {
  console.error("Run: node web/sync-site.mjs");
  process.exit(1);
}
if (check) console.log("docs/vendor/ is up to date.");
