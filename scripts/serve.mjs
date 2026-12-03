import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { artifactFiles, root } from "./contracts.mjs";

const prefix = "/orius-solar-showcase/";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };

export async function startDemoServer({ port = 3101 } = {}) {
  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (!["GET", "HEAD"].includes(request.method)) { response.writeHead(405, { Allow: "GET, HEAD" }); response.end("Method not allowed."); return; }
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    if (pathname === "/") { response.writeHead(302, { Location: prefix }); response.end(); return; }
    const file = pathname === prefix ? "index.html" : pathname.startsWith(prefix) ? pathname.slice(prefix.length) : "";
    if (!artifactFiles.includes(file)) { response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); response.end("Not found."); return; }
    try {
      const body = await readFile(resolve(root, "portal", file));
      response.writeHead(200, { "Content-Type": types[extname(file)] }); response.end(request.method === "HEAD" ? undefined : body);
    } catch { response.writeHead(500); response.end("The sample resource is unavailable."); }
  });
  await new Promise((accept, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", accept); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { server, origin, url: origin + prefix, close: () => new Promise((accept, reject) => server.close((error) => error ? reject(error) : accept())) };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const local = await startDemoServer();
  console.log(`Local static demo (no build): ${local.url}`);
  const stop = async () => { await local.close(); process.exit(0); };
  process.once("SIGINT", stop); process.once("SIGTERM", stop);
}
