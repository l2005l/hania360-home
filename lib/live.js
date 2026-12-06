// HaniaLive (live.hania360.com): the data behind the live 3D map of Israel. Every source is public and free, asked once
// for everyone and cached at the edge for a short while:
//   planes: open ADS-B data (lib/planes.js, through HaniaION); rail: Israel Railways' timetable from the Ministry of
//   Transport's open GTFS (the daily rail job, "rail-data" branch); weather and air: Open-Meteo; earthquakes: EMSC
//   (with USGS as a second source). Nothing about the visitor is kept.
import { skyPlanes, skyRoute } from "./planes.js";

const UA = { "user-agent": "Hania360/1 (+https://live.hania360.com)", accept: "application/json" };
const json = (b, ttl) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + (ttl || 60), "access-control-allow-origin": "*" } });

// one answer for everyone, kept for ttl seconds
async function shared(name, ttl, ctx, fn) {
  const key = new Request("https://live.hania360.com/_c/" + name), cache = caches.default, hit = await cache.match(key);
  if (hit) return hit.json();
  const out = await fn();
  ctx && ctx.waitUntil && ctx.waitUntil(cache.put(key, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + ttl } })));
  return out;
}
async function getJson(url, ms) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms || 9000) });
  if (!r.ok) throw new Error(new URL(url).hostname + " " + r.status);
  return r.json();
}

// The places the weather comes from: north to south, Hebrew names
export const CITIES = [
  ["מטולה", 33.28, 35.58], ["קצרין", 32.99, 35.69], ["צפת", 32.96, 35.5], ["נהריה", 33.01, 35.1], ["חיפה", 32.79, 34.99], ["טבריה", 32.79, 35.53],
  ["נצרת", 32.7, 35.3], ["בית שאן", 32.5, 35.5], ["חדרה", 32.44, 34.92], ["נתניה", 32.32, 34.86], ["אריאל", 32.1, 35.17], ["תל אביב", 32.08, 34.78],
  ["ירושלים", 31.77, 35.21], ["אשדוד", 31.8, 34.65], ["אשקלון", 31.67, 34.57], ["ים המלח", 31.2, 35.36], ["ערד", 31.26, 35.21], ["באר שבע", 31.25, 34.79],
  ["מצפה רמון", 30.61, 34.8], ["יטבתה", 29.9, 35.06], ["אילת", 29.56, 34.95],
];

async function weather(ctx) {
  return shared("wx2", 600, ctx, async () => {
    const la = CITIES.map((c) => c[1]).join(","), lo = CITIES.map((c) => c[2]).join(",");
    const [w, a] = await Promise.all([
      getJson(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day,precipitation&timezone=Asia%2FJerusalem`),
      getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&current=european_aqi,pm2_5,pm10,dust,uv_index&timezone=Asia%2FJerusalem`).catch(() => null),
    ]);
    const W = Array.isArray(w) ? w : [w], A = Array.isArray(a) ? a : a ? [a] : [];
    return { t: Date.now(), cities: CITIES.map(([n, lat, lon], i) => {
      const c = (W[i] && W[i].current) || {}, q = (A[i] && A[i].current) || {};
      return { n, lat, lon, t: c.temperature_2m, f: c.apparent_temperature, h: c.relative_humidity_2m, code: c.weather_code, ws: c.wind_speed_10m, wd: c.wind_direction_10m, wg: c.wind_gusts_10m,
        day: c.is_day, rain: c.precipitation, aqi: q.european_aqi, pm25: q.pm2_5, pm10: q.pm10, dust: q.dust, uv: q.uv_index };
    }) };
  });
}

async function quakes(ctx) {
  return shared("eq3", 300, ctx, async () => {
    const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 19), box = { la0: 28.8, la1: 33.6, lo0: 33.6, lo1: 37 };
    let out = [], src = "EMSC";
    try {
      const d = await getJson(`https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=60&orderby=time&start=${from}&minlat=${box.la0}&maxlat=${box.la1}&minlon=${box.lo0}&maxlon=${box.lo1}`);
      out = (d.features || []).map((f) => { const p = f.properties || {}; return { t: Date.parse(p.time), m: +p.mag, d: +p.depth, lat: +p.lat, lon: +p.lon, where: p.flynn_region || "" }; });
    } catch {
      src = "USGS";
      const d = await getJson(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&limit=60&starttime=${from}&minlatitude=${box.la0}&maxlatitude=${box.la1}&minlongitude=${box.lo0}&maxlongitude=${box.lo1}`);
      out = (d.features || []).map((f) => ({ t: f.properties.time, m: +f.properties.mag, d: f.geometry.coordinates[2], lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], where: f.properties.place || "" }));
    }
    return { t: Date.now(), src, list: out.filter((q) => isFinite(q.lat) && isFinite(q.m)) };
  });
}

// Israel Railways by the timetable: stations with their place, and today's trips (and last night's that run past midnight)
async function rail(ctx) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  return shared("rail2-" + day, 3 * 3600, ctx, async () => {
    const r = await fetch("https://raw.githubusercontent.com/l2005l/hania360-home/rail-data/rail.json", { headers: UA, cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!r.ok) throw new Error("rail " + r.status);
    const d = await r.json(), pos = d.pos || {}, prev = new Date(Date.parse(day + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
    const used = new Set(), trips = [];
    for (const i of d.days[day] || []) { trips.push(d.trips[i]); }
    for (const i of d.days[prev] || []) { const tr = d.trips[i]; if (tr.length && tr[tr.length - 1][1] > 1440) trips.push(tr.map(([s, m]) => [s, m - 1440])); }
    trips.forEach((tr) => tr.forEach(([s]) => used.add(s)));
    const stations = {}; for (const s of used) if (pos[s]) stations[s] = [d.stations[s] || "", pos[s][0], pos[s][1]];
    return { day, at: d.at, stations, trips: trips.filter((tr) => tr.every(([s]) => stations[s])) };
  });
}


// ---------- a trail by name: marked hiking routes, named paths, the stream itself, or what is near a place (OpenStreetMap) ----------
const OVP = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const IL_BOX = "(29.4,34.2,33.4,35.95)";
async function overpass(q) {
  let err;
  for (const u of OVP) {
    try { const r = await fetch(u, { method: "POST", headers: { ...UA, "content-type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(22000) }); if (r.ok) return await r.json(); err = new Error("overpass " + r.status); } catch (e) { err = e; }
  }
  throw err;
}
const km2 = (a, b) => { const R = 6371, r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
// pieces of a line, joined end to end where they meet (reversed when needed); the longest chain wins
function chain(parts) {
  parts = parts.filter((p) => p.length > 1).map((p) => p.slice()); if (!parts.length) return [];
  const near = (a, b) => km2(a, b) < 0.05;
  let best = [];
  while (parts.length) {
    let line = parts.shift(), grew = true;
    while (grew) { grew = false;
      for (let i = 0; i < parts.length; i++) { const p = parts[i], s = line[0], e = line[line.length - 1];
        if (near(e, p[0])) line = line.concat(p.slice(1)); else if (near(e, p[p.length - 1])) line = line.concat(p.slice().reverse().slice(1)); else if (near(s, p[p.length - 1])) line = p.concat(line.slice(1)); else if (near(s, p[0])) line = p.slice().reverse().concat(line.slice(1)); else continue;
        parts.splice(i, 1); grew = true; break; } }
    if (len(line) > len(best)) best = line;
  }
  return best;
}
const len = (l) => l.reduce((s, p, i) => i ? s + km2(l[i - 1], p) : 0, 0);
const thin = (l, n) => { if (l.length <= n) return l; const k = l.length / n, out = []; for (let i = 0; i < n; i++) out.push(l[Math.floor(i * k)]); out.push(l[l.length - 1]); return out; };
const geomOf = (w) => (w.geometry || []).map((g) => [+g.lon.toFixed(5), +g.lat.toFixed(5)]);
function routeOf(el, kind) {
  const parts = el.type === "relation" ? (el.members || []).filter((m) => m.type === "way" && m.geometry).map(geomOf) : [geomOf(el)];
  const line = chain(parts), km = len(line);
  const t = el.tags || {}, nm = t["name:he"] || t.name || t.ref || (t.osmc_symbol ? "שביל מסומן" : "שביל");
  const col = { red: "אדום", blue: "כחול", green: "ירוק", black: "שחור", orange: "כתום", purple: "סגול", yellow: "צהוב" }[String(t.colour || t.color || (t["osmc:symbol"] || "").split(":")[0] || "").toLowerCase()];
  return line.length > 1 ? { name: nm + (col && !nm.includes(col) ? " (סימון " + col + ")" : ""), kind, km: Math.round(km * 10) / 10, coords: thin(line, 700) } : null;
}
const esc = (q) => q.replace(/[\\"^$.*+?()[\]{}|]/g, (c) => "\\" + c);
export async function trails(q, ctx) {
  q = String(q || "").trim().slice(0, 50); if (q.length < 2) return { routes: [] };
  return shared("trail1-" + encodeURIComponent(q.toLowerCase()), 7 * 86400, ctx, async () => {
    const Q = esc(q.replace(/^(מסלול|טיול|שביל)\s+/, "")), routes = [];
    // 1. marked hiking routes and 2. named paths, and 3. the stream or wadi of that name
    const d = await overpass(`[out:json][timeout:20];(relation["route"~"hiking|foot|walking"]["name"~"${Q}",i]${IL_BOX};relation["route"~"hiking|foot|walking"]["name:he"~"${Q}",i]${IL_BOX};way["highway"~"path|footway|track|steps"]["name"~"${Q}",i]${IL_BOX};way["waterway"~"stream|river|wadi"]["name"~"${Q}",i]${IL_BOX};);out geom 60;`).catch(() => ({ elements: [] }));
    const els = d.elements || [];
    els.filter((e) => e.type === "relation").slice(0, 5).forEach((e) => { const r = routeOf(e, "מסלול מסומן"); if (r) routes.push(r); });
    const byName = (filter, kind) => { const ws = els.filter(filter), names = [...new Set(ws.map((w) => (w.tags || {}).name))]; names.slice(0, 3).forEach((n) => { const line = chain(ws.filter((w) => (w.tags || {}).name === n).map(geomOf)); if (line.length > 1) routes.push({ name: n, kind, km: Math.round(len(line) * 10) / 10, coords: thin(line, 700) }); }); };
    byName((e) => e.type === "way" && e.tags && e.tags.highway, "שביל");
    byName((e) => e.type === "way" && e.tags && e.tags.waterway, "לאורך הנחל");
    // the place itself, and the marked routes near it
    let place = null;
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=il&accept-language=he&q=" + encodeURIComponent(q), { headers: UA, signal: AbortSignal.timeout(8000) }); const a = r.ok ? (await r.json())[0] : null;
      if (a) place = { lat: +a.lat, lon: +a.lon, name: String(a.name || a.display_name || q).slice(0, 60) };
    } catch {}
    if (place && routes.length < 4) {
      const n = await overpass(`[out:json][timeout:20];relation["route"~"hiking|foot|walking"](around:2500,${place.lat},${place.lon});out geom 8;`).catch(() => ({ elements: [] }));
      (n.elements || []).forEach((e) => { const r = routeOf(e, "מסלול ליד " + place.name); if (r && r.km < 40 && !routes.some((x) => x.name === r.name && Math.abs(x.km - r.km) < 0.2)) routes.push(r); });
    }
    return { q, place, routes: routes.filter((r) => r.km >= 0.2).sort((a, b) => (a.kind === "מסלול מסומן" ? 0 : 1) - (b.kind === "מסלול מסומן" ? 0 : 1)).slice(0, 8) };
  });
}

export async function liveApi(request, url, ctx) {
  const p = url.pathname;
  try {
    if (p === "/api/live/planes") {
      // two circles cover the country and the sea next to it; each is shared by everyone for a few seconds
      const part = url.searchParams.get("part") === "s" ? ["30.9", "34.85"] : ["32.55", "35.05"];
      const u = new URL("https://live.hania360.com/api/sky/planes?lat=" + part[0] + "&lon=" + part[1] + "&nm=110");
      return skyPlanes(u, ctx, request);
    }
    if (p === "/api/live/route") return skyRoute(url, ctx, request);
    if (p === "/api/live/wx") return json(await weather(ctx), 300);
    if (p === "/api/live/quakes") return json(await quakes(ctx), 300);
    if (p === "/api/live/rail") return json(await rail(ctx), 1800);
    if (p === "/api/live/trail") return json(await trails(url.searchParams.get("q"), ctx), 3600);
  } catch (e) {
    return new Response(JSON.stringify({ error: "source", detail: String(e && e.message || e).slice(0, 120) }), { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
  return new Response("not found", { status: 404 });
}
