#!/usr/bin/env node
// Print the content outline of one existing page, so it can be remade as slop.
//
// Usage: node grab-page.mjs <file, URL or bare domain>
//
// Reads only the page it is given (no crawling) and prints what a remake needs: the name, title and
// description, the nav labels, every heading in order with the text under it, the calls to action,
// image alt text and the footer. It reads the HTML as served, so a page that renders with JavaScript
// comes back nearly empty; save it from a browser and pass the saved .html file instead.
// The extraction lives in lib/grab-core.mjs, shared with the web tool.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fetchText, normalizeTarget } from "./lib/fetch-page.mjs";
import { formatGrab, grabPage } from "./lib/grab-core.mjs";

let target = process.argv[2];
if (!target) {
  console.error("Usage: node grab-page.mjs <file, URL or bare domain>");
  process.exit(1);
}
target = normalizeTarget(target, existsSync);
const isUrl = /^https?:\/\//i.test(target);

let html, finalUrl;
try {
  if (isUrl) {
    ({ text: html, url: finalUrl } = await fetchText(target));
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

console.log(formatGrab(grabPage(html), { target, finalUrl }));
