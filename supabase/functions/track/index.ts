// Records a page view or a download click from the live site.
const SITES = ['https://www.harshilpatel.co.in', 'https://harshilpatel.co.in'];
const KINDS = ['view', 'apk_download', 'cv_download'];
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|curl|python|axios|node/i;

const text = (value: unknown, max: number) => (typeof value === 'string' && value ? value.slice(0, max) : null);

// Supabase does not pass on a visitor's country, so it comes from the browser's
// time zone. It is approximate, and it means no address lookup is needed.
const ZONES = new Map<string, string>();
const canonical = (zone: string) => new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
for (const code of AZ.flatMap((a) => AZ.map((b) => a + b))) {
  try {
    const locale = new Intl.Locale(`und-${code}`) as any;
    for (const zone of locale.getTimeZones?.() ?? locale.timeZones ?? []) if (!ZONES.has(canonical(zone))) ZONES.set(canonical(zone), code);
  } catch { /* not a country code */ }
}
function countryOf(zone: unknown) {
  try { return ZONES.get(canonical(String(zone))) ?? null; } catch { return null; }
}

function describe(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux|CrOS/.test(ua) ? 'Linux' : 'Other';
  const device = /iPad|Tablet/.test(ua) || (os === 'Android' && !/Mobile/.test(ua)) ? 'Tablet' : /Mobi|iPhone/.test(ua) ? 'Phone' : 'Computer';
  const browser = /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV/.test(ua) ? 'Facebook' : /Edg/.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /OPR/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other';
  return { os, device, browser };
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  if (!SITES.includes(origin)) return new Response(null, { status: 403 });
  const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type', Vary: 'Origin' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const done = (status: number) => new Response(null, { status, headers });
  if (req.method !== 'POST') return done(405);

  const agent = req.headers.get('user-agent') ?? '';
  if (!agent || BOT.test(agent)) return done(204);
  const raw = await req.text();
  if (raw.length > 2000) return done(413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return done(400); }
  const path = text(body?.path, 200);
  if (!KINDS.includes(body?.kind as string) || !path?.startsWith('/')) return done(400);

  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/record_event`, {
    method: 'POST',
    headers: { apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim(), p_agent: agent,
      p_kind: body.kind, p_path: path, p_referrer: text(body.referrer, 120), p_campaign: text(body.campaign, 80),
      p_country: countryOf(body.zone),
      ...Object.fromEntries(Object.entries(describe(agent)).map(([k, v]) => [`p_${k}`, v])),
    }),
  });
  if (!res.ok) console.error('record_event', res.status, await res.text());
  return done(res.ok ? 204 : 500);
});
