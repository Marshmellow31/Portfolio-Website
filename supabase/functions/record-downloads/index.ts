// Saves the current Cheetah download total. GitHub publishes only a running
// total, never a history, so the graph is built from these hourly readings.
const url = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const rpc = async (name: string, body = {}) => {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
  return res.json();
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  try {
    if (!(await rpc('downloads_due'))) return Response.json({ skipped: true });
    const res = await fetch('https://api.github.com/repos/Marshmellow31/Cheetah/releases?per_page=100', {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'download-recorder' },
    });
    if (!res.ok) throw new Error(`GitHub: ${res.status}`);
    // Only the app itself: checksums and guides are not downloads of the app.
    const releases = (await res.json()).filter((r: any) => !r.draft).map((r: any) => ({
      version: r.tag_name.replace(/^v|-dev$/g, ''),
      released: new Date(Date.parse(r.published_at) + 5.5 * 3600e3).toISOString().slice(0, 10),
      downloads: r.assets.filter((a: any) => a.name.endsWith('.apk')).reduce((n: number, a: any) => n + a.download_count, 0),
    }));
    if (!releases.length) throw new Error('GitHub listed no releases');
    return Response.json({ total: await rpc('record_downloads', { p_releases: releases }) });
  } catch (error) {
    console.error(String(error));
    return Response.json({ error: 'Could not record downloads' }, { status: 502 });
  }
});
