// What flies above me: aircraft near a point from open ADS-B data (adsb.fi, adsb.lol; no key), and a flight's route from
// adsbdb. Served at sky.hania360.com/api/sky/planes and /api/sky/route, for the sky app, HaniaGo and HaniaION.
// Military aircraft (flagged in the open database) are left out on purpose: only civil traffic is shown.

const UA = { "user-agent": "Hania360/1 (+https://sky.hania360.com)", accept: "application/json" };
const OK_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*hania360\.com$|^https:\/\/[a-z0-9-]+\.lior-hania\.workers\.dev$/;

export function cors(request, res) {
  const o = request.headers.get("origin") || "";
  if (OK_ORIGIN.test(o)) { res.headers.set("access-control-allow-origin", o); res.headers.set("vary", "origin"); }
  return res;
}
const json = (b, s, cc) => new Response(JSON.stringify(b), { status: s || 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": cc || "no-store" } });

// one aircraft as the apps need it; null for what should not be shown
export function slim(a) {
  if (!a || typeof a.lat !== "number" || typeof a.lon !== "number") return null;
  if ((a.dbFlags || 0) & 1) return null; // military
  if (/^C/.test(a.category || "")) return null; // vehicles and obstacles on the ground
  const ground = a.alt_baro === "ground", ft = ground ? 0 : typeof a.alt_geom === "number" ? a.alt_geom : typeof a.alt_baro === "number" ? a.alt_baro : null;
  if (ft == null) return null;
  return {
    h: String(a.hex || "").slice(0, 8), cs: String(a.flight || "").trim().slice(0, 10), r: String(a.r || "").slice(0, 12), ty: String(a.t || "").slice(0, 6),
    la: +a.lat.toFixed(4), lo: +a.lon.toFixed(4), ft: Math.round(ft), g: ground ? 1 : 0, kt: typeof a.gs === "number" ? Math.round(a.gs) : null,
    trk: typeof a.track === "number" ? Math.round(a.track) : null, vr: typeof a.baro_rate === "number" ? a.baro_rate : typeof a.geom_rate === "number" ? a.geom_rate : 0,
    cat: String(a.category || "").slice(0, 2), nic: typeof a.nic === "number" ? a.nic : null, nacp: typeof a.nac_p === "number" ? a.nac_p : null,
    age: typeof a.seen_pos === "number" ? Math.round(a.seen_pos) : 0,
  };
}

export async function skyPlanes(url, ctx, request) {
  const la = +url.searchParams.get("lat"), lo = +url.searchParams.get("lon"), nm = Math.min(150, Math.max(20, +url.searchParams.get("nm") || 80));
  if (!isFinite(la) || !isFinite(lo) || Math.abs(la) > 85 || Math.abs(lo) > 180) return cors(request, json({ error: "place" }, 400));
  // a cell of about 5 km and a few seconds: many phones in one place share one request
  const cla = (Math.round(la * 20) / 20).toFixed(2), clo = (Math.round(lo * 20) / 20).toFixed(2);
  const key = new Request(`https://sky.hania360.com/api/sky/planes?c=${cla},${clo},${nm}`), cache = caches.default;
  const hit = await cache.match(key);
  if (hit && Date.now() - +(hit.headers.get("x-at") || 0) < 7000) return cors(request, new Response(hit.body, hit));
  // two open sources with the same fields: adsb.fi first, adsb.lol when it does not answer
  // the open sources refuse Cloudflare's servers: HaniaION (Google Cloud) fetches the same data for us first
  const SRC = [["haniaion", `https://gps.hania360.com/api/air/planes?lat=${cla}&lon=${clo}&nm=${nm}`], ["adsb.fi", `https://opendata.adsb.fi/api/v2/lat/${cla}/lon/${clo}/dist/${Math.min(nm, 250)}`], ["adsb.lol", `https://api.adsb.lol/v2/point/${cla}/${clo}/${nm}`]];
  let list = null, src = "", why = [];
  for (const [name, u] of SRC) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(7000) }); why.push(name + " " + r.status); if (!r.ok) continue; const j = await r.json(), l = j && (j.ac || j.aircraft); if (Array.isArray(l)) { list = l; src = name === "haniaion" ? j.src || name : name; break; } } catch (e) { why.push(name + " " + (e && e.name)); }
  }
  if (!list) return cors(request, hit ? new Response(hit.body, hit) : json({ error: "source", why: why.join(", ") }, 503));
  const ac = list.map(slim).filter(Boolean).slice(0, 250);
  const body = JSON.stringify({ t: Date.now(), at: [+cla, +clo], nm, ac, src });
  const res = new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-at": String(Date.now()) } });
  ctx && ctx.waitUntil && ctx.waitUntil(cache.put(key, new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60", "x-at": String(Date.now()) } })));
  return cors(request, res);
}

// Hebrew names for the cities flights from and to Israel use most
export const HE_CITY = { TLV: "תל אביב", ETM: "אילת", HFA: "חיפה", ATH: "אתונה", LCA: "לרנקה", PFO: "פאפוס", IST: "איסטנבול", SAW: "איסטנבול", AYT: "אנטליה", ADB: "איזמיר", FCO: "רומא", MXP: "מילאנו", LIN: "מילאנו", BGY: "ברגמו", VCE: "ונציה", NAP: "נאפולי", CTA: "קטניה", PMO: "פלרמו", BLQ: "בולוניה", CDG: "פריז", ORY: "פריז", NCE: "ניס", MRS: "מרסיי", LYS: "ליון", LHR: "לונדון", LGW: "לונדון", STN: "לונדון", LTN: "לונדון", MAN: "מנצ׳סטר", FRA: "פרנקפורט", MUC: "מינכן", BER: "ברלין", DUS: "דיסלדורף", HAM: "המבורג", CGN: "קלן", VIE: "וינה", ZRH: "ציריך", GVA: "ז׳נבה", BSL: "באזל", AMS: "אמסטרדם", BRU: "בריסל", CRL: "בריסל", PRG: "פראג", BUD: "בודפשט", WAW: "ורשה", KRK: "קרקוב", OTP: "בוקרשט", SOF: "סופיה", BEG: "בלגרד", ZAG: "זאגרב", LJU: "ליובליאנה", TBS: "טביליסי", BUS: "בטומי", GYD: "באקו", EVN: "ירוואן", TAS: "טשקנט", ALA: "אלמטי", NQZ: "אסטנה", KBP: "קייב", MSQ: "מינסק", SVO: "מוסקבה", VKO: "מוסקבה", LED: "סנט פטרבורג", RIX: "ריגה", VNO: "וילנה", TLL: "טאלין", HEL: "הלסינקי", CPH: "קופנהגן", ARN: "שטוקהולם", OSL: "אוסלו", DUB: "דבלין", MAD: "מדריד", BCN: "ברצלונה", AGP: "מלגה", PMI: "פלמה", LIS: "ליסבון", OPO: "פורטו", MLA: "מלטה", SKG: "סלוניקי", HER: "כרתים", RHO: "רודוס", JMK: "מיקונוס", JTR: "סנטוריני", CFU: "קורפו", TIV: "טיבט", TGD: "פודגוריצה", DXB: "דובאי", DWC: "דובאי", AUH: "אבו דאבי", BAH: "בחריין", DOH: "דוחה", MCT: "מוסקט", AMM: "עמאן", AQJ: "עקבה", CAI: "קהיר", SSH: "שארם א־שייח׳", HRG: "הורגדה", RAK: "מרקש", CMN: "קזבלנקה", ADD: "אדיס אבבה", NBO: "ניירובי", JNB: "יוהנסבורג", DEL: "דלהי", BOM: "מומבאי", BKK: "בנגקוק", HKT: "פוקט", HKG: "הונג קונג", PEK: "בייג׳ינג", PVG: "שנגחאי", ICN: "סיאול", NRT: "טוקיו", HND: "טוקיו", SIN: "סינגפור", MNL: "מנילה", JFK: "ניו יורק", EWR: "ניו יורק", BOS: "בוסטון", MIA: "מיאמי", LAX: "לוס אנג׳לס", SFO: "סן פרנסיסקו", ORD: "שיקגו", IAD: "וושינגטון", YYZ: "טורונטו", YUL: "מונטריאול" };
// airlines by the ICAO letters of the call sign
export const HE_AIRLINE = { ELY: "אל על", ISR: "ישראייר", AIZ: "ארקיע", SUN: "סאנדור", RJA: "רויאל ג׳ורדניאן", THY: "טורקיש", PGT: "פגסוס", AEE: "אגיאן", OAL: "אולימפיק", DLH: "לופטהנזה", AUA: "אוסטריאן", SWR: "סוויס", AFR: "אייר פראנס", KLM: "KLM", BAW: "בריטיש", EZY: "איזיג׳ט", EJU: "איזיג׳ט", EZS: "איזיג׳ט", WZZ: "ויז", WMT: "ויז", WUK: "ויז", RYR: "ריינאייר", UAE: "אמירייטס", FDB: "פליידובאי", ETD: "איתיחאד", UAL: "יונייטד", DAL: "דלתא", AAL: "אמריקן", LOT: "LOT", AZG: "סילקוויי ווסט", AHY: "אזרבייג׳ן איירליינס", TAR: "טוניסאייר", MSR: "אג׳יפטאייר", ETH: "אתיופיאן", AIC: "אייר אינדיה", CCA: "אייר צ׳יינה", HVN: "וייטנאם איירליינס", ITY: "ITA", IBE: "איבריה", VLG: "וואלינג", TAP: "TAP", BBG: "בלוברד", TVS: "סמארטווינגס", ENT: "אנטר אייר", BMS: "בלו אייר", ROT: "טארום", BUC: "בולגריה אייר", MGX: "מונטנגרו", CYP: "סייפרוס איירווייז", AMC: "אייר מלטה", TUI: "TUI", CFG: "קונדור", EWG: "יורווינגס", SXS: "סאן אקספרס", AXY: "אקסיס" };

export async function skyRoute(url, ctx, request) {
  const cs = String(url.searchParams.get("cs") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  if (cs.length < 3) return cors(request, json({ error: "cs" }, 400));
  const key = new Request("https://sky.hania360.com/api/sky/route?cs=" + cs), cache = caches.default;
  const hit = await cache.match(key); if (hit) return cors(request, new Response(hit.body, hit));
  let fr = null, st = 0;
  try { const r = await fetch("https://api.adsbdb.com/v0/callsign/" + cs, { headers: UA, signal: AbortSignal.timeout(8000) }); st = r.status; if (r.ok) { const j = await r.json(); fr = j && j.response && j.response.flightroute; } } catch (e) { st = -1; }
  const place = (p) => p && { iata: p.iata_code || "", city: HE_CITY[p.iata_code] || p.municipality || p.name || "", name: p.name || "", country: p.country_name || "", la: +p.latitude || null, lo: +p.longitude || null };
  const al = fr && fr.airline, body = fr ? { cs, airline: HE_AIRLINE[cs.slice(0, 3)] || (al && al.name) || "", from: place(fr.origin), to: place(fr.destination) } : { cs, none: true };
  if (st === -1 || st >= 500) return cors(request, json({ cs, none: true, retry: true }, 200));
  const ttl = fr ? 12 * 3600 : 3600, res = new Response(JSON.stringify(body), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + ttl } });
  ctx && ctx.waitUntil && ctx.waitUntil(cache.put(key, res.clone()));
  return cors(request, res);
}
