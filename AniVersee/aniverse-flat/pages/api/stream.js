// pages/api/stream.js
// Tries multiple Consumet instances server-side until one returns streams
// Server-side = no CORS. Vercel can reach these even if browsers can't.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { episodeId } = req.query;
  if (!episodeId) return res.status(400).json({ error: 'episodeId required' });

  // Multiple Consumet instances — tries each until one works
  const CONSUMET_INSTANCES = [
    'https://api-anime-rouge.vercel.app/gogoanime',
    'https://consumet-leox-api.vercel.app/anime/gogoanime',
    'https://consumet-six-alpha.vercel.app/anime/gogoanime',
    'https://consumet-xi.vercel.app/anime/gogoanime',
    'https://consumet-ivory.vercel.app/anime/gogoanime',
    'https://consumet-vercel.vercel.app/anime/gogoanime',
    'https://public-miruro-consumet-api.vercel.app/anime/gogoanime',
  ];

  for (const base of CONSUMET_INSTANCES) {
    try {
      const url = `${base}/watch/${encodeURIComponent(episodeId)}`;
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AniVerse/1.0)',
          'Accept': 'application/json',
          'Origin': 'https://miruro.tv',
          'Referer': 'https://miruro.tv/',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) continue;
      const data = await r.json();
      if (data?.sources?.length) {
        // Proxy the m3u8 through our server to bypass CDN CORS
        const sources = data.sources.map(s => ({
          ...s,
          url: `/api/proxy?url=${encodeURIComponent(s.url)}&referer=${encodeURIComponent('https://gogoanime.by/')}`,
        }));
        return res.status(200).json({ sources, headers: data.headers });
      }
    } catch (e) {
      continue;
    }
  }

  return res.status(503).json({ error: 'All stream sources unavailable', sources: [] });
}
