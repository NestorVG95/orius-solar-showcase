import test from "node:test";
import assert from "node:assert/strict";
import { classifyResource } from "../scripts/network-policy.mjs";

const policy = { origin: "http://127.0.0.1:3101", baseURL: "http://127.0.0.1:3101/orius-solar-showcase/", files: ["index.html", "styles.css", "app.js"] };
const classify = (url, type = "Image") => classifyResource({ url, type }, policy);
const embedded = (svg) => "data:image/svg+xml," + encodeURIComponent(svg);
const shape = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M1 1h10v10z" fill="#ffffff"/></svg>';

test("HTTP traffic still requires exact origin, file allowlist and no query", () => {
  for (const file of ["", "index.html", "styles.css", "app.js"]) assert.equal(classify(policy.baseURL + file).allowed, true);
  for (const url of ["https://example.com/styles.css", "https://127.0.0.1:3101/orius-solar-showcase/styles.css", policy.origin + "/favicon.ico", policy.baseURL + "unknown.svg", policy.baseURL + "app.js?value=synthetic"]) assert.equal(classify(url).allowed, false);
});
test("WebSocket, FTP and file connections are rejected, even on loopback", () => {
  for (const url of ["ws://127.0.0.1:3101/orius-solar-showcase/app.js", "wss://example.com/socket", "ftp://example.com/file", "file:///tmp/sample.svg"]) assert.equal(classify(url).allowed, false);
});
test("small shape-only data Image is embedded content rather than network traffic", () => {
  const result = classify(embedded(shape)); assert.equal(result.allowed, true); assert.equal(result.kind, "embedded"); assert.equal(result.mime, "image/svg+xml");
  assert.equal(classify("data:image/svg+xml;base64," + Buffer.from(shape).toString("base64")).allowed, true);
});
test("data navigation, scripts, unknown MIME and invalid encoding are rejected", () => {
  assert.equal(classify(embedded(shape), "Document").allowed, false); assert.equal(classify(embedded(shape), "Script").allowed, false);
  for (const url of ["data:text/html,<h1>sample</h1>", "data:image/png;base64,AAAA", "data:image/svg+xml,%INVALID", "data:image/svg+xml;base64,!invalid!"]) assert.equal(classify(url).allowed, false);
});
test("embedded SVG cannot introduce executable markup or external references", () => {
  for (const svg of ['<svg><script>sample()</script></svg>', '<svg><foreignObject>sample</foreignObject></svg>', '<svg><image href="https://example.com/sample.png"/></svg>', '<svg onload="sample()"><path/></svg>', '<svg><path fill="url(https://example.com/sample.svg)"/></svg>', '<svg><path fill="u&#114;l(sample)"/></svg>']) assert.equal(classify(embedded(svg)).allowed, false);
});
test("oversized embedded SVG is rejected", () => assert.equal(classify(embedded(`<svg>${" ".repeat(16_385)}</svg>`)).allowed, false));
