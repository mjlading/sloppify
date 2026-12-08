/* Copied from skills/sloppify by web/sync-site.mjs. Do not edit here. */
/* slop-kit v2 - behavior for slop-kit.css. See the class index at the top of slop-kit.css. */
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = "cubic-bezier(.4,0,.2,1)";

  // ===== Flavors: ?flavor=terminal in the URL picks one, so a link can open the page in any of them =====
  const FLAVORS = [
    { id: "classic", name: "Classic", toast: "💜 Classic purple restored. Peak slop achieved! ✨" },
    { id: "editorial", name: "Editorial", toast: "✍️ Editorial flavor: tasteful, refined, still slop. ✨" },
    { id: "terminal", name: "Terminal", toast: "💻 Terminal flavor: now 10x more hacker. 🚀" },
    { id: "light", name: "Light", toast: "☀️ Light flavor: same slop, now with sunscreen. ✨" },
  ];
  const setFlavor = (id) => {
    if (id === "classic") delete root.dataset.flavor;
    else root.dataset.flavor = id;
  };
  const linkedFlavor = new URLSearchParams(location.search).get("flavor");
  if (FLAVORS.some((f) => f.id === linkedFlavor)) setFlavor(linkedFlavor);

  // ===== Background: dot grid, noise and four orbs, unless the page brought its own =====
  if (!document.querySelector(".slop-bg")) {
    const bg = document.createElement("div");
    bg.className = "slop-bg";
    bg.setAttribute("aria-hidden", "true");
    bg.innerHTML = ["violet", "fuchsia", "blue", "cyan"].map((c) => `<div class="orb orb-${c}"></div>`).join("");
    document.body.prepend(bg);
  }

  // ===== Cursor glow =====
  if (!reduce && matchMedia("(pointer: fine)").matches) {
    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.append(glow);
    addEventListener("pointermove", (e) => {
      glow.style.setProperty("--x", e.clientX + "px");
      glow.style.setProperty("--y", e.clientY + "px");
      const card = e.target.closest && e.target.closest(".glass-card");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX - r.left + "px");
        card.style.setProperty("--my", e.clientY - r.top + "px");
      }
    }, { passive: true });
  }

  // ===== Scroll reveal, staggered among siblings =====
  const revealIO = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      revealIO.unobserve(el);
      if (reduce) { el.style.opacity = "1"; continue; }
      const siblings = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
      const i = Math.max(0, siblings.indexOf(el));
      const anim = el.animate(
        [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }],
        { duration: 800, delay: Math.min(i, 6) * 100, easing: ease, fill: "both" }
      );
      anim.onfinish = () => { el.style.opacity = "1"; anim.cancel(); };
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach((el) => revealIO.observe(el));

  // ===== Typewriter =====
  document.querySelectorAll("[data-typewriter]").forEach((el) => {
    const words = el.dataset.typewriter.split("|").map((w) => Array.from(w));
    if (reduce || !words.length) return;
    // Reserve the height of the tallest word, so a longer word re-wrapping the headline never shoves the page.
    const box = el.closest("h1, h2, h3, .headline") || el.parentElement;
    const reserve = () => {
      const shown = el.textContent;
      box.style.minHeight = "";
      let tallest = 0;
      for (const word of words) {
        el.textContent = word.join("");
        tallest = Math.max(tallest, box.getBoundingClientRect().height);
      }
      el.textContent = shown;
      box.style.minHeight = `${Math.ceil(tallest)}px`;
    };
    reserve();
    document.fonts?.ready.then(reserve);
    addEventListener("resize", reserve);
    let w = 0, c = words[0].length, deleting = true;
    const tick = () => {
      const word = words[w];
      c += deleting ? -1 : 1;
      el.textContent = word.slice(0, c).join("");
      let delay = deleting ? 45 : 95;
      if (!deleting && c >= word.length) { deleting = true; delay = 1800; }
      else if (deleting && c <= 0) { deleting = false; w = (w + 1) % words.length; delay = 350; }
      setTimeout(tick, delay);
    };
    setTimeout(tick, 2200);
  });

  // ===== Count-up =====
  const countIO = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      countIO.unobserve(el);
      const raw = el.dataset.count;
      const target = parseFloat(raw);
      const decimals = (raw.split(".")[1] || "").length;
      const prefix = el.dataset.prefix || "", suffix = el.dataset.suffix || "";
      const fmt = (v) => prefix + v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
      if (reduce) { el.textContent = fmt(target); continue; }
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / 2000);
        el.textContent = fmt(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.5 });
  document.querySelectorAll("[data-count]").forEach((el) => countIO.observe(el));

  // ===== Parallax on [data-parallax] wrappers =====
  const parallax = [...document.querySelectorAll("[data-parallax]")];
  if (!reduce && parallax.length) {
    let ticking = false;
    const update = () => {
      ticking = false;
      for (const el of parallax) {
        const r = el.getBoundingClientRect();
        const offset = (r.top + r.height / 2 - innerHeight / 2) * (parseFloat(el.dataset.parallax) || 0.15);
        el.style.transform = `translate3d(0, ${(-offset).toFixed(1)}px, 0)`;
      }
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  // ===== Marquee: duplicate the items once for a seamless loop =====
  document.querySelectorAll(".marquee-track").forEach((track) => {
    const clones = [...track.children].map((n) => {
      const c = n.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      return c;
    });
    track.append(...clones);
  });

  // ===== Sparkles drifting up out of [data-sparkles] =====
  if (!reduce) {
    document.querySelectorAll("[data-sparkles]").forEach((host) => {
      const glyphs = ["✨", "✨", "✨", "⭐"];
      setInterval(() => {
        if (document.hidden) return;
        const s = document.createElement("span");
        s.className = "sparkle";
        s.setAttribute("aria-hidden", "true");
        s.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        // Spawn in the side gutters only, so no sparkle ever drifts across the copy.
        const gutter = host.clientWidth < 700 ? 6 : 16;
        const edge = Math.random() * gutter;
        s.style.left = (Math.random() < 0.5 ? edge : 100 - edge) + "%";
        s.style.top = 30 + Math.random() * 60 + "%";
        s.style.fontSize = 10 + Math.random() * 16 + "px";
        host.append(s);
        const rise = 120 + Math.random() * 180;
        s.animate(
          [
            { opacity: 0, translate: "0 0", rotate: "0deg" },
            { opacity: 1, translate: `0 -${rise * 0.25}px`, rotate: "40deg", offset: 0.2 },
            { opacity: 0, translate: `0 -${rise}px`, rotate: "180deg" },
          ],
          { duration: 3000 + Math.random() * 2000, easing: "ease-out" }
        ).onfinish = () => s.remove();
      }, 400);
    });
  }

  // ===== Toast =====
  const toast = document.createElement("div");
  toast.className = "slop-toast";
  toast.setAttribute("role", "status");
  document.body.append(toast);
  let toastTimer;
  const showToast = (msg) => {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  };

  // ===== "Ask AI ✨" chat bubble =====
  if (!document.body.hasAttribute("data-no-fab") && !document.querySelector(".fab-ai")) {
    const fab = document.createElement("button");
    fab.className = "fab-ai";
    fab.type = "button";
    fab.innerHTML = '<span aria-hidden="true">✨</span><span class="fab-ai-label">Ask AI</span>';
    fab.setAttribute("aria-label", "Ask AI");
    fab.dataset.toast = "🤖 Hi there! 👋 I'm your AI assistant. How can I help you unlock your full potential today? ✨";
    document.body.append(fab);
  }
  // ===== Confetti =====
  const confetti = (x, y) => {
    if (reduce) return;
    const bits = ["✨", "🎉", "🚀", "💜", "⭐", "🔥", "💫"];
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("span");
      s.className = "confetti";
      s.setAttribute("aria-hidden", "true");
      s.textContent = bits[i % bits.length];
      s.style.left = x + "px";
      s.style.top = y + "px";
      document.body.append(s);
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 220;
      const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist + 140;
      s.animate(
        [
          { transform: "translate(-50%, -50%) scale(.4)", opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 720 - 360}deg) scale(1)`, opacity: 0 },
        ],
        { duration: 1200 + Math.random() * 600, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
      ).onfinish = () => s.remove();
    }
  };

  // Where a click came from, or the element's center for keyboard clicks.
  const clickPoint = (e, el) => {
    if (e.clientX || e.clientY) return [e.clientX, e.clientY];
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };

  // ===== Bottom-left dock: "⚡ Built with AI" badge and the flavor pill =====
  const dock = document.createElement("div");
  dock.className = "slop-dock";
  let badge = document.querySelector(".built-with");
  if (!badge && !document.body.hasAttribute("data-no-badge")) {
    badge = document.createElement("div");
    badge.className = "built-with";
    badge.textContent = "⚡ Built with AI";
  }
  if (badge) dock.append(badge);

  // The flavor pill cycles the page through every flavor, starting from the one it is showing,
  // and keeps ?flavor= in the address bar so the current flavor can be shared as a link.
  if (!document.body.hasAttribute("data-no-flavors")) {
    const currentIndex = () => Math.max(0, FLAVORS.findIndex((f) => f.id === (root.dataset.flavor || "classic")));
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "flavor-pill";
    const render = () => {
      const f = FLAVORS[currentIndex()];
      pill.innerHTML = `<span aria-hidden="true">🎨</span> <span class="flavor-pill-label">Flavor:</span> ${f.name}`;
      pill.setAttribute("aria-label", `Switch flavor (now ${f.name})`);
    };
    render();
    // The label follows the page, however its flavor gets changed.
    new MutationObserver(render).observe(root, { attributes: true, attributeFilter: ["data-flavor"] });
    pill.addEventListener("click", (e) => {
      const f = FLAVORS[(currentIndex() + 1) % FLAVORS.length];
      const [x, y] = clickPoint(e, pill);
      const swap = () => {
        setFlavor(f.id);
        try {
          const url = new URL(location.href);
          url.searchParams.set("flavor", f.id);
          history.replaceState(history.state, "", url);
        } catch {
          // Some file:// pages refuse address changes; the flavor still switches.
        }
      };
      const celebrate = () => {
        confetti(x, y);
        showToast(f.toast);
      };
      if (document.startViewTransition && !reduce) document.startViewTransition(swap).finished.finally(celebrate);
      else {
        swap();
        celebrate();
      }
    });
    dock.append(pill);
  }
  if (dock.children.length) document.body.append(dock);

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-slop, .fab-ai, [data-confetti]");
    if (!btn) return;
    if (btn.closest("form") || btn.getAttribute("href") === "#") e.preventDefault();
    confetti(...clickPoint(e, btn));
    showToast(btn.dataset.toast || "🎉 Welcome aboard! You're going to love it ✨");
  });

  console.log(
    "%c✨ Built with love and AI ✨",
    "background:linear-gradient(90deg,#8b5cf6,#d946ef);color:#fff;padding:8px 16px;border-radius:9999px;font-weight:700"
  );
})();
