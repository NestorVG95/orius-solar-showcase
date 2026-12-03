import test from "node:test";
import assert from "node:assert/strict";
import { checkRepository, checkRuntime, checkWorkflow, read } from "../scripts/contracts.mjs";

test("runtime is an explicit static allowlist without network clients or credentials", () => assert.equal(checkRuntime(), 7));
test("source has zero dependencies, backend files, tracked secrets or private path patterns", () => assert.ok(checkRepository() >= 20));
test("CI uses pinned actions and deploy-only write permissions with main/public gating", () => assert.equal(checkWorkflow(), 8));
test("guest access is honest and all content navigation uses local documentation", () => {
  const app = read("portal/app.js"), html = read("portal/index.html");
  assert.match(app, /Enter demo as a guest/); assert.match(app, /not authentication or a security boundary/);
  assert.match(html, /href="\.\/help\.html"/); assert.doesNotMatch(html, /\.\.\/README/);
  assert.doesNotMatch(app, /secure cookie|server-side authorization|organization account|isValidDemoCredentials/);
});
test("router rejects inherited object properties and mutations go through permission-aware core", () => {
  const app = read("portal/app.js"); assert.match(app, /Object\.hasOwn\(routes, route\)/);
  for (const method of ["issueWarranty", "transferAsset", "createOperator", "updatePolicy"]) assert.match(app, new RegExp(`applyResult\\(${method}\\(state, role,`));
});
test("frame guard is a best-effort UI guard, not an unsupported meta framing claim", () => {
  assert.match(read("portal/app.js"), /window\.top !== window\.self/);
  assert.match(read("portal/help.html"), /not an HTTP framing policy/);
  assert.doesNotMatch(read("portal/index.html"), /frame-ancestors/);
});
test("storage namespace is new and no legacy storage keys or migration are present", () => {
  const core = read("portal/core.js"), app = read("portal/app.js");
  assert.match(core, /orius-solar-showcase:synthetic:v1/);
  assert.doesNotMatch(core + app, /orius-solar-portfolio-demo|orius-solar-session|SESSION_KEY|STATE_KEY/);
  assert.match(core, /schemaVersion/); assert.match(core, /raw\.length > 100_000/);
  assert.match(read("SECURITY.md"), /not strong isolation/);
});
