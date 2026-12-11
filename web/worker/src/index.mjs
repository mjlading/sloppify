// The sloppify web tool's API, a Cloudflare Worker. It holds the Anthropic key, builds every prompt itself
// from the skill's files, fetches public pages, and enforces the limits that keep the key's spend bounded.
//
//   GET  /api/page?url=...  -> { url, html, css: [...], cssFailures: [...], rendered? }  a page and its stylesheets
//   GET  /api/warm?url=...  -> { ok: true }                                             pre-warms screenshot + grab in KV
//   GET  /api/shot?url=...  -> image/jpeg                                               screenshot for before/after compare
//   POST /api/share         -> { id }                                                   stores generated slop in KV (14 d)
//   GET  /api/share/:id     -> { html, name, meta }                                     loads a shared slop page
//   POST /api/generate      -> a server-sent event stream while the model writes the page
//        { mode: "create" | "remake" | "image", subject?, url?, image?, flavor, target, speed?, retry? }
//
// Scoring and inlining the kit run in the visitor's browser, so this Worker stays within the Free plan.

import { Buffer } from "node:buffer";
import Anthropic from "@anthropic-ai/sdk";
import { fetchText, normalizeTarget } from "../../../skills/sloppify/scripts/lib/fetch-page.mjs";
import { formatGrab, grabPage } from "../../../skills/sloppify/scripts/lib/grab-core.mjs";
import { stylesheetHrefs } from "../../../skills/sloppify/scripts/lib/slop-core.mjs";
import { FAST_SYSTEM_PROMPT, FLAVORS, SYSTEM_PROMPT, userMessage } from "./prompt.mjs";
import MOCK_PAGE from "../../../docs/demo/index.html";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

// ===== Who may call, and how often =====
const corsHeaders = (request, env) => {
  const origin = request.headers.get("origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
};

const today = () => new Date().toISOString().slice(0, 10);

// Daily counters in KV: per visitor and for everyone together. KV is eventually consistent, so the caps are
// approximate, which is fine for a spend guard. Returns an error message when a cap is reached.
async function takeGeneration(env, ip) {
  if (env.BURST) {
    const { success } = await env.BURST.limit({ key: ip });
    if (!success) return "Too many pages at once. Wait a minute and try again.";
  }
  if (!env.LIMITS) return null;
  const perIp = Number(env.DAILY_PER_IP || 60);
  const total = Number(env.DAILY_TOTAL || 750);
  const ipKey = `gen:${today()}:${ip}`;
  const allKey = `gen:${today()}:all`;
  const [mine, all] = await Promise.all([env.LIMITS.get(ipKey), env.LIMITS.get(allKey)]);
  if (Number(all || 0) >= total) return "The tool has made all the pages it can make today. Come back tomorrow, or run the skill yourself.";
  if (Number(mine || 0) >= perIp) return `That's ${perIp} pages from you today, the daily limit. Come back tomorrow.`;
  const ttl = { expirationTtl: 60 * 60 * 48 };
  await Promise.all([
    env.LIMITS.put(ipKey, String(Number(mine || 0) + 1), ttl),
    env.LIMITS.put(allKey, String(Number(all || 0) + 1), ttl),
  ]);
  return null;
}

// ===== Fetching public pages =====
// Only public http(s) pages by name: no IP addresses, no local names, no other ports.
function publicUrl(raw) {
  let url;
  try {
    url = new URL(normalizeTarget(String(raw || "").slice(0, 2000)));
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) return null;
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":") || /(?:^|\.)(?:localhost|local|internal|test)$/.test(host)) return null;
  return url;
}

// Render a JS-heavy SPA with Cloudflare Browser Run when raw fetch returns thin HTML or is blocked.
async function renderHtml(env, url) {
  if (!env.BROWSER?.quickAction) return null;
  const cacheKey = `dom:${url.href}`;
  if (env.LIMITS) {
    try {
      const cached = await env.LIMITS.get(cacheKey, "json");
      if (cached?.html) return cached;
    } catch {
      // Ignore KV read errors and render live.
    }
  }
  try {
    const req = env.BROWSER.quickAction("content", {
      url: url.href,
      gotoOptions: { waitUntil: "networkidle2", timeout: 9000 },
      rejectRequestPattern: CMP_REJECT_PATTERNS,
      bestAttempt: true,
    }).catch(() => null);
    const res = await Promise.race([
      req,
      new Promise((resolve) => setTimeout(() => resolve(null), 13000)),
    ]);
    if (!res?.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    let html = "";
    let finalUrl = url.href;
    if (ct.includes("application/json")) {
      const data = await res.json();
      html = typeof data?.result === "string" ? data.result : "";
      if (typeof data?.meta?.finalUrl === "string") finalUrl = data.meta.finalUrl;
    } else {
      html = await res.text();
    }
    if (!html || html.length > 2_000_000) return null;
    const out = { url: finalUrl, html };
    if (env.LIMITS) {
      try {
        await env.LIMITS.put(cacheKey, JSON.stringify(out), { expirationTtl: 60 * 60 });
      } catch {
        // Non-fatal.
      }
    }
    return out;
  } catch {
    return null;
  }
}

async function fetchPage(env, url) {
  let page = null;
  let fetchErr = null;
  try {
    page = await fetchText(url.href, { timeoutMs: 12000, maxBytes: 2_000_000 });
  } catch (err) {
    fetchErr = err;
  }
  let rendered = false;
  const rawWords = page ? grabPage(page.text).words : 0;
  // If the page is a JS-rendered SPA (thin raw HTML) or blocked plain fetch, render it in Browser Run.
  if (!page || rawWords < 150) {
    const dom = await renderHtml(env, url);
    if (dom && (!page || grabPage(dom.html).words > rawWords)) {
      page = { url: dom.url, text: dom.html };
      rendered = true;
    }
  }
  if (!page) throw fetchErr || new Error("Couldn't read that page.");
  const hrefs = stylesheetHrefs(page.text);
  const results = await Promise.allSettled(
    hrefs.map((href) => {
      const cssUrl = publicUrl(new URL(href, page.url).href);
      return cssUrl ? fetchText(cssUrl.href, { timeoutMs: 8000, maxBytes: 1_500_000 }) : Promise.reject(new Error("not public"));
    }),
  );
  const css = [];
  const cssFailures = [];
  results.forEach((r, i) => (r.status === "fulfilled" ? css.push(r.value.text) : cssFailures.push(hrefs[i])));
  return { url: page.url, html: page.text, css, cssFailures, rendered };
}

// Block major EU/global consent management scripts and hide inline cookie modals before taking a screenshot,
// so remaking a site like finn.no captures the actual page instead of a GDPR overlay.
const CMP_REJECT_PATTERNS = [
  "/.*(sourcepoint|privacy-mgmt|onetrust|cookielaw|cookiebot|didomi|quantcast|trustarc|usercentrics|cookieyes|consentmanager).*/i",
];
const HIDE_COOKIES_CSS = `
[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],
[id*="sp_message" i],[class*="sp_message" i],[id*="onetrust" i],[id*="didomi" i],
[id*="CybotCookiebot" i],[class*="qc-cmp" i],[class*="cmp-container" i],
[aria-label*="cookie" i],[aria-label*="consent" i],[role="dialog"][aria-modal="true"] {
  display: none !important; visibility: hidden !important; opacity: 0 !important; pointer-events: none !important;
}
html, body { overflow: auto !important; position: static !important; filter: none !important; }
`;

// Best-effort screenshot of a public page via Cloudflare Browser Run, cached in KV for 1 hour so
// retries and repeat remakes don't re-spend the Free plan's 10 min/day browser budget.
async function captureScreenshot(env, url) {
  if (!env.BROWSER?.quickAction) return null;
  const cacheKey = `shot2:${url.href}`;
  if (env.LIMITS) {
    try {
      const cached = await env.LIMITS.get(cacheKey);
      if (cached) return { mediaType: "image/jpeg", data: cached };
    } catch {
      // Ignore KV read errors and try a live capture.
    }
  }
  try {
    const capture = env.BROWSER.quickAction("screenshot", {
      url: url.href,
      viewport: { width: 1280, height: 800 },
      gotoOptions: { waitUntil: "domcontentloaded", timeout: 8000 },
      waitForTimeout: 600,
      rejectRequestPattern: CMP_REJECT_PATTERNS,
      addStyleTag: [{ content: HIDE_COOKIES_CSS }],
      screenshotOptions: { type: "jpeg", quality: 75, encoding: "base64" },
      bestAttempt: true,
    }).catch(() => null);
    const res = await Promise.race([
      capture,
      new Promise((resolve) => setTimeout(() => resolve(null), 12000)),
    ]);
    if (!res?.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    let mediaType = "image/jpeg";
    let data = "";
    if (ct.includes("text/plain")) {
      const raw = (await res.text()).trim();
      const match = raw.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/i);
      if (match) {
        mediaType = match[1].toLowerCase();
        data = match[2];
      } else {
        data = raw;
      }
    } else if (ct.includes("image/")) {
      mediaType = ct.split(";")[0].trim();
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!bytes.byteLength || bytes.byteLength > 3_000_000) return null;
      data = Buffer.from(bytes).toString("base64");
    }
    if (!data || data.length > 4_000_000) return null;
    if (env.LIMITS && mediaType === "image/jpeg") {
      try {
        await env.LIMITS.put(cacheKey, data, { expirationTtl: 60 * 60 });
      } catch {
        // Non-fatal: still return the screenshot.
      }
    }
    return { mediaType, data };
  } catch {
    return null;
  }
}

// Fetch and format a public page's grab outline, cached in KV for 1 hour so pre-warming and retries skip re-fetching.
async function captureGrab(env, url) {
  const cacheKey = `grab:${url.href}`;
  if (env.LIMITS) {
    try {
      const cached = await env.LIMITS.get(cacheKey);
      if (cached) return cached;
    } catch {
      // Ignore KV read errors and fetch live.
    }
  }
  const page = await fetchText(url.href, { timeoutMs: 12000, maxBytes: 2_000_000 });
  const grab = formatGrab(grabPage(page.text), { target: url.href, finalUrl: page.url }).slice(0, 12000);
  if (env.LIMITS && grab) {
    try {
      await env.LIMITS.put(cacheKey, grab, { expirationTtl: 60 * 60 });
    } catch {
      // Non-fatal: still return the grab.
    }
  }
  return grab;
}

async function handleWarm(request, env, ctx, cors) {
  const url = publicUrl(new URL(request.url).searchParams.get("url"));
  if (!url) return json({ ok: false }, 400, cors);
  if (env.FETCH_BURST) {
    const { success } = await env.FETCH_BURST.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return json({ ok: false }, 429, cors);
  }
  ctx.waitUntil(Promise.allSettled([captureGrab(env, url), captureScreenshot(env, url)]));
  return json({ ok: true }, 202, cors);
}

async function handleShot(request, env, cors) {
  const url = publicUrl(new URL(request.url).searchParams.get("url"));
  if (!url) return json({ error: "Give a public website address." }, 400, cors);
  if (env.FETCH_BURST) {
    const { success } = await env.FETCH_BURST.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return json({ error: "Too many requests." }, 429, cors);
  }
  const shot = await captureScreenshot(env, url);
  if (!shot) return json({ error: "No screenshot available for this site." }, 404, cors);
  return new Response(Buffer.from(shot.data, "base64"), {
    headers: { "content-type": shot.mediaType, "cache-control": "public, max-age=3600", ...cors },
  });
}

// ===== Sharing generated slop (stored in LIMITS KV for 14 days) =====
const SHARE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const randomShareId = () => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => SHARE_ALPHABET[b % SHARE_ALPHABET.length]).join("");
};

async function handleShareCreate(request, env, cors) {
  if (!env.LIMITS) return json({ error: "Sharing isn't configured." }, 503, cors);
  if (env.FETCH_BURST) {
    const { success } = await env.FETCH_BURST.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return json({ error: "Too many share links at once. Wait a minute." }, 429, cors);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send JSON." }, 400, cors);
  }
  const html = typeof body?.html === "string" ? body.html : "";
  if (!html || html.length > 250_000 || !/^\s*(?:<!DOCTYPE html|<html[\s>])/i.test(html)) {
    return json({ error: "Nothing valid to share." }, 400, cors);
  }
  const name = typeof body.name === "string" ? body.name.replace(/[^a-z0-9._-]/gi, "").slice(0, 64) || "slop.html" : "slop.html";
  const m = body.meta && typeof body.meta === "object" ? body.meta : {};
  const meta = {
    beforePct: typeof m.beforePct === "number" ? Math.max(0, Math.min(100, Math.round(m.beforePct))) : null,
    elapsedSec: typeof m.elapsedSec === "string" ? m.elapsedSec.slice(0, 12) : null,
    url: typeof m.url === "string" ? m.url.slice(0, 300) : null,
  };
  const id = randomShareId();
  await env.LIMITS.put(`share:${id}`, JSON.stringify({ html, name, meta }), { expirationTtl: 60 * 60 * 24 * 14 });
  return json({ id }, 201, cors);
}

async function handleShareGet(id, env, cors) {
  if (!env.LIMITS) return json({ error: "Sharing isn't configured." }, 503, cors);
  if (!/^[a-z0-9]{8}$/.test(id)) return json({ error: "Invalid share link." }, 400, cors);
  const raw = await env.LIMITS.get(`share:${id}`);
  if (!raw) return json({ error: "That shared slop has expired or doesn't exist." }, 404, cors);
  return new Response(raw, {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", ...cors },
  });
}

async function handlePage(request, env, cors) {
  const url = publicUrl(new URL(request.url).searchParams.get("url"));
  if (!url) return json({ error: "Give a public website address, such as stripe.com." }, 400, cors);
  if (env.FETCH_BURST) {
    const { success } = await env.FETCH_BURST.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return json({ error: "Too many requests. Wait a minute and try again." }, 429, cors);
  }
  try {
    return json(await fetchPage(env, url), 200, cors);
  } catch (err) {
    return json(
      { error: `Couldn't read ${url.hostname}: ${err.message}. Some sites block automated readers; try another page.` },
      502,
      cors,
    );
  }
}

// ===== Generating a page =====
const TARGETS = /^(?:default|max|\d{1,2}|100)$/;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_IMAGE_BASE64 = 4_000_000;

function readImage(raw) {
  if (!raw || typeof raw !== "object") return null;
  let mediaType = typeof raw.mediaType === "string" ? raw.mediaType.trim().toLowerCase() : "";
  let data = typeof raw.data === "string" ? raw.data.trim() : "";
  const dataUrl = data.match(/^data:(image\/[a-z0-9+.-]+);base64,(.+)$/i);
  if (dataUrl) {
    if (!mediaType) mediaType = dataUrl[1].toLowerCase();
    data = dataUrl[2];
  }
  data = data.replace(/\s+/g, "");
  if (!IMAGE_TYPES.has(mediaType)) return { error: "Use a JPEG, PNG, WebP, or GIF image." };
  if (!data) return { error: "Add an image to sloppify first." };
  if (data.length > MAX_IMAGE_BASE64) return { error: "That image is too large. Try one under 3 MB." };
  if (!/^[A-Za-z0-9+/]+=*$/.test(data)) return { error: "That doesn't look like a valid image." };
  return { mediaType, data };
}

function readGenerateBody(body) {
  const mode = ["create", "remake", "image"].includes(body?.mode) ? body.mode : null;
  if (!mode) return { error: "Unknown mode." };
  const flavor = body.flavor === "auto" || FLAVORS.includes(body.flavor) ? body.flavor : "auto";
  const target = TARGETS.test(String(body.target)) ? String(body.target) : "default";
  const speed = body?.speed === "slow" ? "slow" : "fast";
  const subject = typeof body.subject === "string" ? body.subject.replace(/\s+/g, " ").trim().slice(0, 160) : "";
  if (mode === "create" && !subject) return { error: "Name something to ruin first." };
  let image = null;
  if (mode === "image") {
    image = readImage(body.image);
    if (!image) return { error: "Add an image to sloppify first." };
    if (image.error) return { error: image.error };
  }
  let retry;
  if (body.retry && Array.isArray(body.retry.checks)) {
    // Only the scorer's own check names and hints can come back, so a retry cannot smuggle in a prompt.
    retry = {
      pct: Math.max(0, Math.min(100, Math.round(Number(body.retry.pct) || 0))),
      checks: body.retry.checks.filter((c) => typeof c === "string").slice(0, 48).map((c) => c.slice(0, 200)),
    };
  }
  return { mode, flavor, target, speed, subject, url: body.url, image, retry };
}

// For local development without an API key (MOCK=1 in .dev.vars): replays the KnitFlow demo, without its
// inlined kit, in the same event format the Messages API streams.
function mockStream() {
  const page = MOCK_PAGE.replace(/<style data-slop-kit>[\s\S]*?<\/style>/, "<!-- slop-kit -->").replace(
    /<script data-slop-kit>[\s\S]*?<\/script>/,
    "",
  );
  const encoder = new TextEncoder();
  const event = (type, data) => encoder.encode(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  let i = 0;
  return new ReadableStream({
    async start(controller) {
      controller.enqueue(event("message_start", { message: { model: "mock", usage: { input_tokens: 0, output_tokens: 0 } } }));
      await new Promise((r) => setTimeout(r, 800));
    },
    async pull(controller) {
      if (i >= page.length) {
        controller.enqueue(event("message_delta", { delta: { stop_reason: "end_turn" }, usage: { output_tokens: Math.round(page.length / 3.5) } }));
        controller.enqueue(event("message_stop", {}));
        controller.close();
        return;
      }
      const chunk = page.slice(i, i + 400);
      i += 400;
      await new Promise((r) => setTimeout(r, 15));
      controller.enqueue(event("content_block_delta", { index: 0, delta: { type: "text_delta", text: chunk } }));
    },
  });
}

// Stream Cerebras's OpenAI-compatible response as the same Anthropic-shaped SSE events docs/app.mjs reads.
// Returns false if Cerebras rejects the request before streaming (e.g. out of credit), so we can fall back to Claude.
async function streamCerebras(env, textPrompt, screenshot, writer, encoder) {
  const userContent = screenshot
    ? [
        { type: "image_url", image_url: { url: `data:${screenshot.mediaType};base64,${screenshot.data}` } },
        { type: "text", text: textPrompt },
      ]
    : textPrompt;
  const res = await fetch("https://api.cerebras.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.CEREBRAS_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: env.FAST_MODEL || "qwen-3.8-27b",
      stream: true,
      temperature: 0.7,
      max_completion_tokens: 16384,
      reasoning_effort: "none",
      messages: [
        { role: "system", content: FAST_SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });
  if (!res.ok || !res.body) return false;

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  let finishReason = null;
  let wroteChars = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let cut;
    while ((cut = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, cut).trim();
      buf = buf.slice(cut + 1);
      if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
      const chunk = JSON.parse(line.slice(6));
      if (chunk.error) {
        if (!wroteChars) return false;
        throw new Error(chunk.error?.message || "Instant slop stopped with an error.");
      }
      const choice = chunk.choices?.[0];
      if (choice?.finish_reason) finishReason = choice.finish_reason;
      const text = choice?.delta?.content;
      if (text) {
        wroteChars += text.length;
        await writer.write(
          encoder.encode(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text } })}\n\n`),
        );
      }
    }
  }
  // Empty stream (e.g. transient provider hiccup or filter): leave writer open so caller falls back to Claude.
  if (!wroteChars) return false;
  const stop_reason = finishReason === "length" ? "max_tokens" : "end_turn";
  await writer.write(encoder.encode(`event: message_delta\ndata: ${JSON.stringify({ type: "message_delta", delta: { stop_reason } })}\n\n`));
  await writer.write(encoder.encode(`event: message_stop\ndata: {"type":"message_stop"}\n\n`));
  await writer.close();
  return true;
}

// The response is a server-sent event stream: a few "sloppify" events of our own (status, errors), then
// the model's stream. Instant mode runs on Cerebras (~2,400 tok/s) with automatic fallback to Claude Haiku.
function generate(env, params) {
  const encoder = new TextEncoder();
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const send = (event) => writer.write(encoder.encode(`event: sloppify\ndata: ${JSON.stringify(event)}\n\n`));

  const run = async () => {
    try {
      let grab;
      let screenshot = null;
      if (params.mode === "remake") {
        const url = publicUrl(params.url);
        if (!url) throw new Error("Give a public website address, such as stripe.com.");
        await send({ type: "status", phase: "reading", message: `Reading ${url.hostname}` });
        const [grabResult, shotResult] = await Promise.allSettled([
          captureGrab(env, url),
          captureScreenshot(env, url),
        ]);
        screenshot = shotResult.status === "fulfilled" ? shotResult.value : null;
        if (grabResult.status === "fulfilled") {
          grab = grabResult.value;
          params.url = url.href;
        } else if (screenshot) {
          // Raw fetch was blocked, but the headless browser captured the page: remake from the screenshot.
          params.url = url.href;
        } else {
          throw grabResult.reason;
        }
      } else if (params.mode === "image") {
        screenshot = params.image;
      }
      const useFast = params.speed === "fast" && Boolean(env.CEREBRAS_API_KEY);
      await send({
        type: "status",
        phase: "thinking",
        message: useFast ? "Extruding instant slop" : "Claude is planning the slop",
      });

      if (env.MOCK === "1") {
        await writer.releaseLock();
        await mockStream().pipeTo(writable);
        return;
      }
      const textPrompt = userMessage({ ...params, grab, hasScreenshot: Boolean(screenshot) });
      if (useFast) {
        const ok = await streamCerebras(env, textPrompt, screenshot, writer, encoder).catch(() => false);
        if (ok) return;
        if (!env.ANTHROPIC_API_KEY) throw new Error("Instant slop couldn't be reached right now. Try again in a minute.");
        await send({ type: "status", phase: "thinking", message: "Instant slop is busy — switching to slow-cooked Claude" });
      }
      const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
      const model = env.MODEL || "claude-haiku-5-5";
      const content = screenshot
        ? [
            { type: "image", source: { type: "base64", media_type: screenshot.mediaType, data: screenshot.data } },
            { type: "text", text: textPrompt },
          ]
        : textPrompt;
      const body = {
        model,
        max_tokens: 32000,
        stream: true,
        output_config: { effort: env.EFFORT || "medium" },
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral", ttl: "1h" } }],
        messages: [{ role: "user", content }],
      };
      // Refusal fallbacks exist on Sonnet and Opus, not on Haiku.
      if (!model.startsWith("claude-haiku")) {
        body.betas = ["server-side-fallback-2026-07-01"];
        body.fallbacks = "default";
      }
      const response = await client.beta.messages.create(body).asResponse();
      await writer.releaseLock();
      await response.body.pipeTo(writable);
    } catch (err) {
      const status = err?.status;
      const message =
        status === 429 || status === 529
          ? "Claude is busy right now. Try again in a minute."
          : status === 400 && /credit|balance/i.test(err.message)
            ? "The tool has run out of API credit for now. Try again later, or run the skill yourself."
            : err.message || "Something went wrong.";
      try {
        await send({ type: "error", message });
        await writer.close();
      } catch {
        // The stream was already handed to Claude's response, which closes it.
      }
    }
  };
  // Keep the Worker alive until the stream is done, while the response starts flowing at once.
  return { readable, done: run() };
}

async function handleGenerate(request, env, ctx, cors) {
  if (!env.ANTHROPIC_API_KEY && !env.CEREBRAS_API_KEY) return json({ error: "The tool isn't set up with an API key yet." }, 503, cors);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send JSON." }, 400, cors);
  }
  const params = readGenerateBody(body);
  if (params.error) return json({ error: params.error }, 400, cors);
  const limited = await takeGeneration(env, request.headers.get("cf-connecting-ip") || "unknown");
  if (limited) return json({ error: limited }, 429, cors);
  const { readable, done } = generate(env, params);
  ctx.waitUntil(done);
  return new Response(readable, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", ...cors },
  });
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request, env);
    const { pathname } = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (pathname === "/api/page" && request.method === "GET") return handlePage(request, env, cors);
    if (pathname === "/api/warm" && request.method === "GET") return handleWarm(request, env, ctx, cors);
    if (pathname === "/api/shot" && request.method === "GET") return handleShot(request, env, cors);
    if (pathname === "/api/share" && request.method === "POST") return handleShareCreate(request, env, cors);
    if (pathname.startsWith("/api/share/") && request.method === "GET") return handleShareGet(pathname.slice(11), env, cors);
    if (pathname === "/api/generate" && request.method === "POST") return handleGenerate(request, env, ctx, cors);
    if (pathname === "/") return new Response("sloppify API. The tool lives at https://mjlading.github.io/sloppify/\n");
    return json({ error: "Not found." }, 404, cors);
  },
};
