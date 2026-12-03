import test from "node:test";
import assert from "node:assert/strict";
import { startDemoServer } from "../scripts/serve.mjs";

test("review server binds loopback and exposes only the static base-path allowlist", async () => {
  const local = await startDemoServer({ port: 0 });
  try {
    assert.equal(local.server.address().address, "127.0.0.1");
    const html = await fetch(local.url); assert.equal(html.status, 200); assert.match(html.headers.get("content-type"), /^text\/html/);
    assert.match(await html.text(), /Orius Solar Showcase/);
    const script = await fetch(local.url + "app.js"); assert.equal(script.status, 200); assert.match(script.headers.get("content-type"), /^text\/javascript/);
    for (const file of [".git/config", "package.json", "SECURITY.md", "api/index.php", "../README.md", "%2e%2e/.git/config"]) assert.equal((await fetch(local.url + file)).status, 404);
    assert.equal((await fetch(local.url, { method: "POST", body: "synthetic test" })).status, 405);
    assert.equal(await (await fetch(local.url + "styles.css", { method: "HEAD" })).text(), "");
  } finally { await local.close(); }
});
