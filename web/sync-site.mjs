#!/usr/bin/env node
// Copy the skill's shared code and the slop kit into docs/vendor/, which GitHub Pages serves to the web tool,
// and stamp docs/index.html's links to app.css and app.mjs with a hash of each file.
//
// Usage: node web/sync-site.mjs           copy the files and stamp the links
//        node web/sync-site.mjs --check   fail if docs/vendor/ or the stamps are out of date (used by CI)

import { createHash } from "node:crypto";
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

// Line endings are compared and hashed as LF, since a Windows checkout turns them into CRLF.
const lf = (s) => s.replace(/\r\n/g, "\n");

const check = process.argv.includes("--check");
let stale = 0;
if (!check) mkdirSync(vendor, { recursive: true });
for (const [from, to] of FILES) {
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

// GitHub Pages lets browsers keep app.css and app.mjs for 10 minutes, so a reload right after a deploy
// can run the old code. A ?v= hash in the links makes every change load fresh.
const indexPath = join(root, "docs", "index.html");
const index = readFileSync(indexPath, "utf8");
let stamped = index;
for (const name of ["app.css", "app.mjs"]) {
  const hash = createHash("sha256").update(lf(readFileSync(join(root, "docs", name), "utf8"))).digest("hex").slice(0, 10);
  const link = new RegExp(`((?:href|src)=")${name.replace(".", "\\.")}(?:\\?v=[0-9a-f]*)?"`);
  if (!link.test(stamped)) {
    console.error(`docs/index.html has no link to ${name} to stamp`);
    process.exit(1);
  }
  stamped = stamped.replace(link, `$1${name}?v=${hash}"`);
}
if (stamped !== index) {
  if (check) {
    console.error("docs/index.html links to an old app.css or app.mjs");
    stale++;
  } else {
    writeFileSync(indexPath, stamped);
    console.log("Stamped app.css and app.mjs in docs/index.html");
  }
}

if (check && stale) {
  console.error("Run: node web/sync-site.mjs");
  process.exit(1);
}
if (check) console.log("docs/vendor/ and docs/index.html are up to date.");
