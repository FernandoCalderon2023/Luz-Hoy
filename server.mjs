import http from "node:http";
import { readFile, writeFile, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(dir, "data.json");
const PORT = 8765;

if (!existsSync(DATA)) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const add = n => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  await writeFile(DATA, JSON.stringify({
    goals: [{ t: "Elegir mi foco principal de hoy", done: false }],
    dls: [{ t: "Ejemplo: pagar arriendo", d: add(2) }, { t: "Ejemplo: cita médica", d: add(6) }],
    tasks: [{ t: "Ejemplo: ordenar 10 minutos", done: false }], mind: []
  }, null, 2));
}

const server = http.createServer(async (req, res) => {
  try {
    const pathOnly = new URL(req.url, "http://x").pathname;
    if (pathOnly === "/api/data" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return res.end(await readFile(DATA, "utf8"));
    }
    if (pathOnly === "/api/data" && req.method === "POST") {
      let body = "";
      req.on("data", c => { body += c; if (body.length > 1e6) req.destroy(); });
      req.on("end", async () => {
        try {
          const parsed = JSON.parse(body);
          if (!Array.isArray(parsed.goals) || !Array.isArray(parsed.dls) || !Array.isArray(parsed.tasks)) throw new Error("bad");
          const tmp = DATA + ".tmp";
          await writeFile(tmp, JSON.stringify(parsed, null, 2));
          await rename(tmp, DATA);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end('{"ok":true}');
        } catch { res.writeHead(400); res.end('{"ok":false}'); }
      });
      return;
    }
    if (pathOnly === "/calma.png" || pathOnly === "/calma2.png" || pathOnly === "/calma3.png") {
      res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" });
      return res.end(await readFile(path.join(dir, "public", pathOnly.slice(1))));
    }
    if (pathOnly === "/icon.jpg") {
      res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" });
      return res.end(await readFile(path.join(dir, "public", "icon.jpg")));
    }
    if (pathOnly === "/board-cover.jpg") {
      res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" });
      return res.end(await readFile(path.join(dir, "public", "board-cover.jpg")));
    }
    if (pathOnly === "/candy.jpg") {
      res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" });
      return res.end(await readFile(path.join(dir, "public", "candy.jpg")));
    }
    if (pathOnly === "/calma-loop.wav") {
      res.writeHead(200, { "Content-Type": "audio/wav", "Cache-Control": "public, max-age=86400" });
      return res.end(await readFile(path.join(dir, "public", "calma-loop.wav")));
    }
    if (pathOnly === "/" || pathOnly === "/luz-hoy.html" || pathOnly === "/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store, no-cache, must-revalidate", "Pragma": "no-cache", "Expires": "0" });
      return res.end(await readFile(path.join(dir, "public", "luz-hoy.html"), "utf8"));
    }
    res.writeHead(404); res.end("No encontrado");
  } catch { res.writeHead(500); res.end("Error"); }
});
server.listen(PORT, "0.0.0.0", () => console.log("Luz-Hoy en puerto " + PORT));
