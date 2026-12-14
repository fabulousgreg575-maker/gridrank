/* Cloudflare Pages Function: POST /api/scan { business, keyword, city }
 *
 * With env.SERPAPI_KEY set (Cloudflare Pages settings, never in code):
 *   1. Locate the business with one SerpApi google_maps search.
 *   2. Run a 5x5 grid (25 searches, ~1.5 km spacing) for the keyword.
 *   3. Return ranks, average rank, top-3 coverage, and the #1 rival
 *      at the points where the business is weak.
 *   Identical scans are cached 7 days with the Cache API.
 *
 * Without a key, or on any error: return clearly labeled sample data
 * with sample:true so the page never presents fake results as real.
 */

const GRID = 5;
const SPACING_KM = 1.5;
const CACHE_SECONDS = 7 * 24 * 60 * 60;

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "Content-Type": "application/json" },
  });
}

function normalize(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sameBusiness(resultTitle, business) {
  const a = normalize(resultTitle);
  const b = normalize(business);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

/* Deterministic sample so the same input draws the same map. */
function sampleScan(business, keyword) {
  let seed = 0;
  const s = business + "|" + keyword;
  for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ranks = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const dist = Math.abs(r - 3) + Math.abs(c - 2);
      const base = [1, 2, 4, 8, 14, 19][Math.min(dist, 5)];
      const rank = base + Math.floor(rand() * 3);
      ranks.push(rank > 20 ? null : rank);
    }
  }
  return summarize(ranks, business, null, true);
}

function summarize(ranks, business, rival, sample) {
  const found = ranks.filter((r) => r !== null);
  const avg = found.length
    ? Math.round((found.reduce((a, b) => a + b, 0) / found.length) * 10) / 10
    : null;
  const top3 = ranks.filter((r) => r !== null && r <= 3).length;
  return {
    sample: sample,
    business: business,
    ranks: ranks,
    averageRank: avg,
    top3Coverage: Math.round((top3 / ranks.length) * 100),
    rankedPoints: found.length,
    rival: rival || null,
  };
}

async function serpMaps(apiKey, q, lat, lng) {
  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "google_maps");
  url.searchParams.set("type", "search");
  url.searchParams.set("q", q);
  url.searchParams.set("api_key", apiKey);
  if (lat !== undefined && lng !== undefined) {
    url.searchParams.set("ll", "@" + lat + "," + lng + ",14z");
  }
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("SerpApi " + res.status);
  const data = await res.json();
  return data.local_results || [];
}

async function liveScan(apiKey, business, keyword, city) {
  const found = await serpMaps(apiKey, business + " " + city);
  const place = found.find((r) => sameBusiness(r.title, business)) || found[0];
  if (!place || !place.gps_coordinates) throw new Error("business not located");
  const lat0 = place.gps_coordinates.latitude;
  const lng0 = place.gps_coordinates.longitude;
  const title = place.title || business;
  const placeId = place.place_id || place.data_id || null;

  const points = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const dy = (GRID - 1) / 2 - r; // north is up
      const dx = c - (GRID - 1) / 2;
      points.push({
        lat: lat0 + (dy * SPACING_KM) / 111,
        lng: lng0 + (dx * SPACING_KM) / (111 * Math.cos((lat0 * Math.PI) / 180)),
      });
    }
  }

  const ranks = new Array(points.length).fill(null);
  const rivalCounts = {};
  const BATCH = 5;
  for (let i = 0; i < points.length; i += BATCH) {
    const batch = points.slice(i, i + BATCH);
    const results = await Promise.all(
      batch.map((p) => serpMaps(apiKey, keyword, p.lat, p.lng).catch(() => []))
    );
    results.forEach((list, j) => {
      const idx = list.findIndex(
        (r) =>
          (placeId && (r.place_id === placeId || r.data_id === placeId)) ||
          sameBusiness(r.title, title)
      );
      ranks[i + j] = idx >= 0 ? idx + 1 : null;
      const weak = ranks[i + j] === null || ranks[i + j] > 3;
      if (weak && list[0] && list[0].title && !sameBusiness(list[0].title, title)) {
        rivalCounts[list[0].title] = (rivalCounts[list[0].title] || 0) + 1;
      }
    });
  }

  let rival = null;
  let best = 0;
  for (const name of Object.keys(rivalCounts)) {
    if (rivalCounts[name] > best) {
      best = rivalCounts[name];
      rival = name;
    }
  }
  return summarize(ranks, title, rival, false);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Send JSON with business, keyword, city." }, 400);
  }
  const business = String(body.business || "").trim().slice(0, 120);
  const keyword = String(body.keyword || "").trim().slice(0, 80);
  const city = String(body.city || "").trim().slice(0, 80);
  if (!business || !keyword || !city) {
    return json({ ok: false, error: "business, keyword and city are all required." }, 400);
  }

  if (!env.SERPAPI_KEY) {
    return json(sampleScan(business, keyword));
  }

  const cacheKey = new Request(
    "https://gridrank.internal/scan?b=" + encodeURIComponent(normalize(business)) +
      "&k=" + encodeURIComponent(normalize(keyword)) +
      "&c=" + encodeURIComponent(normalize(city))
  );
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  try {
    const result = await liveScan(env.SERPAPI_KEY, business, keyword, city);
    const response = json(result);
    const toCache = new Response(response.clone().body, response);
    toCache.headers.set("Cache-Control", "public, max-age=" + CACHE_SECONDS);
    context.waitUntil(cache.put(cacheKey, toCache));
    return response;
  } catch (err) {
    const fallback = sampleScan(business, keyword);
    fallback.note = "Live scan failed, showing sample data.";
    return json(fallback);
  }
}
