import { kv } from "@vercel/kv";

const KEY = "luz-hoy:data";

// Respaldo en memoria (solo si aún no se creó el KV store en Vercel).
// Ojo: en serverless la memoria no se comparte entre instancias; crea el
// KV store en el dashboard para que la nube guarde de verdad.
let mem = null;

function seed() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const add = n => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  return {
    goals: [{ t: "Elegir mi foco principal de hoy", done: false }],
    dls: [{ t: "Ejemplo: pagar arriendo", d: add(2) }, { t: "Ejemplo: cita médica", d: add(6) }],
    tasks: [{ t: "Ejemplo: ordenar 10 minutos", done: false }],
    mind: []
  };
}

function hasKv() {
  return !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

function valid(d) {
  return d && Array.isArray(d.goals) && Array.isArray(d.dls) && Array.isArray(d.tasks);
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-sync-token");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();

  // Candado opcional: si en Vercel defines SYNC_TOKEN, la app debe enviarlo.
  const token = process.env.SYNC_TOKEN;
  if (token && req.headers["x-sync-token"] !== token) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }

  try {
    if (req.method === "GET") {
      const data = hasKv() ? ((await kv.get(KEY)) || seed()) : (mem || seed());
      return res.status(200).json(data);
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!valid(body)) return res.status(400).json({ ok: false });
      if (hasKv()) await kv.set(KEY, body);
      else mem = body;
      return res.status(200).json({ ok: true, persistent: hasKv() });
    }
    return res.status(405).json({ ok: false });
  } catch {
    return res.status(500).json({ ok: false });
  }
}
