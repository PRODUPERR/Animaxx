// pages/api/episodes.js
// Gets real episode list + IDs from Consumet/GogoAnime by anime title
// episodeId format: "naruto-episode-1" — used by stream.js to fetch sources

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const { title } = req.query;
  if (!title) return res.status(400).json({ error: 'title required' });

  const CONSUMET_INSTANCES = [
    'https://api-anime-rouge.vercel.app/gogoanime',
    'https://consumet-leox-api.vercel.app/anime/gogoanime',
    'https://consumet-six-alpha.vercel.app/anime/gogoanime',
    'https://consumet-xi.vercel.app/anime/gogoanime',
    'https://public-miruro-consumet-api.vercel.app/anime/gogoanime',
  ];

  const H = {
    'User-Agent': 'Mozilla/5.0 (compatible; AniVerse/1.0)',
    'Accept': 'application/json',
    'Origin': 'https://miruro.tv',
    'Referer': 'https://miruro.tv/',
  };

  for (const base of CONSUMET_INSTANCES) {
    try {
      // Step 1: search for the anime to get its GogoAnime ID
      const searchR = await fetch(`${base}/search?keyw=${encodeURIComponent(title)}`, {
        headers: H, signal: AbortSignal.timeout(8000),
      });
      if (!searchR.ok) continue;
      const searchData = await searchR.json();
      const results = searchData?.results || searchData;
      if (!Array.isArray(results) || !results.length) continue;

      // Pick best match
      const match = results.find(r =>
        r.title?.toLowerCase().includes(title.toLowerCase()) ||
        title.toLowerCase().includes(r.title?.toLowerCase())
      ) || results[0];

      const animeId = match.id || match.animeId;
      if (!animeId) continue;

      // Step 2: get episode list
      const infoR = await fetch(`${base}/info/${animeId}`, {
        headers: H, signal: AbortSignal.timeout(8000),
      });
      if (!infoR.ok) continue;
      const info = await infoR.json();
      const eps = info?.episodes || info?.results;
      if (!eps?.length) continue;

      const episodes = eps.map(ep => ({
        number: ep.number || ep.epNum || parseInt(ep.id?.split('-episode-')[1]) || 1,
        title: ep.title || `Episode ${ep.number || 1}`,
        episodeId: ep.id || ep.episodeId || `${animeId}-episode-${ep.number}`,
      }));

      return res.status(200).json({ episodes, animeId, source: base });

    } catch (e) {
      continue;
    }
  }

  // Fallback: generate episodes from AniList count
  return res.status(200).json({ episodes: [], fallback: true });
}
