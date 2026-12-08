/* Copied from skills/sloppify by web/sync-site.mjs. Do not edit here. */
// The kit inliner's core: puts the slop kit's CSS and JS into one HTML page.
// A pure function shared by inline-kit.mjs and the web tool's page.
//
// The CSS goes where the page has <!-- slop-kit -->, or else right after <head>,
// so the page's own <style> comes later and can override the kit.
// The JS goes right before </body>.
// <meta charset="UTF-8"> moves to the very top of <head>, because browsers only look for it
// in the first 1024 bytes and the kit is far longer than that.
// Rerunning replaces previously inlined kit blocks in place, so it is safe to repeat.

const STYLE_RE = /<style data-slop-kit>[\s\S]*?<\/style>/;
const SCRIPT_RE = /<script data-slop-kit>[\s\S]*?<\/script>/;
const CHARSET_RE = /[ \t]*<meta\s+charset\s*=\s*["']?[\w-]+["']?\s*\/?>[ \t]*\r?\n?/gi;

// The doctype, <html> and <head> tags a page opens with, any of which may be missing.
// Anchored to the start, so tag names quoted inside an inlined kit never match.
const LEAD_RE = /^\s*(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<html[^>]*>\s*)?(?:<head[^>]*>)?/i;

// Put a block first inside <head>, or as early as the page allows, never before the doctype.
const atTop = (html, block) => {
  const lead = html.match(LEAD_RE)[0];
  const rest = html.slice(lead.length).replace(/^[ \t]*\r?\n?/, "");
  return lead.trim() ? `${lead.trimEnd()}\n${block}\n${rest}` : `${block}\n${html.trimStart()}`;
};

export function inlineKit(html, { css, js }) {
  const style = `<style data-slop-kit>\n${css}\n</style>`;
  const script = `<script data-slop-kit>\n${js}\n</script>`;
  // Function replacements, so "$" sequences in the kit are never treated as patterns.
  if (STYLE_RE.test(html)) html = html.replace(STYLE_RE, () => style);
  else if (html.includes("<!-- slop-kit -->")) html = html.replace("<!-- slop-kit -->", () => style);
  else html = atTop(html, style);
  html = atTop(html.replace(CHARSET_RE, ""), '<meta charset="UTF-8">');

  if (SCRIPT_RE.test(html)) html = html.replace(SCRIPT_RE, () => script);
  else if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, (m) => `${script}\n${m}`);
  else html = `${html}\n${script}`;
  return html;
}
