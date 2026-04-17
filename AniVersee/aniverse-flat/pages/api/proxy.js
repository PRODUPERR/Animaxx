// pages/api/proxy.js
// Proxies Kwik embed pages and m3u8 streams server-side
// Kwik is AnimePahe's video host — needs Referer: animepahe.ru to work

export const config = { api: { responseLimit: false } };

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { url, referer = 'https://animepahe.ru/', type = 'stream' } = req.query;
  if (!url) return res.status(400).json({ error: 'url required' });

  const decodedUrl = decodeURIComponent(url);
  const decodedReferer = decodeURIComponent(referer);

  try {
    const response = await fetch(decodedUrl, {
      headers: {
        'Referer': decodedReferer,
        'Origin': new URL(decodedReferer).origin,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': type === 'm3u8' ? '*/*' : 'text/html,application/xhtml+xml,*/*',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) return res.status(response.status).json({ error: 'Upstream ' + response.status });

    const ct = response.headers.get('content-type') || '';
    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=300');

    // For m3u8 playlists — rewrite segment URLs through this proxy
    if (ct.includes('mpegurl') || decodedUrl.includes('.m3u8')) {
      const text = await response.text();
      const base = new URL(decodedUrl);
      const proxyBase = `/api/proxy?type=ts&referer=${encodeURIComponent(decodedReferer)}&url=`;

      const rewritten = text.split('\n').map(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return line;
        try {
          const abs = new URL(t, base.href).href;
          return proxyBase + encodeURIComponent(abs);
        } catch { return line; }
      }).join('\n');

      return res.status(200).send(rewritten);
    }

    // For TS segments and other binary
    const buf = await response.arrayBuffer();
    return res.status(200).send(Buffer.from(buf));

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
