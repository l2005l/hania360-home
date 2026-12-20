// HaniaCapsule: one Durable Object per capsule. A capsule is a letter (and one small picture) that is sealed
// until a chosen moment. Until then the server does not hand the text out to anyone, the writer included:
// the link only shows the title, who wrote it, and the countdown. After the moment it opens for everyone
// who holds the link. Nothing identifies a person; a capsule is reached by its id and a secret key.
// The writer's own key can delete the capsule at any time, and the capsule deletes itself a year after it opened.

const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, " ").slice(0, n);
const line = (s, n) => clean(s, n).replace(/\s+/g, " ").trim();
const json = (o, s = 200) => Response.json(o, { status: s, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
const token = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[x % 57]).join(""); };
const sha = async (s) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))).slice(0, 43);
export const MAX_TEXT = 4000, MAX_PHOTO = 260000, MIN_MS = 5 * 60e3, MAX_FREE_MS = 367 * 864e5, KEEP_MS = 365 * 864e5;

export class Capsule {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async fetch(req) {
    const b = await req.json().catch(() => null);
    if (!b || typeof b.op !== "string") return json({ error: "bad" }, 400);
    const st = this.ctx.storage, now = Date.now();
    if (b.op === "new") {
      if (await st.get("meta")) return json({ error: "taken" }, 409);
      const text = clean(b.text, MAX_TEXT).trim(), title = line(b.title, 80), from = line(b.from, 40), to = line(b.to, 40);
      const openAt = Number(b.openAt), photo = typeof b.photo === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.photo) ? b.photo : "";
      if (text.length < 2) return json({ error: "text" }, 400);
      if (!Number.isFinite(openAt) || openAt < now + MIN_MS) return json({ error: "early" }, 400);
      if (openAt > now + MAX_FREE_MS) return json({ error: "late" }, 400);
      if (photo.length > MAX_PHOTO) return json({ error: "photo" }, 413);
      const meta = { title: title || "קפסולת זמן", from, to, openAt, created: now, hasPhoto: !!photo, theme: /^(night|dawn|garden|sea)$/.test(b.theme) ? b.theme : "night" };
      await st.put({ meta, text, photo, rk: await sha("r" + b.rk), ok: await sha("o" + b.ok) });
      await st.setAlarm(openAt + KEEP_MS);
      return json({ ok: true, meta });
    }
    const meta = await st.get("meta");
    if (!meta) return json({ error: "gone" }, 404);
    if (b.op === "get") {
      if ((await st.get("rk")) !== await sha("r" + b.rk)) return json({ error: "key" }, 403);
      if (now < meta.openAt) return json({ sealed: true, meta, now });
      return json({ sealed: false, meta, now, text: await st.get("text"), photo: await st.get("photo") });
    }
    if (b.op === "del") {
      if ((await st.get("ok")) !== await sha("o" + b.ok)) return json({ error: "key" }, 403);
      await st.deleteAlarm(); await st.deleteAll(); return json({ ok: true });
    }
    return json({ error: "op" }, 400);
  }
}

export async function capsuleApi(request, env, url) {
  if (request.method !== "POST" || !env.CAPSULE) return json({ error: "not found" }, 404);
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== "object") return json({ error: "bad" }, 400);
  const op = url.pathname.replace("/api/cap/", "");
  if (!["new", "get", "del"].includes(op)) return json({ error: "op" }, 404);
  b.op = op;
  if (op === "new") { b.id = token(10); b.rk = token(14); b.ok = token(18); }
  if (!/^[A-Za-z0-9]{10}$/.test(b.id || "")) return json({ error: "id" }, 400);
  const r = await env.CAPSULE.get(env.CAPSULE.idFromName("c:" + b.id)).fetch("https://c/", { method: "POST", body: JSON.stringify({ op, text: b.text, title: b.title, from: b.from, to: b.to, openAt: b.openAt, photo: b.photo, theme: b.theme, rk: b.rk, ok: b.ok }) });
  if (op !== "new" || !r.ok) return r;
  const j = await r.json();
  return json(Object.assign(j, { id: b.id, rk: b.rk, ok: b.ok }));
}
