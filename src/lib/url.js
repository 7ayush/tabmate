const TRACKING = /^utm_/i;
const TRACKING_EXACT = new Set(['fbclid', 'gclid']);

export function isSkippableUrl(url) {
  if (!url) return true;
  let u;
  try { u = new URL(url); } catch { return true; }
  if (['chrome:', 'edge:', 'chrome-extension:', 'about:', 'devtools:'].includes(u.protocol)) return true;
  if (u.hostname === 'chromewebstore.google.com') return true;
  if (u.hostname === 'chrome.google.com' && u.pathname.startsWith('/webstore')) return true;
  if (u.hostname === 'microsoftedge.microsoft.com' && u.pathname.startsWith('/addons')) return true;
  return false;
}

/** Standard: strip trailing slash, utm_*, fbclid, gclid, #fragment (keep hash routes "#/..."). Strict: exact. */
export function normalizeUrl(url, mode = 'standard') {
  if (mode === 'strict') return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  for (const k of [...u.searchParams.keys()]) {
    if (TRACKING.test(k) || TRACKING_EXACT.has(k.toLowerCase())) u.searchParams.delete(k);
  }
  if (!u.hash.startsWith('#/')) u.hash = '';
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.replace(/\/+$/, '');
  let out = u.toString();
  if (out.endsWith('/') && u.pathname === '/' && !u.search && !u.hash) out = out.slice(0, -1);
  return out;
}

export function getDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}
