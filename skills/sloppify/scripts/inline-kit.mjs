#!/usr/bin/env node
// Inline the slop kit (assets/slop-kit.css + assets/slop-kit.js) into HTML files,
// so each page ships as one self-contained file.
//
// Usage: node inline-kit.mjs <page.html> [more.html ...]
//
// The CSS goes where the page has <!-- slop-kit -->, or else right after <head>,
// so the page's own <style> comes later and can override the kit.
// The JS goes right before </body>.
// Rerunning replaces previously inlined kit blocks in place, so it is safe to repeat.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "..", "assets", "slop-kit.css"), "utf8");
const js = readFileSync(join(here, "..", "assets", "slop-kit.js"), "utf8");

const style = `<style data-slop-kit>\n${css}\n</style>`;
const script = `<script data-slop-kit>\n${js}\n</script>`;
const STYLE_RE = /<style data-slop-kit>[\s\S]*?<\/style>/;
const SCRIPT_RE = /<script data-slop-kit>[\s\S]*?<\/script>/;

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: node inline-kit.mjs <page.html> [more.html ...]");
  process.exit(1);
}

for (const file of files) {
  let html = readFileSync(file, "utf8");

  // Function replacements, so "$" sequences in the kit are never treated as patterns.
  if (STYLE_RE.test(html)) html = html.replace(STYLE_RE, () => style);
  else if (html.includes("<!-- slop-kit -->")) html = html.replace("<!-- slop-kit -->", () => style);
  else if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${style}`);
  else html = `${style}\n${html}`;

  if (SCRIPT_RE.test(html)) html = html.replace(SCRIPT_RE, () => script);
  else if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, (m) => `${script}\n${m}`);
  else html = `${html}\n${script}`;

  writeFileSync(file, html);
  console.log(`✨ ${file}: slop kit inlined (${(css.length / 1024).toFixed(1)} KB CSS, ${(js.length / 1024).toFixed(1)} KB JS)`);
}
