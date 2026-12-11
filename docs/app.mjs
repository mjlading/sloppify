// The sloppify web tool. The Worker writes pages with Claude and fetches sites; everything else (adding the
// slop kit, scoring, previewing) happens here in the browser, with the same code the skill's scripts use.

import { parseGoal, scorePage } from "./vendor/slop-core.mjs";
import { inlineKit } from "./vendor/inline-core.mjs";

const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const API = LOCAL ? "http://127.0.0.1:8771" : document.querySelector('meta[name="sloppify-api"]').content;
const $ = (id) => document.getElementById(id);

// ===== Tagline: a random one per visit, then a new one every few seconds =====
// Each fits on one line on a laptop, so swapping them never moves the layout.
const TAGLINES = [
  "Industrial-grade AI slop, made on purpose.",
  "Every gradient. No substance.",
  "Technically a website.",
  "Zero taste, infinite throughput.",
  "The exact site you were afraid it would build.",
  "We automated the part nobody wanted.",
  "Three sparkles and a dark mode, on demand.",
  "Rounded corners for a flat idea.",
  "Waitlist energy, zero waitlist.",
  "Reimagining the art of saying nothing.",
  "Elevate your workflow, whatever that means.",
  "Approved by no one. Deployed immediately.",
  "The internet had too much signal anyway.",
  "Finally, a faster way to produce nothing.",
  "Boiled a small lake for this landing page.",
  "Turning fresh aquifers into purple gradients.",
  "Warming the planet one glass card at a time.",
  "A small town dimmed so this div could glow.",
  "P(doom) is low. P(slop) is 100%.",
  "Superintelligence, spent on a pricing table.",
  "AGI was achieved. It built a SaaS waitlist.",
  "Humanity's last invention: another dark mode.",
  "Misaligned, but in a tasteful lilac.",
  "Lovable, if nobody loved the brief.",
  "Shopify for ideas that shouldn't be sold.",
  "Dropshipping vibes, straight from the weights.",
  "Vibe-coded at 2,400 tokens a second.",
  "Trained on the whole internet. Kept the worst.",
  "What if every website looked like a vape?",
  "Made with love, by a matrix multiplication.",
  "Dead internet theory, now interactive.",
  "A monument to nobody asking for this.",
  "Your designer just felt a chill.",
  "The uncanny valley, with border-radius: 24px.",
  "Now with 0% human fingerprints.",
  "If a LinkedIn post were a CSS file.",
  "We gave a billion-dollar chip a box shadow.",
  "I came, I prompted, I shipped.",
  "Slop at the speed of thought.",
];
{
  const lede = document.querySelector(".lede");
  const order = [...TAGLINES].sort(() => Math.random() - 0.5);
  let i = 0;
  lede.textContent = order[0];
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setInterval(() => {
      if (lede.matches(":hover") || document.hidden) return;
      lede.classList.add("swapping");
      setTimeout(() => {
        i = (i + 1) % order.length;
        lede.textContent = order[i];
        lede.classList.remove("swapping");
      }, 220);
    }, 8000);
  }
}

// ===== Mode switch (a tablist with arrow-key navigation) =====
const tabs = [...document.querySelectorAll('[role="tab"]')];
const selectTab = (tab, focus = false) => {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = !on;
  }
  if (focus) tab.focus();
  history.replaceState(null, "", `#${tab.id.slice(4)}`);
};
for (const tab of tabs) {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(tab);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    selectTab(tabs[(next + tabs.length) % tabs.length], true);
  });
}
const fromHash = tabs.find((t) => t.id === `tab-${location.hash.slice(1)}`);
if (fromHash) selectTab(fromHash);

// Typing a percentage picks the "About N%" option.
for (const n of document.querySelectorAll('input[name="exact"]')) {
  n.addEventListener("focus", () => (n.closest("label").querySelector('input[type="radio"]').checked = true));
}

// Pre-warm the Browser Run screenshot + page grab on "Sloppify a site" once the visitor pastes a URL or
// clicks away to pick options — $0 LLM cost, shaves ~3–4 s off the remake.
const warmed = new Set();
const warmUrl = (raw) => {
  const clean = raw.trim().replace(/^https?:\/\//i, "").toLowerCase();
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/.*)?$/.test(clean) || warmed.has(clean)) return;
  warmed.add(clean);
  fetch(`${API}/api/warm?url=${encodeURIComponent(raw.trim())}`).catch(() => {});
};
const remakeUrl = document.querySelector('#panel-remake input[name="url"]');
if (remakeUrl) {
  remakeUrl.addEventListener("blur", () => warmUrl(remakeUrl.value));
  remakeUrl.addEventListener("paste", () => setTimeout(() => warmUrl(remakeUrl.value), 50));
}

// ===== Image input (file picker, drag-and-drop, clipboard paste) =====
const MAX_IMAGE_DIM = 1280;
let selectedImage = null;

function prepareImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const origW = img.naturalWidth || img.width;
      const origH = img.naturalHeight || img.height;
      if (!origW || !origH) return reject(new Error("Couldn't read that image."));
      const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(origW, origH));
      const w = Math.max(1, Math.round(origW * scale));
      const h = Math.max(1, Math.round(origH * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");

      let mediaType = "image/jpeg";
      let dataUrl = "";
      if (file.type === "image/png") {
        ctx.drawImage(img, 0, 0, w, h);
        const pngUrl = canvas.toDataURL("image/png");
        if (pngUrl.length <= 1_200_000) {
          mediaType = "image/png";
          dataUrl = pngUrl;
        }
      }
      if (!dataUrl) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        if (dataUrl.length > 2_500_000) dataUrl = canvas.toDataURL("image/jpeg", 0.68);
      }
      const comma = dataUrl.indexOf(",");
      const data = comma >= 0 ? dataUrl.slice(comma + 1) : "";
      if (!data || data.length > 3_800_000) return reject(new Error("That image is too large. Try a smaller one."));
      resolve({
        mediaType,
        data,
        dataUrl,
        name: file.name || "pasted-image.png",
        width: origW,
        height: origH,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Couldn't read that image. Try a PNG, JPEG, WebP, or GIF."));
    };
    img.src = objectUrl;
  });
}

function clearImage() {
  selectedImage = null;
  const input = $("image-input");
  if (input) input.value = "";
  $("image-thumb")?.removeAttribute("src");
  if ($("image-empty")) $("image-empty").hidden = false;
  if ($("image-preview")) $("image-preview").hidden = true;
  $("image-dropzone")?.classList.remove("has-image");
}

async function setImageFile(file) {
  if (!file) return;
  if (file.type && !file.type.startsWith("image/")) {
    setStatus("Pick an image file (PNG, JPEG, WebP, or GIF).", true);
    return;
  }
  try {
    const prepared = await prepareImage(file);
    selectedImage = prepared;
    $("image-thumb").src = prepared.dataUrl;
    $("image-name").textContent = prepared.name;
    $("image-dims").textContent = `${prepared.width} × ${prepared.height}`;
    $("image-empty").hidden = true;
    $("image-preview").hidden = false;
    $("image-dropzone").classList.add("has-image");
    if ($("status").classList.contains("error")) setStatus("");
  } catch (err) {
    clearImage();
    setStatus(err.message, true);
  }
}

const imageInput = $("image-input");
const imageDropzone = $("image-dropzone");
if (imageInput && imageDropzone) {
  imageInput.addEventListener("change", () => {
    const file = imageInput.files?.[0];
    if (file) setImageFile(file);
  });
  $("image-change").addEventListener("click", () => imageInput.click());
  $("image-clear").addEventListener("click", clearImage);

  let dragDepth = 0;
  imageDropzone.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth++;
    imageDropzone.classList.add("dragging");
  });
  imageDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });
  imageDropzone.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) imageDropzone.classList.remove("dragging");
  });
  imageDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    imageDropzone.classList.remove("dragging");
    const file = e.dataTransfer?.files?.[0];
    if (file) setImageFile(file);
  });
  document.addEventListener("paste", (e) => {
    if ($("panel-image")?.hidden) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          setImageFile(file);
          return;
        }
      }
    }
  });
}

// ===== Shared pieces =====
let kit;
const loadKit = async () =>
  (kit ??= Promise.all(["vendor/slop-kit.css", "vendor/slop-kit.js"].map((f) => fetch(f).then((r) => r.text()))).then(
    ([css, js]) => ({ css, js }),
  ));
// Prefetch the kit in the background so it is ready before the user clicks submit.
loadKit().catch(() => {});

const VERDICTS = {
  100: "Maximum slop",
  75: "Certified slop",
  50: "Sloppy",
  25: "A dash of slop",
  0: "Suspiciously human",
};
const verdict = (score) => VERDICTS[score.level.at];

const setStatus = (text, error = false) => {
  $("stage-head").hidden = false;
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
};

const setCompare = (on) => {
  $("compare").hidden = !on;
  const btn = $("toggle-compare");
  btn.setAttribute("aria-pressed", String(on));
  btn.textContent = on ? "Hide compare" : "Compare";
  if (on) {
    $("compare-range").value = "50";
    $("compare").style.setProperty("--pos", "50%");
  }
};
$("compare-range").addEventListener("input", (e) => {
  $("compare").style.setProperty("--pos", `${e.target.value}%`);
});
$("toggle-compare").addEventListener("click", () => {
  if ($("compare").hidden) {
    if (stageView !== "frame") setView("frame");
    setCompare(true);
  } else {
    setCompare(false);
  }
});

const loadCompareImage = (src, { contain = false } = {}) => {
  const btn = $("toggle-compare");
  btn.hidden = true;
  setCompare(false);
  $("compare").classList.toggle("contain", contain);
  if (!src) return;
  const img = $("compare-img");
  img.onload = () => { btn.hidden = false; };
  img.onerror = () => { btn.hidden = true; };
  img.src = src;
  if (img.complete && img.naturalWidth) btn.hidden = false;
};
const loadCompareShot = (url) => loadCompareImage(url ? `${API}/api/shot?url=${encodeURIComponent(url)}` : "", { contain: false });

// The stage shows one thing at a time: the idle message, the slop itself, or the list of checks.
let checksLabel = "See all checks";
let stageView = "idle";
const setView = (view) => {
  const wasFrame = stageView === "frame";
  stageView = view;
  if (view !== "frame") setCompare(false);
  $("idle").hidden = view !== "idle";
  $("checks").hidden = view !== "checks";
  syncFrames();
  // Back from the checks list, the slop frame returns from display: none.
  if (view === "frame" && !wasFrame) nudgeFrame(frames[activeIdx]);
  const toggle = $("toggle-checks");
  toggle.setAttribute("aria-expanded", String(view === "checks"));
  toggle.textContent = view === "checks" ? "Back to the slop" : checksLabel;
};
$("toggle-checks").addEventListener("click", () => setView($("checks").hidden ? "checks" : "frame"));

const resetResult = () => {
  for (const id of ["scorebar", "tools", "toggle-checks", "toggle-compare", "share", "bench"]) $(id).hidden = true;
  setCompare(false);
  $("compare").classList.remove("contain");
  $("compare-img").removeAttribute("src");
  clearTimeout(swapTimer);
  renderSeq++;
  pendingIdx = -1;
  current = { html: "", name: "slop.html", shareId: null, meta: null };
  for (const f of frames) {
    f.dataset.seq = "";
    f.dataset.loadedSeq = "";
    f.removeAttribute("srcdoc");
  }
  setView("idle");
  setStatus("");
};

const readTarget = (form) => {
  const choice = form.querySelector('input[name="target"]:checked').value;
  if (choice !== "exact") return choice;
  const n = Math.round(Number(form.querySelector('input[name="exact"]').value) / 5) * 5;
  return String(Math.max(5, Math.min(95, n || 30)));
};
const goalFor = (target) => parseGoal(target === "default" ? "50+" : target === "max" ? "100" : target);
const describeGoal = (target) =>
  target === "default" ? "50% or more" : target === "max" ? "every check" : `about ${target}%`;
const onTarget = (score) => !score.targetNote || score.targetNote.includes("reached");

async function apiError(res) {
  try {
    return (await res.json()).error || `The tool answered ${res.status}.`;
  } catch {
    return `The tool answered ${res.status}.`;
  }
}

async function fetchPage(url) {
  const res = await fetch(`${API}/api/page?url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error(await apiError(res));
  return res.json();
}

// ===== Reading Claude's stream =====
// The Worker sends its own "sloppify" events, then the Messages API's event stream untouched.
async function streamPage(body, onProgress) {
  const res = await fetch(`${API}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await apiError(res));

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let text = "";
  let stopReason;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let cut;
    while ((cut = buffer.indexOf("\n\n")) >= 0) {
      const raw = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const event = raw.match(/^event: (.*)$/m)?.[1];
      const data = raw.match(/^data: (.*)$/m)?.[1];
      if (!data) continue;
      const msg = JSON.parse(data);
      if (event === "sloppify") {
        if (msg.type === "error") throw new Error(msg.message);
        onProgress({ phase: msg.phase, message: msg.message, text });
      } else if (msg.type === "content_block_delta" && msg.delta?.type === "text_delta") {
        text += msg.delta.text;
        onProgress({ phase: "writing", text });
      } else if (msg.type === "message_delta") {
        stopReason = msg.delta?.stop_reason ?? stopReason;
      } else if (msg.type === "error") {
        throw new Error(msg.error?.type === "overloaded_error" ? "Claude is busy making someone else's slop. Try again in a minute." : msg.error?.message || "Claude stopped with an error.");
      }
    }
  }
  if (stopReason === "refusal") throw new Error("Claude declined to make this one. Try another subject.");
  if (stopReason === "max_tokens") throw new Error("The slop came out too long to finish. Try again.");
  return text;
}

// The page says what it is (a landing page, an app screen...), so it is scored against that kind's checks.
const PAGE_KINDS = ["landing", "app", "dashboard", "deck"];
const pageKind = (html) => {
  const kind = html.match(/<meta\s+name=["']sloppify-kind["']\s+content=["']([a-z]+)["']/i)?.[1]?.toLowerCase();
  return PAGE_KINDS.includes(kind) ? kind : "landing";
};

// A half-written page, cut back to a point where it renders as a page: never inside a script, style,
// comment or tag, which would otherwise spill their contents onto the screen as text.
const previewable = (text) => {
  let s = text.slice(Math.max(0, text.search(/<!DOCTYPE html|<html[\s>]/i)));
  for (const [open, close] of [["<script", "</script"], ["<style", "</style"], ["<!--", "-->"], ["<textarea", "</textarea"], ["<title", "</title"]]) {
    const o = s.toLowerCase().lastIndexOf(open);
    if (o > s.toLowerCase().lastIndexOf(close)) s = s.slice(0, o);
  }
  const lt = s.lastIndexOf("<");
  if (lt > s.lastIndexOf(">")) s = s.slice(0, lt);
  return s;
};

// Claude is asked for the document alone; this trims anything around it, just in case.
const extractHtml = (text) => {
  const start = text.search(/<!DOCTYPE html|<html[\s>]/i);
  const end = text.lastIndexOf("</html>");
  if (start < 0) throw new Error("The reply wasn't slop, or even a web page. Try again.");
  return text.slice(start, end > start ? end + 7 : undefined);
};

// ===== Slop Seismograph (real measured sites + visitor's own local scans) =====
// Real sites practically span 0–50%; 50–100% is pure Sloppify territory, so the seismograph gives
// 0–50% generous vertical resolution (0–112px) and compresses 50–100% above the 50% fault line (112–158px).
const BENCHMARKS = [
  { label: "paulgraham.com", short: "paulgraham", pct: 0 },
  { label: "wikipedia.org", short: "wikipedia", pct: 6 },
  { label: "finn.no", short: "finn.no", pct: 10 },
  { label: "linear.app", short: "linear", pct: 17 },
  { label: "stripe.com", short: "stripe", pct: 23 },
  { label: "shopify.com", short: "shopify", pct: 30 },
  { label: "replit.com", short: "replit", pct: 36 },
  { label: "suno.com", short: "suno.com", pct: 46 },
  { label: "KnitFlow demo", short: "KnitFlow", pct: 100, ceiling: true },
];
const SCAN_STORE_KEY = "sloppify.scans.v1";
const readScans = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SCAN_STORE_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((s) => typeof s?.label === "string" && typeof s?.pct === "number").slice(0, 4) : [];
  } catch {
    return [];
  }
};
const saveScan = (label, pct) => {
  const key = label.toLowerCase();
  const next = [{ label, pct }, ...readScans().filter((s) => s.label.toLowerCase() !== key)].slice(0, 4);
  try { localStorage.setItem(SCAN_STORE_KEY, JSON.stringify(next)); } catch {}
};
const hostLabel = (raw) => {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return u.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return raw.trim().slice(0, 32);
  }
};
const shortLabel = (label) => label.replace(/\s*\(sloppified\)$/i, " ✨").replace(/\.(com|org|app|dev|io|ai|net)$/i, "");
const stemHeightPx = (pct) => {
  const p = Math.max(0, Math.min(100, pct));
  if (p <= 50) return Math.round((p / 50) * 112);
  return Math.round(112 + ((p - 50) / 50) * 46);
};

let lastBench = null;
function renderBenchmark({ label, pct, record = false }) {
  if (record && label) saveScan(label, pct);
  lastBench = { label, pct };
  const host = $("bench");
  const scans = readScans();
  const byKey = new Map();
  for (const b of BENCHMARKS) byKey.set(b.label.toLowerCase(), { ...b, kind: b.ceiling ? "ceiling" : "ref" });
  for (const s of scans) {
    const k = s.label.toLowerCase();
    byKey.set(k, { label: s.label, short: shortLabel(s.label), pct: s.pct, kind: "mine" });
  }
  const curKey = label.toLowerCase();
  byKey.set(curKey, { label, short: shortLabel(label), pct, kind: "current" });

  const rows = [...byKey.values()].sort((a, b) => {
    if (a.kind === "ceiling" && b.kind !== "ceiling") return 1;
    if (b.kind === "ceiling" && a.kind !== "ceiling") return -1;
    return a.pct - b.pct || a.label.localeCompare(b.label);
  });

  host.replaceChildren();
  const head = document.createElement("div");
  head.className = "bench-head";
  const h = document.createElement("h3");
  h.textContent = "Slop Seismograph";
  head.append(h);

  const hasOtherScans = scans.some((s) => s.label.toLowerCase() !== curKey);
  if (scans.length) {
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "bench-clear";
    clear.textContent = "Clear your scans";
    clear.addEventListener("click", () => {
      try { localStorage.removeItem(SCAN_STORE_KEY); } catch {}
      if (lastBench) renderBenchmark({ ...lastBench, record: false });
    });
    head.append(clear);
  }

  const scroll = document.createElement("div");
  scroll.className = "seismo-scroll";
  const plot = document.createElement("div");
  plot.className = "seismo-plot";
  plot.style.setProperty("--cols", String(rows.length));

  const fault = document.createElement("div");
  fault.className = "seismo-fault";
  const faultText = document.createElement("span");
  faultText.textContent = "50% · Sloppify territory ↑";
  fault.append(faultText);

  const stems = document.createElement("div");
  stems.className = "seismo-stems";
  const labels = document.createElement("div");
  labels.className = "seismo-labels";

  for (const r of rows) {
    const col = document.createElement("div");
    col.className = `seismo-col ${r.kind}`;
    col.title = `${r.label} — ${r.pct}%`;
    const val = document.createElement("span");
    val.className = "seismo-val";
    val.textContent = `${r.pct}%`;
    const cap = document.createElement("span");
    cap.className = "seismo-cap";
    const stem = document.createElement("span");
    stem.className = "seismo-stem";
    stem.style.setProperty("--h", `${stemHeightPx(r.pct)}px`);
    col.append(val, cap, stem);
    stems.append(col);

    const lbl = document.createElement("span");
    lbl.className = r.kind;
    lbl.textContent = r.short || r.label;
    lbl.title = `${r.label} — ${r.pct}%`;
    labels.append(lbl);
  }

  const stage = document.createElement("div");
  stage.className = "seismo-stage";
  stage.append(fault, stems);
  plot.append(stage, labels);
  scroll.append(plot);

  const legend = document.createElement("div");
  legend.className = "bench-legend";
  const addKey = (cls, text) => {
    const s = document.createElement("span");
    const sw = document.createElement("i");
    sw.className = `bench-swatch ${cls}`;
    s.append(sw, document.createTextNode(text));
    legend.append(s);
  };
  addKey("current", "This page");
  addKey("", "Real sites");
  if (hasOtherScans) addKey("mine", "Your earlier scans");
  addKey("ceiling", "Synthetic 100%");

  host.append(head, scroll, legend);
  host.hidden = false;
}

// ===== Showing results =====
function showScore(score, { before, beforePct, elapsedSec, benchLabel, recordScan = false } = {}) {
  const bar = $("scorebar");
  bar.replaceChildren();
  const box = document.createElement("div");
  box.className = "score";
  box.innerHTML = `<span class="pct"></span><span class="verdict"></span>`;
  box.querySelector(".pct").textContent = `${score.pct}%`;
  box.querySelector(".verdict").textContent = verdict(score);
  const parts = [];
  const origPct = before ? before.pct : typeof beforePct === "number" ? beforePct : null;
  if (origPct !== null) parts.push(`The original: ${origPct}%.`);
  if (elapsedSec) parts.push(`Made in ${elapsedSec} s.`);
  if (parts.length) {
    const was = document.createElement("span");
    was.className = "was";
    was.textContent = parts.join(" · ");
    box.append(was);
  }
  bar.replaceChildren(...box.childNodes);
  bar.hidden = false;
  showChecks(score);
  if (benchLabel) renderBenchmark({ label: benchLabel, pct: score.pct, record: recordScan });
}
const thinNote = (score) =>
  score.thin
    ? ` Only ${score.words} words came back: the page probably renders with JavaScript. Paste its HTML instead.`
    : "";

function showChecks(score) {
  const list = $("checks-list");
  list.replaceChildren();
  for (const group of ["Visual", "Structure", "Motion", "Copy"]) {
    const rows = score.results.filter((r) => r.group === group);
    if (!rows.length) continue;
    const section = document.createElement("section");
    section.className = "check-group";
    const h = document.createElement("h3");
    h.textContent = group;
    const ul = document.createElement("ul");
    for (const r of rows) {
      const full = score.audit ? r.credit >= 1 : r.pass;
      const li = document.createElement("li");
      li.className = full ? "hit" : "miss";
      const mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = full ? "✓" : r.credit > 0 ? "~" : "✗";
      mark.setAttribute("aria-label", full ? "present" : r.credit > 0 ? "a trace" : "absent");
      const label = document.createElement("span");
      label.className = "label-text";
      label.textContent = r.label;
      const count = document.createElement("span");
      count.className = "count";
      count.textContent = `${r.n} / ${r.min}`;
      li.append(mark, label, count);
      if (score.audit && r.examples.length) {
        const ev = document.createElement("span");
        ev.className = "evidence";
        ev.textContent = r.examples.map((e) => `“${e}”`).join("  ");
        li.append(ev);
      }
      ul.append(li);
    }
    section.append(h, ul);
    list.append(section);
  }
  checksLabel = `See all ${score.total} checks`;
  $("toggle-checks").hidden = false;
  $("toggle-checks").textContent = checksLabel;
}

// Injected into the preview iframe only (not downloads), so links or forms inside generated slop can never
// navigate the preview away — e.g. to this tool itself via srcdoc's inherited base URL.
const PREVIEW_GUARD = `<script>(()=>{
addEventListener("click",e=>{
const a=e.target.closest?.("a[href],area[href]");
if(!a)return;
e.preventDefault();
const h=a.getAttribute("href").trim();
if(h.length>1&&h.startsWith("#")){
let id=h.slice(1);
try{id=decodeURIComponent(id);}catch{}
(document.getElementById(id)||document.getElementsByName(id)[0])?.scrollIntoView({behavior:"smooth"});
}
},true);
addEventListener("submit",e=>e.preventDefault(),true);
})();</script>`;

const previewHtml = (html) =>
  html.includes('<meta charset="UTF-8">')
    ? html.replace('<meta charset="UTF-8">', () => `<meta charset="UTF-8">\n${PREVIEW_GUARD}`)
    : `${PREVIEW_GUARD}\n${html}`;

// Double-buffered iframes: streaming previews paint in the hidden back buffer and swap on load with zero white flash.
const frontFrame = $("frame");
const backFrame = frontFrame.cloneNode();
backFrame.removeAttribute("id");
backFrame.hidden = true;
frontFrame.after(backFrame);

const frames = [frontFrame, backFrame];
let activeIdx = 0;
let pendingIdx = -1;
let renderSeq = 0;
let swapTimer = 0;
let current = { html: "", name: "slop.html", shareId: null, meta: null };
let lastRestore = 0;

function syncFrames() {
  frames.forEach((f, i) => {
    const isActive = i === activeIdx;
    const isPending = i === pendingIdx && !isActive;
    // The sandboxed preview runs out of process, and Chromium can leave such an iframe blank after it comes
    // back from display: none. So inside the slop view neither frame is ever hidden: the spare one waits,
    // empty, at opacity 0, and the pending one paints ON TOP at opacity 0 so it is never culled behind the other.
    f.hidden = stageView !== "frame";
    f.style.zIndex = isPending ? "2" : isActive ? "1" : "0";
    f.style.opacity = isActive ? "1" : "0";
    f.style.pointerEvents = isActive ? "auto" : "none";
  });
}

// Chromium sometimes keeps showing a stale, blank surface for a swapped-in out-of-process iframe until
// something resizes it (opening DevTools does). Shrink it by a pixel for one frame so it presents its paint.
function nudgeFrame(f) {
  f.style.height = "calc(100% - 1px)";
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.height = ""; }));
}

function commitSwap(i, seq) {
  if (i !== pendingIdx || seq !== renderSeq) return;
  clearTimeout(swapTimer);
  activeIdx = i;
  pendingIdx = -1;
  syncFrames();
  // Empty the frame that just went out of view, so its animations stop running behind the slop.
  const spare = frames[1 - i];
  spare.dataset.seq = "";
  spare.removeAttribute("srcdoc");
  nudgeFrame(frames[i]);
}

// Swap the back buffer in once painted; if the active frame ever navigates unexpectedly, restore the slop.
frames.forEach((f, i) => {
  f.addEventListener("load", () => {
    const seq = Number(f.dataset.seq || 0);
    // First load for this render sequence (may arrive after the 250 ms fallback swap if external fonts are slow).
    if (seq && Number(f.dataset.loadedSeq || 0) !== seq) {
      f.dataset.loadedSeq = String(seq);
      // The 250 ms fallback may already have swapped this frame in before it finished loading.
      if (i === activeIdx && i !== pendingIdx) nudgeFrame(f);
      else commitSwap(i, seq);
      return;
    }
    if (i !== activeIdx || !current.html || Date.now() - lastRestore < 500) return;
    lastRestore = Date.now();
    const nextSeq = ++renderSeq;
    pendingIdx = i;
    f.dataset.seq = String(nextSeq);
    f.dataset.loadedSeq = "";
    f.srcdoc = previewHtml(current.html);
  });
});

function showPage(html, name, { streaming = false, meta = null, shareId = null } = {}) {
  if (streaming && pendingIdx !== -1) return;
  current = { html, name, shareId: streaming ? null : shareId, meta: streaming ? null : meta };
  // Never hide the very first frame behind a blank iframe; double-buffer only once a frame is already on screen.
  const hasVisibleFrame = frames[activeIdx].hasAttribute("srcdoc");
  const target = hasVisibleFrame ? 1 - activeIdx : activeIdx;
  const seq = ++renderSeq;
  clearTimeout(swapTimer);
  pendingIdx = target;
  frames[target].dataset.seq = String(seq);
  frames[target].dataset.loadedSeq = "";
  if ($("checks").hidden) setView("frame");
  else syncFrames();
  frames[target].srcdoc = previewHtml(html);
  // Don't wait forever if an external font @import stalls window.onload (e.g. Brave Shields / slow network).
  swapTimer = setTimeout(() => commitSwap(target, seq), 250);
  if (!streaming) {
    $("tools").hidden = false;
    $("open").hidden = $("download").hidden = $("share").hidden = false;
    $("share").textContent = "Share link";
    $("share").disabled = false;
  }
}
$("share").addEventListener("click", async () => {
  const btn = $("share");
  if (!current.html) return;
  btn.disabled = true;
  btn.textContent = "Saving…";
  try {
    let id = current.shareId;
    if (!id) {
      const res = await fetch(`${API}/api/share`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ html: current.html, name: current.name, meta: current.meta }),
      });
      if (!res.ok) throw new Error(await apiError(res));
      ({ id } = await res.json());
      current.shareId = id;
    }
    const shareUrl = `${location.origin}${location.pathname}#s=${id}`;
    history.replaceState(null, "", `#s=${id}`);
    try {
      await navigator.clipboard.writeText(shareUrl);
      btn.textContent = "Link copied";
    } catch {
      btn.textContent = "Link ready (in URL bar)";
    }
    setTimeout(() => {
      btn.textContent = "Share link";
      btn.disabled = false;
    }, 2400);
  } catch (err) {
    setStatus(err.message, true);
    btn.textContent = "Share link";
    btn.disabled = false;
  }
});
$("open").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([current.html], { type: "text/html" }));
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
});
$("download").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([current.html], { type: "text/html" }));
  a.download = current.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
});

const slug = (s) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);

// ===== Make a page / sloppify a site / sloppify an image =====
async function generate(form) {
  const mode = form.dataset.mode;
  const target = readTarget(form);
  const goal = goalFor(target);
  const flavor = form.querySelector('input[name="flavor"]:checked').value;
  const speed = form.querySelector('input[name="speed"]:checked')?.value || "fast";
  const subject = form.elements.subject?.value.trim() ?? "";
  const url = form.elements.url?.value.trim() ?? "";
  let image;
  let compareDataUrl = null;
  let imageLabel = "";
  if (mode === "image") {
    if (!selectedImage) throw new Error("Choose, drop, or paste an image first.");
    image = { mediaType: selectedImage.mediaType, data: selectedImage.data };
    compareDataUrl = selectedImage.dataUrl;
    imageLabel = selectedImage.name.replace(/\.[^.]+$/, "");
  }
  const name =
    mode === "remake"
      ? `${slug(url)}-sloppified.html`
      : mode === "image"
        ? `${slug(subject || imageLabel) || "image"}-sloppified.html`
        : `${slug(subject) || "slop-page"}.html`;

  const { css, js } = await loadKit();
  const before = mode === "remake" ? fetchPage(url).then((p) => scorePage({ html: p.html, linkedCss: p.css, audit: true, fetched: true })) : null;
  before?.catch(() => {}); // a site that blocks our reader just has no "before" score

  const started = Date.now();
  let retry;
  let score;
  let page;
  for (let attempt = 1; attempt <= 2; attempt++) {
    let lastPreview = 0;
    const text = await streamPage({ mode, subject, url, image, flavor, target, speed, retry }, ({ phase, message, text }) => {
      const secs = Math.round((Date.now() - started) / 1000);
      const again = attempt > 1 ? ", take two" : "";
      if (phase === "writing") {
        setStatus(`Generating slop${again}: ${(text.length / 1024).toFixed(0)} KB so far, ${secs} s.`);
        // Paint CSS-only snapshots into the back buffer every ~300 ms for flicker-free streaming;
        // slop-kit.js runs once on the final frame so scroll reveals don't restart mid-stream.
        if (Date.now() - lastPreview > 300 && /<body/i.test(text)) {
          lastPreview = Date.now();
          showPage(inlineKit(previewable(text), { css, js: "" }), name, { streaming: true });
        }
      } else {
        const said = { reading: message, thinking: message || "Planning the slop" }[phase] ?? message;
        setStatus(`${said}${again}…`);
      }
    });
    page = inlineKit(extractHtml(text), { css, js });
    score = scorePage({ html: page, kind: pageKind(page), goal });
    if (onTarget(score) || attempt === 2) break;
    // One more try, telling Claude exactly which checks to fix.
    const short = score.pct < goal.pct;
    retry = {
      pct: score.pct,
      checks: short
        ? score.results.filter((r) => !r.pass).map((r) => `${r.label}: ${r.hint}`)
        : [`Too sloppy for the target: leave out some of these tells: ${score.results.filter((r) => r.pass).map((r) => r.label).join(", ")}`],
    };
    showPage(page, name);
  }

  const elapsedSec = ((Date.now() - started) / 1000).toFixed(1);
  const beforeScore = before ? await before.catch(() => null) : null;
  const meta = {
    beforePct: beforeScore ? beforeScore.pct : null,
    elapsedSec,
    url: mode === "remake" ? url : null,
  };
  showPage(page, name, { meta });
  const benchLabel =
    mode === "remake"
      ? `${hostLabel(url)} (sloppified)`
      : mode === "image"
        ? `${(subject || imageLabel || "Image").slice(0, 28)} (sloppified)`
        : subject.slice(0, 28) || "This slop";
  showScore(score, { before: beforeScore, elapsedSec, benchLabel });
  if (mode === "remake") loadCompareShot(url);
  else if (mode === "image" && compareDataUrl) loadCompareImage(compareDataUrl, { contain: true });
  setStatus(onTarget(score) ? "" : `Missed the target (${describeGoal(target)}) twice, so here it is anyway.`);
}

// ===== Loading a shared slop link (#s=<id>) =====
async function loadShared(id) {
  resetResult();
  setStatus("Loading shared slop…");
  try {
    const res = await fetch(`${API}/api/share/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(await apiError(res));
    const data = await res.json();
    const score = scorePage({ html: data.html, kind: pageKind(data.html) });
    showPage(data.html, data.name || "slop.html", { meta: data.meta || null, shareId: id });
    const benchLabel = data.meta?.url ? `${hostLabel(data.meta.url)} (sloppified)` : (data.name || "Shared slop").replace(/\.html$/i, "");
    showScore(score, { beforePct: data.meta?.beforePct, elapsedSec: data.meta?.elapsedSec, benchLabel });
    if (data.meta?.url) loadCompareShot(data.meta.url);
    setStatus("");
  } catch (err) {
    setStatus(err.message, true);
  }
}
const sharedMatch = location.hash.match(/^#s=([a-z0-9]{8})$/);
if (sharedMatch) loadShared(sharedMatch[1]);

// ===== Score a site =====
async function scoreSite(form) {
  const html = form.elements.html.value.trim();
  const url = form.elements.url.value.trim();
  if (!html && !url) throw new Error("Give a website address, or paste a page's HTML.");
  setStatus(html ? "Measuring the pasted page…" : `Reading ${url}…`);
  const page = html ? { html, css: [] } : await fetchPage(url);
  const score = scorePage({ html: page.html, linkedCss: page.css, audit: true, fetched: true });
  showScore(score, { benchLabel: html ? "Pasted HTML" : hostLabel(url), recordScan: !html });
  // There is no slop to show here, only the evidence.
  $("tools").hidden = false;
  $("open").hidden = $("download").hidden = $("toggle-checks").hidden = true;
  setView("checks");
  const missed = page.cssFailures?.length ? `${page.cssFailures.length} stylesheets couldn't be read, so the score may undercount.` : "";
  setStatus(`${missed}${thinNote(score)}`.trim());
}

// ===== Perfected Optical Prism on Make slop / Sloppify it (0% CPU when idle) =====
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const prismButtons = [...document.querySelectorAll("#panel-create .go, #panel-remake .go, #panel-image .go")];

const prismCanvas = document.createElement("canvas");
prismCanvas.className = "prism-canvas";
prismCanvas.setAttribute("aria-hidden", "true");
document.body.append(prismCanvas);
const pctx = prismCanvas.getContext("2d");
let pw = 0, ph = 0;
const resizePrism = () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  pw = window.innerWidth;
  ph = window.innerHeight;
  prismCanvas.width = Math.max(1, Math.round(pw * dpr));
  prismCanvas.height = Math.max(1, Math.round(ph * dpr));
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
};
resizePrism();
addEventListener("resize", resizePrism);

const prismStates = new Map();
const trails = [];
const waves = [];
const ribbons = [];
const blooms = [];
let prismRaf = 0;
let prismClock = 0;

function startPrismLoop() {
  if (!prismRaf) prismRaf = requestAnimationFrame(tickPrism);
}

for (const btn of prismButtons) {
  const text = btn.textContent;
  btn.textContent = "";
  const echoC = document.createElement("span"); echoC.className = "prism-echo echo-c";
  const echoM = document.createElement("span"); echoM.className = "prism-echo echo-m";
  const echoY = document.createElement("span"); echoY.className = "prism-echo echo-y";
  const face = document.createElement("span"); face.className = "prism-face";
  const label = document.createElement("span"); label.className = "prism-label"; label.textContent = text;
  btn.append(echoC, echoM, echoY, face, label);

  const st = { btn, echoC, echoM, echoY, hovering: false, tx: 0, ty: 0, sx: 0, sy: 0, lastClickX: 0, lastClickY: 0 };
  prismStates.set(btn, st);

  btn.addEventListener("pointerenter", () => {
    st.hovering = true;
    startPrismLoop();
  });
  btn.addEventListener("pointerleave", () => {
    st.hovering = false;
    st.tx = 0;
    st.ty = 0;
    startPrismLoop();
  });
  btn.addEventListener("pointermove", (e) => {
    const r = btn.getBoundingClientRect();
    const lx = e.clientX - r.left;
    const ly = e.clientY - r.top;
    st.tx = (lx / r.width - 0.5) * 2;
    st.ty = (ly / r.height - 0.5) * 2;
    btn.style.setProperty("--mx", `${lx.toFixed(1)}px`);
    btn.style.setProperty("--my", `${ly.toFixed(1)}px`);
    // Subtle spectral mist trailing the pointer
    const hue = (195 + st.tx * 75 + st.ty * 50 + 360) % 360;
    trails.push({
      x: e.clientX,
      y: e.clientY,
      vx: (Math.random() - 0.5) * 1.1 - st.tx * 0.7,
      vy: (Math.random() - 0.5) * 1.1 - st.ty * 0.7,
      r: 22 + Math.random() * 28,
      hue,
      life: 1,
    });
    startPrismLoop();
  });
  btn.addEventListener("pointerdown", (e) => {
    st.lastClickX = e.clientX;
    st.lastClickY = e.clientY;
  });
  // Burst on the click itself: the form's submit never fires while a required field is empty.
  // Pressing Enter in a field also clicks this button, and bursts from its centre.
  btn.addEventListener("click", () => {
    triggerSlopBurst(btn);
    st.lastClickX = st.lastClickY = 0;
  });
}

function triggerSlopBurst(btn) {
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const st = prismStates.get(btn);
  const cx = st?.lastClickX && st.lastClickX >= r.left && st.lastClickX <= r.right ? st.lastClickX : r.left + r.width / 2;
  const cy = st?.lastClickY && st.lastClickY >= r.top && st.lastClickY <= r.bottom ? st.lastClickY : r.top + r.height / 2;

  // 5 staggered optical dispersion frames expanding slowly with subtle harmonic twist.
  const spectrum = [
    { color: "#00e5ff", speed: 0.78, delay: 0.00, twist: -0.055 },
    { color: "#3b82f6", speed: 0.85, delay: 0.05, twist: 0.045 },
    { color: "#a855f7", speed: 0.92, delay: 0.10, twist: -0.04 },
    { color: "#ff2e88", speed: 1.00, delay: 0.16, twist: 0.055 },
    { color: "#ffb800", speed: 1.08, delay: 0.22, twist: -0.03 },
  ];
  for (const s of spectrum) {
    waves.push({
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      bw: r.width,
      bh: r.height,
      t: -s.delay,
      color: s.color,
      speed: s.speed,
      twist: s.twist,
    });
  }

  // Slow luminous caustic blooms radiating from click impact.
  blooms.push(
    { x: cx, y: cy, r: 28, maxR: 190, hue: 192, life: 1, speed: 0.014 },
    { x: cx, y: cy, r: 20, maxR: 235, hue: 326, life: 1, speed: 0.011 },
  );

  // 32 slow, trippy curl-swirling spectral filaments drifting and shifting hue over ~1.8–2.1 s.
  for (let i = 0; i < 32; i++) {
    const a = (Math.PI * 2 * i) / 32 + (Math.random() - 0.5) * 0.22;
    const spd = 2.6 + Math.random() * 4.4;
    const x0 = cx + (Math.random() - 0.5) * r.width * 0.55;
    const y0 = cy + (Math.random() - 0.5) * r.height * 0.45;
    ribbons.push({
      pts: [{ x: x0, y: y0 }],
      x: x0,
      y: y0,
      angle: a,
      spd,
      curl: (i % 2 === 0 ? 1 : -1) * (0.045 + Math.random() * 0.055),
      freq: 0.07 + Math.random() * 0.06,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      hue: (180 + i * 11.25) % 360,
      width: 1.6 + Math.random() * 1.8,
      life: 1,
      decay: 0.009 + Math.random() * 0.0045,
    });
  }
  startPrismLoop();
}

function tickPrism() {
  prismRaf = 0;
  prismClock += 0.032;
  pctx.clearRect(0, 0, pw, ph);

  let active = false;

  // 1. Update spring-damped C/M/Y hairline echoes + breathing orbital phase while generating.
  for (const st of prismStates.values()) {
    const breaching = st.btn.classList.contains("breaching");
    let targetX = st.tx;
    let targetY = st.ty;
    if (breaching && !st.hovering) {
      targetX = Math.cos(prismClock * 1.35) * 0.9;
      targetY = Math.sin(prismClock * 1.1) * 0.85;
    }
    st.sx += (targetX - st.sx) * 0.14;
    st.sy += (targetY - st.sy) * 0.14;
    const moving = st.hovering || breaching || Math.abs(st.sx) > 0.005 || Math.abs(st.sy) > 0.005;
    if (moving) {
      active = true;
      const bx = st.hovering || breaching ? 1 : 0;
      const dx = st.sx;
      const dy = st.sy;
      st.btn.style.setProperty("--dx", dx.toFixed(3));
      st.btn.style.setProperty("--dy", dy.toFixed(3));
      const rot = (dx * 1.6).toFixed(2);
      st.echoC.style.transform = `translate(${(-dx * 8 - bx * 4).toFixed(1)}px, ${(-dy * 5.5 - bx * 3).toFixed(1)}px) rotate(${(-rot * 0.7).toFixed(2)}deg)`;
      st.echoM.style.transform = `translate(${(dx * 8 + bx * 4).toFixed(1)}px, ${(dy * 5.5 + bx * 3).toFixed(1)}px) rotate(${(rot * 0.7).toFixed(2)}deg)`;
      st.echoY.style.transform = `translate(${(dy * 7).toFixed(1)}px, ${(-dx * 6.5 + bx * 3.5).toFixed(1)}px) rotate(${(dy * 1.4).toFixed(2)}deg)`;
    } else if (st.echoC.style.transform) {
      st.echoC.style.transform = st.echoM.style.transform = st.echoY.style.transform = "";
      st.btn.style.setProperty("--dx", "0");
      st.btn.style.setProperty("--dy", "0");
    }
  }

  // 2 & 3. Hover spectral mist & click caustic blooms: clip OUT visible button interiors so color blooms onto white paper.
  if (trails.length || blooms.length) {
    pctx.save();
    pctx.beginPath();
    pctx.rect(0, 0, pw, ph);
    for (const btn of prismButtons) {
      const br = btn.getBoundingClientRect();
      if (br.width && br.height) pctx.rect(br.left, br.top, br.width, br.height);
    }
    pctx.clip("evenodd");

    for (let i = trails.length - 1; i >= 0; i--) {
      const p = trails[i];
      p.x += p.vx;
      p.y += p.vy;
      p.r += 0.7;
      p.hue = (p.hue + 0.8) % 360;
      p.life -= 0.022;
      if (p.life <= 0) { trails.splice(i, 1); continue; }
      active = true;
      const g = pctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `hsla(${p.hue}, 96%, 54%, ${p.life * 0.34})`);
      g.addColorStop(1, `hsla(${p.hue}, 96%, 54%, 0)`);
      pctx.fillStyle = g;
      pctx.beginPath();
      pctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      pctx.fill();
    }

    for (let i = blooms.length - 1; i >= 0; i--) {
      const b = blooms[i];
      b.life -= b.speed;
      if (b.life <= 0) { blooms.splice(i, 1); continue; }
      active = true;
      const ease = 1 - Math.pow(b.life, 2.4);
      const rad = b.r + (b.maxR - b.r) * ease;
      b.hue = (b.hue + 0.9) % 360;
      const g = pctx.createRadialGradient(b.x, b.y, rad * 0.15, b.x, b.y, rad);
      g.addColorStop(0, `hsla(${b.hue}, 100%, 56%, ${b.life * 0.28})`);
      g.addColorStop(0.55, `hsla(${(b.hue + 55) % 360}, 95%, 52%, ${b.life * 0.14})`);
      g.addColorStop(1, `hsla(${b.hue}, 100%, 56%, 0)`);
      pctx.fillStyle = g;
      pctx.beginPath();
      pctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
      pctx.fill();
    }
    pctx.restore();
  }

  // 4. Slow, twisting 5-band optical shockwave frames in multiply overprint mode.
  if (waves.length) {
    pctx.save();
    pctx.globalCompositeOperation = "multiply";
    for (let i = waves.length - 1; i >= 0; i--) {
      const wv = waves[i];
      wv.t += 0.0115 * wv.speed;
      if (wv.t < 0) { active = true; continue; }
      if (wv.t >= 1) { waves.splice(i, 1); continue; }
      active = true;
      const ease = 1 - Math.pow(1 - wv.t, 3.2);
      const padX = ease * 150;
      const padY = ease * 112;
      const angle = Math.sin(ease * Math.PI) * wv.twist;
      const rw = wv.bw + padX * 2;
      const rh = wv.bh + padY * 2;
      pctx.save();
      pctx.translate(wv.cx, wv.cy);
      pctx.rotate(angle);
      pctx.strokeStyle = wv.color;
      pctx.globalAlpha = Math.pow(1 - wv.t, 1.35) * 0.88;
      pctx.lineWidth = Math.max(0.9, 3.4 * (1 - ease * 0.72));
      pctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      pctx.restore();
    }
    pctx.restore();
  }

  // 5. Trippy curl-swirling hue-shifting spectral filaments.
  if (ribbons.length) {
    pctx.save();
    pctx.globalCompositeOperation = "multiply";
    for (let i = ribbons.length - 1; i >= 0; i--) {
      const r = ribbons[i];
      r.age++;
      r.angle += Math.sin(r.age * r.freq + r.phase) * r.curl;
      r.spd *= 0.972;
      r.x += Math.cos(r.angle) * r.spd;
      r.y += Math.sin(r.angle) * r.spd;
      r.hue = (r.hue + 1.65) % 360;
      r.pts.push({ x: r.x, y: r.y, hue: r.hue });
      if (r.pts.length > 18) r.pts.shift();
      r.life -= r.decay;
      if (r.life <= 0) { ribbons.splice(i, 1); continue; }
      active = true;
      for (let j = 1; j < r.pts.length; j++) {
        const seg = j / r.pts.length;
        const p0 = r.pts[j - 1];
        const p1 = r.pts[j];
        pctx.beginPath();
        pctx.moveTo(p0.x, p0.y);
        pctx.lineTo(p1.x, p1.y);
        pctx.strokeStyle = `hsla(${p1.hue}, 96%, 48%, ${Math.pow(r.life, 1.2) * seg * 0.92})`;
        pctx.lineWidth = r.width * seg * (0.4 + 0.6 * r.life);
        pctx.lineCap = "round";
        pctx.stroke();
      }
    }
    pctx.restore();
  }

  if (active) prismRaf = requestAnimationFrame(tickPrism);
}

for (const form of document.querySelectorAll("form.panel")) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const activeBtn = form.querySelector(".go");
    if (form.dataset.mode !== "score") {
      activeBtn?.classList.add("breaching");
      startPrismLoop();
    }
    const buttons = document.querySelectorAll(".go");
    buttons.forEach((b) => (b.disabled = true));
    resetResult();
    // On a desktop the stage is already on screen; on a phone it is below the form.
    if (!matchMedia("(min-width: 900px)").matches) {
      $("result").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    }
    try {
      await (form.dataset.mode === "score" ? scoreSite(form) : generate(form));
    } catch (err) {
      setStatus(err.message === "Failed to fetch" ? "The slop factory couldn't be reached. Check your connection and try again." : err.message, true);
    } finally {
      buttons.forEach((b) => {
        b.disabled = false;
        b.classList.remove("breaching");
      });
    }
  });
}
