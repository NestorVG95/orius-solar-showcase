import test from "node:test";
import assert from "node:assert/strict";
import { freshState, STORAGE_KEY, ROLES, SAMPLE_CUSTOMERS, SAMPLE_SITES, WARRANTY_TYPES, escapeHtml, validDate, formatDate, loadDemo, saveDemo, restoreState, can, validateWarranty, validatePolicy, issueWarranty, transferAsset, createOperator, updatePolicy } from "../portal/core.js";

const sample = () => ({ project: "DEMO-004", customer: SAMPLE_CUSTOMERS[0], site: SAMPLE_SITES[0], type: WARRANTY_TYPES[0], issued: "2026-01-04" });

test("fixtures are explicitly synthetic and fresh copies do not share state", () => {
  const a = freshState(), b = freshState(); a.permissions.viewer.push("users.manage");
  assert.equal(can(b, "viewer", "users.manage"), false);
  for (const item of b.warranties) { assert.match(item.customer, /^Demo customer [0-9]+$/); assert.match(item.site, /^Synthetic site [0-9]+ \(not a physical address\)$/); }
  for (const user of b.users) { assert.match(user.name, /^Demo operator [0-9]+$/); assert.equal("email" in user, false); }
  assert.doesNotMatch(JSON.stringify(b), /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
});
test("markup-special characters are escaped in both text and attributes", () => assert.equal(escapeHtml('<img x="a&b" y=\'z\'>'), "&lt;img x=&quot;a&amp;b&quot; y=&#39;z&#39;&gt;"));
test("dates reject empty, oversized, normalized-invalid, and out-of-scope dates", () => {
  for (const value of ["", "2026-02-30", "1999-01-01", "2100-01-01", "<script>", null, "2026-01-01".repeat(40)]) assert.equal(validDate(value), false);
  assert.equal(validDate("2024-02-29"), true); assert.equal(formatDate("bad"), "Invalid sample date");
});
test("warranty validation accepts only synthetic options and bounded sample IDs", () => {
  assert.equal(validateWarranty(sample()).ok, true);
  for (const project of ["", "OR-019", "DEMO-12", "DEMO-1234567", "DEMO-<img>", "x".repeat(500)]) assert.equal(validateWarranty({ ...sample(), project }).ok, false);
  for (const key of ["customer", "site", "type"]) assert.equal(validateWarranty({ ...sample(), [key]: "<img src=x>" }).ok, false);
  assert.equal(validateWarranty(null).ok, false);
});
test("local warranty creation is immutable and permission-gated", () => {
  const state = freshState(), result = issueWarranty(state, "admin", sample());
  assert.equal(result.ok, true); assert.equal(result.state.warranties.length, 4); assert.equal(state.warranties.length, 3);
  assert.equal(issueWarranty(state, "viewer", sample()).ok, false);
});
test("local transfers validate allowed samples and update history", () => {
  const state = freshState(), input = { assetId: "DEMO-TL-001", destination: "Demo warehouse", owner: "Demo team 02" };
  const result = transferAsset(state, "warehouse", input);
  assert.equal(result.ok, true); assert.equal(result.state.assets[0].status, "Ready"); assert.equal(state.assets[0].status, "Checked out");
  assert.equal(transferAsset(state, "viewer", input).ok, false);
  assert.equal(transferAsset(state, "admin", { ...input, destination: "A real address" }).ok, false);
});
test("operators are generated demo labels without personal inputs or accounts", () => {
  const state = freshState(); const result = createOperator(state, "admin", "viewer");
  assert.equal(result.ok, true); assert.equal(result.state.users[0].name, "Demo operator 04");
  assert.equal(createOperator(state, "viewer", "admin").ok, false); assert.equal(createOperator(state, "admin", "__proto__").ok, false);
});
test("editing the simulated matrix actually revokes the corresponding local action", () => {
  const state = freshState(), policy = structuredClone(state.permissions); policy.manager = policy.manager.filter((id) => id !== "warranties.create");
  const result = updatePolicy(state, "admin", policy); assert.equal(result.ok, true);
  assert.equal(issueWarranty(result.state, "manager", sample()).ok, false); assert.equal(issueWarranty(state, "manager", sample()).ok, true);
  assert.equal(updatePolicy(state, "viewer", policy).ok, false);
});
test("policies reject extra roles, unknown capabilities, duplicate values and prototype tricks", () => {
  const policy = freshState().permissions; assert.equal(validatePolicy(policy), true);
  assert.equal(validatePolicy({ ...policy, intruder: [] }), false);
  assert.equal(validatePolicy({ ...policy, viewer: ["users.delete"] }), false);
  assert.equal(validatePolicy({ ...policy, viewer: ["dashboard.view", "dashboard.view"] }), false);
  assert.equal(can(freshState(), "constructor", "dashboard.view"), false);
  assert.equal(can(freshState(), "admin", "__proto__"), false);
  assert.equal(ROLES.length, 5);
});
test("corrupt or unexpected persisted state recovers instead of breaking the UI", () => {
  for (const raw of ["not json", "null", "[]", "{}", "x".repeat(100001), JSON.stringify({ ...freshState(), warranties: [] }), JSON.stringify({ ...freshState(), assets: [{ name: "<img>" }] })]) assert.equal(restoreState(raw).recovered, true);
  assert.equal(restoreState(null).recovered, false);
  assert.equal(restoreState(JSON.stringify(freshState())).recovered, false);
  const extra = { ...freshState(), secretConfig: { endpoint: "hidden" } }; assert.equal("secretConfig" in restoreState(JSON.stringify(extra)).state, false);
});
test("unavailable/full storage falls back to memory without throwing", () => {
  const unavailable = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("quota"); } };
  assert.equal(loadDemo(unavailable).persistent, false); assert.equal(loadDemo(undefined).persistent, false);
  assert.equal(saveDemo(unavailable, freshState()), false);
  let saved; assert.equal(saveDemo({ setItem(key, value) { saved = [key, value]; } }, freshState()), true); assert.equal(saved[0], STORAGE_KEY);
});
