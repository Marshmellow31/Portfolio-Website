/* The site's own statistics, kept in Supabase (see supabase/ in this repo).
   The key is the public one: all it can do is read the Cheetah totals.
   No cookie or ID is stored in the browser. */
const URL_BASE = 'https://myydaujriwyapmljbcmy.supabase.co';
const PUBLIC_KEY = 'sb_publishable_hstezQP_KrL3o1GjIZoljA_tvFrYQsr';
const live = typeof window !== 'undefined' && /^(www\.)?harshilpatel\.co\.in$/.test(window.location.hostname)
  && !navigator.webdriver && !navigator.globalPrivacyControl;

function send(kind, details) {
  if (!live) return;
  fetch(`${URL_BASE}/functions/v1/track`, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    // Plain text needs no extra permission request before it.
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ kind, path: window.location.pathname, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...details }),
  }).catch(() => {});
}

let lastPath = null;
export function trackView(path) {
  if (path === lastPath) return;
  const first = lastPath === null;
  lastPath = path;
  let referrer = null;
  let campaign = null;
  if (first) {
    try {
      const { host } = new URL(document.referrer);
      if (!host.endsWith('harshilpatel.co.in')) referrer = host;
    } catch { /* opened directly */ }
    campaign = new URLSearchParams(window.location.search).get('utm_source');
  }
  send('view', { path, referrer, campaign });
}

/* Counts clicks on the app and CV links anywhere on the site. */
export function trackDownloads() {
  const onClick = (event) => {
    const href = event.target.closest?.('a[href]')?.getAttribute('href') ?? '';
    if (href.endsWith('.apk')) send('apk_download');
    else if (href === '/resume.pdf') send('cv_download');
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}

export async function loadCheetahDownloads(signal) {
  const res = await fetch(`${URL_BASE}/rest/v1/rpc/cheetah_downloads`, { headers: { apikey: PUBLIC_KEY }, signal });
  if (!res.ok) throw new Error(`Downloads: ${res.status}`);
  return (await res.json()).points.map((p) => ({ at: Date.parse(p.at), total: p.total, approximate: p.approximate }));
}
