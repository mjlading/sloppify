#!/usr/bin/env node
// Inline the slop kit (assets/slop-kit.css + assets/slop-kit.js) into HTML files,
// so each page ships as one self-contained file. Only the web fonts load from Google Fonts,
// and the page falls back to system fonts without them.
//
// Usage: node inline-kit.mjs <page.html> [more.html ...]
//
// Rerunning replaces previously inlined kit blocks in place, so it is safe to repeat.
// The inlining lives in lib/inline-core.mjs, shared with the web tool.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inlineKit } from "./lib/inline-core.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "..", "assets", "slop-kit.css"), "utf8");
const js = readFileSync(join(here, "..", "assets", "slop-kit.js"), "utf8");

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: node inline-kit.mjs <page.html> [more.html ...]");
  process.exit(1);
}

for (const file of files) {
  writeFileSync(file, inlineKit(readFileSync(file, "utf8"), { css, js }));
  console.log(`✨ ${file}: slop kit inlined (${(css.length / 1024).toFixed(1)} KB CSS, ${(js.length / 1024).toFixed(1)} KB JS)`);
}
