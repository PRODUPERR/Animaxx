// pages/api/kwik.js
// Resolves a Kwik embed URL to an actual m3u8 stream
// Kwik obfuscates the m3u8 URL inside the page HTML — we extract it server-side

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url required' });

  const kwikUrl = decodeURIComponent(url);

  try {
    // Fetch the Kwik embed page
    const r = await fetch(kwikUrl, {
      headers: {
        'Referer': 'https://animepahe.ru/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,*/*',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!r.ok) throw new Error('Kwik fetch failed: ' + r.status);
    const html = await r.text();

    // Extract m3u8 URL from the obfuscated JS
    // Kwik hides it in a pattern like: source='https://...m3u8'
    const m3u8Match = html.match(/source['"]\s*[=:]\s*['"]([^'"]+\.m3u8[^'"]*)['"]/i)
      || html.match(/file['"]\s*[=:]\s*['"]([^'"]+\.m3u8[^'"]*)['"]/i)
      || html.match(/(https?:\/\/[^'"]+\.m3u8[^'"]*)/);

    if (m3u8Match?.[1]) {
      const m3u8Url = m3u8Match[1];
      // Proxy it through our server
      const proxied = `/api/proxy?type=m3u8&referer=${encodeURIComponent(kwikUrl)}&url=${encodeURIComponent(m3u8Url)}`;
      return res.status(200).json({ m3u8: proxied, raw: m3u8Url });
    }

    // If we couldn't extract, return the embed URL for iframe fallback
    return res.status(200).json({ embed: kwikUrl, m3u8: null });

  } catch (e) {
    return res.status(503).json({ error: e.message, embed: kwikUrl });
  }
}
