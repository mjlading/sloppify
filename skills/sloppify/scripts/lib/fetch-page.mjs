// Fetching helpers shared by the command-line scripts and the web tool's Worker.
// They use only fetch(), so they run in Node 18+ and in Cloudflare Workers alike.

// A bare domain such as "stripe.com" or "example.org/pricing" means its https:// page.
// Pass isLocalFile to keep a path that exists on disk as it is.
export const normalizeTarget = (target, isLocalFile = () => false) => {
  const t = String(target).trim();
  if (
    !/^https?:\/\//i.test(t) &&
    !isLocalFile(t) &&
    !/\.(?:html?|md|mdx|markdown|svg|jsx|tsx|vue|svelte|astro)$/i.test(t) &&
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:[/?#].*)?$/i.test(t)
  ) {
    return `https://${t}`;
  }
  return t;
};

// Fetch a page or stylesheet as text, following redirects, with a timeout and a size cap.
export const fetchText = async (url, { timeoutMs = 15000, maxBytes = 3_000_000 } = {}) => {
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; slop-score/1.0)" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const text = await res.text();
  if (text.length > maxBytes) throw new Error(`${url} is larger than ${Math.round(maxBytes / 1e6)} MB`);
  return { text, url: res.url };
};
