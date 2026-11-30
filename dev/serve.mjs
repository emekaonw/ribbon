/* A small static file server for local work. Usage: node dev/serve.mjs [dir=web] [port=4173]
   Open http://localhost:4173/?demo to run Ribbon on made-up data with no account. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

export function serve(dir = "web", port = 4173) {
  const root = resolve(dir);
  const server = createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const file = normalize(join(root, p));
      if (!file.startsWith(root)) throw new Error("outside root");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      res.end(body);
    } catch (e) { res.writeHead(404); res.end("Not found"); }
  });
  return new Promise(ok => server.listen(port, () => ok(server)));
}

if (import.meta.url === new URL(process.argv[1], "file://").href) {
  const [dir, port] = [process.argv[2] || "web", Number(process.argv[3]) || 4173];
  await serve(dir, port);
  console.log(`Serving ${dir} at http://localhost:${port}/  (add ?demo for the sample data)`);
}
