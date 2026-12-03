import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join, sep } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { startDemoServer } from "./serve.mjs";
import { artifactFiles } from "./contracts.mjs";
import { classifyResource } from "./network-policy.mjs";

if (process.env.GITHUB_ACTIONS !== "true") throw new Error("Browser E2E runs only in GitHub Actions. No local browser or build was started.");
if (process.platform !== "linux") throw new Error("This E2E harness is limited to the standard Ubuntu GitHub runner.");

const temporaryRoot = resolve(tmpdir());
const profile = await mkdtemp(join(temporaryRoot, "orius-showcase-e2e-"));
const chrome = "/usr/bin/google-chrome";
let browser, local, socket, browserError;
const requests = [], exceptions = [], pending = new Map(); let sequence = 0;

async function evaluate(expression) {
  const result = await command("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error("Browser expression failed: " + result.exceptionDetails.text);
  return result.result.value;
}
function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((accept, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 10000);
    pending.set(id, { accept, reject, timeout }); socket.send(JSON.stringify({ id, method, params }));
  });
}
function safeResourceDetails(request) {
  try {
    const url = new URL(request.url);
    return { protocol: url.protocol, host: url.host, path: ["http:", "https:"].includes(url.protocol) ? url.pathname : "[non-HTTP resource redacted]", queryPresent: Boolean(url.search), type: request.type, initiator: request.initiator };
  } catch { return { protocol: "[invalid URL redacted]", type: request.type, initiator: request.initiator }; }
}
async function until(expression, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if (await evaluate(expression)) return; } catch { /* Navigation can replace the execution context. */ }
    await delay(50);
  }
  throw new Error(`Browser condition timed out: ${label}`);
}

async function reloadToWelcome(label) {
  let timeout;
  let sawMainFrameNavigation = false;
  let onMessage, onClosed;
  const loaded = new Promise((accept, reject) => {
    onMessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.method === "Page.frameNavigated" && !message.params.frame.parentId) sawMainFrameNavigation = true;
      if (message.method === "Page.loadEventFired" && sawMainFrameNavigation) accept();
    };
    onClosed = () => reject(new Error(`CDP connection closed during reload: ${label}`));
    // Arm navigation/load listeners before Page.reload: the previous DOM still
    // contains a hidden guest button and must not satisfy the readiness check.
    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClosed);
    socket.addEventListener("error", onClosed);
    timeout = setTimeout(() => reject(new Error(`Page reload timed out: ${label}`)), 10000);
  });
  try {
    await Promise.all([loaded, command("Page.reload", { ignoreCache: true })]);
    assert.equal(await evaluate('(() => { const welcome = document.querySelector("#welcome-view"); const button = document.querySelector("#enter-demo"); return Boolean(welcome && !welcome.hidden && button && button.getClientRects().length && getComputedStyle(button).visibility !== "hidden" && document.querySelector("#app-shell")?.hidden); })()'), true, `New document welcome is not visible: ${label}`);
  } finally {
    clearTimeout(timeout);
    socket.removeEventListener("message", onMessage);
    socket.removeEventListener("close", onClosed);
    socket.removeEventListener("error", onClosed);
  }
}

try {
  console.log("Browser:", execFileSync(chrome, ["--version"], { encoding: "utf8" }).trim());
  console.log("Runner image:", process.env.ImageVersion || "not supplied");
  local = await startDemoServer({ port: 0 });
  browser = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-background-networking", "--disable-component-update", "--disable-default-apps", "--disable-extensions", "--no-first-run", "--no-default-browser-check", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore", shell: false });
  browser.once("error", (error) => { browserError = error; });
  let port;
  for (let attempt = 0; attempt < 100; attempt++) { if (browserError) throw browserError; try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); if (port) break; } catch { /* Wait for Chrome's loopback listener. */ } await delay(100); }
  assert.ok(port, "Chrome loopback debugging endpoint did not start.");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = tabs.find((tab) => tab.type === "page"); assert.ok(target);
  const endpoint = new URL(target.webSocketDebuggerUrl);
  assert.equal(endpoint.hostname, "127.0.0.1"); assert.equal(Number(endpoint.port), port);
  socket = new WebSocket(endpoint);
  await new Promise((accept, reject) => { socket.addEventListener("open", accept, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) { const request = pending.get(message.id); pending.delete(message.id); clearTimeout(request.timeout); message.error ? request.reject(new Error(message.error.message)) : request.accept(message.result); }
    if (message.method === "Network.requestWillBeSent") requests.push({ url: message.params.request.url, type: message.params.type, initiator: message.params.initiator.type });
    if (["Network.webSocketCreated", "Network.webTransportCreated"].includes(message.method)) requests.push({ url: message.params.url, type: message.method, initiator: "transport" });
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text);
  });
  await command("Network.enable"); await command("Runtime.enable"); await command("Page.enable");
  await command("Page.navigate", { url: local.url });
  await until('Boolean(document.querySelector("#enter-demo"))', "guest welcome");
  assert.equal(await evaluate('document.querySelectorAll("input[type=email], input[type=password]").length'), 0);
  await evaluate('document.querySelector("#enter-demo").click()');
  await until('!document.querySelector("#app-shell").hidden', "guest entry");

  await evaluate('document.querySelector("[data-route=warranties]").click(); document.querySelector("#new-warranty-form").requestSubmit()');
  assert.equal(await evaluate('document.querySelectorAll("#warranty-rows tr").length'), 4);
  await evaluate('document.querySelector("[data-route=inventory]").click(); document.querySelector("#destination").value="Demo warehouse"; document.querySelector("#new-transfer-form").requestSubmit()');
  assert.equal(await evaluate('document.querySelector("#asset-rows tr").textContent.includes("Demo warehouse")'), true);
  await evaluate('document.querySelector("[data-route=users]").click(); document.querySelector("#new-user-form").requestSubmit()');
  assert.equal(await evaluate('document.querySelector("#app-view").textContent.includes("Demo operator 04")'), true);
  await evaluate('document.querySelector("[data-route=permissions]").click(); document.querySelector(\'[data-permission-role="manager"][data-permission="warranties.create"]\').checked=false; document.querySelector("#permissions-form").requestSubmit(); document.querySelector("#role-preview").value="manager"; document.querySelector("#role-preview").dispatchEvent(new Event("change")); document.querySelector("[data-route=warranties]").click()');
  assert.equal(await evaluate('document.querySelector("#new-warranty-form") === null'), true);
  await evaluate('document.querySelector("#reset-demo").click()');
  assert.equal(await evaluate('document.querySelectorAll("#warranty-rows tr").length'), 3);
  assert.equal(await evaluate('Boolean(document.querySelector("#new-warranty-form"))'), true);

  await evaluate('document.querySelector("#warranty-search").value="<svg onload=alert(1)>"; document.querySelector("#warranty-search").dispatchEvent(new Event("input"))');
  assert.equal(await evaluate('document.querySelector("#warranty-rows").textContent.includes("No sample warranties")'), true);
  await evaluate('localStorage.setItem("orius-solar-showcase:synthetic:v1", "invalid-json")');
  await reloadToWelcome("corrupt storage recovery"); await evaluate('document.querySelector("#enter-demo").click()');
  assert.equal(await evaluate('document.querySelector("#toast-region").textContent.includes("invalid")'), true);
  await evaluate('document.querySelector("[data-route=inventory]").click()');
  assert.equal(await evaluate('document.querySelector("#app-view .kicker").textContent'), "Asset register / 4 demo assets");
  await evaluate('document.querySelector("#reset-demo").click(); const sample=JSON.parse(localStorage.getItem("orius-solar-showcase:synthetic:v1")); sample.activity[0].detail="<img src=x onerror=alert(1)>"; localStorage.setItem("orius-solar-showcase:synthetic:v1", JSON.stringify(sample))');
  await reloadToWelcome("stored markup escaping"); await evaluate('document.querySelector("#enter-demo").click(); document.querySelector("[data-route=traceability]").click()');
  assert.equal(await evaluate('document.querySelector("#app-view").textContent.includes("<img src=x") && !document.querySelector("#app-view img")'), true);
  await evaluate('document.querySelector("#reset-demo").click(); document.querySelector("[data-route=inventory]").click()');
  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  assert.equal(exceptions.length, 0, "Unexpected browser exceptions occurred.");
  assert.ok(requests.length >= 5);
  const classified = requests.map((request) => ({ request, policy: classifyResource(request, { origin: local.origin, baseURL: local.url, files: artifactFiles }) }));
  const unexpected = classified.filter(({ policy }) => !policy.allowed);
  if (unexpected.length) console.error("Network allowlist failure (queries, fragments, and credentials omitted):", JSON.stringify(unexpected.map(({ request, policy }) => ({ ...safeResourceDetails(request), ...policy }))));
  assert.equal(unexpected.length, 0, "Page requested a resource outside its exact same-origin static file allowlist.");
  console.log(JSON.stringify({ result: "PASS", flows: ["guest entry", "sample warranty", "sample transfer", "synthetic operator", "policy enforcement", "reset", "search special characters", "corrupt storage recovery", "stored markup escaping", "responsive width"], observedResources: requests.length, staticHttpRequests: classified.filter(({ policy }) => policy.kind === "network").length, embeddedImages: classified.filter(({ policy }) => policy.kind === "embedded").map(({ policy }) => ({ mime: policy.mime, bytes: policy.bytes })), externalNetworkRequests: 0, browserExceptions: 0 }));
} finally {
  for (const request of pending.values()) { clearTimeout(request.timeout); request.reject(new Error("CDP connection closed.")); }
  pending.clear(); socket?.close();
  if (browser && browser.exitCode === null && browser.signalCode === null) { browser.kill("SIGTERM"); await Promise.race([new Promise((accept) => browser.once("exit", accept)), delay(3000)]); if (browser.exitCode === null && browser.signalCode === null) browser.kill("SIGKILL"); }
  if (local) await local.close();
  // Only the fresh, owned CI browser profile may be removed; never a caller-supplied directory.
  if (resolve(profile).startsWith(temporaryRoot + sep) && profile.split(sep).at(-1).startsWith("orius-showcase-e2e-")) await rm(profile, { recursive: true, force: true });
}
