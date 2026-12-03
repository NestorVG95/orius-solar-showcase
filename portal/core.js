export const STORAGE_KEY = "orius-solar-showcase:synthetic:v1";
export const MAX_RECORDS = 50;

export const ROLES = Object.freeze([
  { id: "admin", label: "Administrator" },
  { id: "operations_admin", label: "Operations admin" },
  { id: "manager", label: "Manager" },
  { id: "warehouse", label: "Warehouse" },
  { id: "viewer", label: "Viewer" },
]);

export const PERMISSIONS = Object.freeze([
  { id: "dashboard.view", label: "View dashboard" },
  { id: "warranties.read", label: "View warranties" },
  { id: "warranties.create", label: "Create sample warranties" },
  { id: "inventory.read", label: "View inventory" },
  { id: "inventory.transfer", label: "Simulate asset transfers" },
  { id: "traceability.read", label: "View sample history" },
  { id: "users.manage", label: "Manage demo operators" },
  { id: "roles.manage", label: "Edit simulated permissions" },
]);

const DEFAULT_POLICY = Object.freeze({
  admin: PERMISSIONS.map(({ id }) => id),
  operations_admin: PERMISSIONS.filter(({ id }) => id !== "roles.manage").map(({ id }) => id),
  manager: ["dashboard.view", "warranties.read", "warranties.create", "inventory.read", "inventory.transfer", "traceability.read"],
  warehouse: ["dashboard.view", "warranties.read", "inventory.read", "inventory.transfer", "traceability.read"],
  viewer: ["dashboard.view", "warranties.read", "inventory.read", "traceability.read"],
});

export const SAMPLE_CUSTOMERS = Object.freeze(["Demo customer 01", "Demo customer 02", "Demo customer 03"]);
export const SAMPLE_SITES = Object.freeze(["Synthetic site 01 (not a physical address)", "Synthetic site 02 (not a physical address)", "Synthetic site 03 (not a physical address)"]);
export const SAMPLE_TEAMS = Object.freeze(["Demo team 01", "Demo team 02", "Demo warehouse"]);
export const WARRANTY_TYPES = Object.freeze(["Sample workmanship", "Sample roof coverage", "Sample energy coverage"]);

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
export const roleLabel = (id) => ROLES.find((role) => role.id === id)?.label || "Unknown demo role";
export const validRole = (id) => ROLES.some((role) => role.id === id);
export const isSampleId = (value, prefix) => typeof value === "string" && new RegExp(`^DEMO-${prefix}-[0-9]{3,6}$`).test(value);
export const validDate = (value) => typeof value === "string" && /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
export const formatDate = (value) => validDate(value) ? new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`)) : "Invalid sample date";

export function freshState() {
  return {
    schemaVersion: 1,
    warranties: SAMPLE_CUSTOMERS.map((customer, index) => ({ id: `DEMO-WAR-00${3 - index}`, project: `DEMO-00${3 - index}`, customer, site: SAMPLE_SITES[index], type: WARRANTY_TYPES[index], issued: `2026-01-0${3 - index}`, status: index === 2 ? "Review" : "Issued" })),
    assets: [
      { id: "DEMO-TL-001", name: "Demo torque wrench", location: "Demo van 01", owner: SAMPLE_TEAMS[0], status: "Checked out" },
      { id: "DEMO-TL-002", name: "Demo safety harness", location: "Demo warehouse", owner: SAMPLE_TEAMS[2], status: "Ready" },
      { id: "DEMO-TL-003", name: "Demo electrical tester", location: "Demo van 02", owner: SAMPLE_TEAMS[1], status: "Checked out" },
      { id: "DEMO-TL-004", name: "Demo cleaning kit", location: "Demo warehouse", owner: SAMPLE_TEAMS[2], status: "Ready" },
    ],
    users: [
      { id: "DEMO-USER-001", name: "Demo operator 01", role: "admin", status: "Active" },
      { id: "DEMO-USER-002", name: "Demo operator 02", role: "manager", status: "Active" },
      { id: "DEMO-USER-003", name: "Demo operator 03", role: "warehouse", status: "Active" },
    ],
    activity: [{ title: "Sample workspace prepared", detail: "Only synthetic records are included.", time: "Sample event" }],
    permissions: structuredClone(DEFAULT_POLICY),
  };
}

export function validatePolicy(policy) {
  if (!policy || typeof policy !== "object" || Array.isArray(policy)) return false;
  if (Object.keys(policy).length !== ROLES.length || Object.keys(policy).some((id) => !validRole(id))) return false;
  return ROLES.every(({ id }) => Array.isArray(policy[id]) && policy[id].length <= PERMISSIONS.length && new Set(policy[id]).size === policy[id].length && policy[id].every((key) => PERMISSIONS.some((permission) => permission.id === key)));
}

export function can(state, role, permission) {
  return validRole(role) && PERMISSIONS.some(({ id }) => id === permission) && Array.isArray(state?.permissions?.[role]) && state.permissions[role].includes(permission);
}

function validState(value) {
  if (!value || value.schemaVersion !== 1 || !validatePolicy(value.permissions)) return false;
  const lists = [value.warranties, value.assets, value.users, value.activity];
  if (lists.some((items) => !Array.isArray(items) || items.length > MAX_RECORDS)) return false;
  if (!value.assets.length || !value.warranties.length) return false;
  if (!value.warranties.every((item) => item && isSampleId(item.id, "WAR") && /^DEMO-[0-9]{3,6}$/.test(item.project) && SAMPLE_CUSTOMERS.includes(item.customer) && SAMPLE_SITES.includes(item.site) && WARRANTY_TYPES.includes(item.type) && validDate(item.issued) && ["Issued", "Review"].includes(item.status))) return false;
  const assetIds = freshState().assets.map(({ id }) => id);
  if (!value.assets.every((item) => item && assetIds.includes(item.id) && /^Demo [a-z ]{2,40}$/i.test(item.name) && ["Demo warehouse", "Demo van 01", "Demo van 02"].includes(item.location) && SAMPLE_TEAMS.includes(item.owner) && ["Ready", "Checked out"].includes(item.status))) return false;
  if (!value.users.every((item) => item && isSampleId(item.id, "USER") && /^Demo operator [0-9]{2,6}$/.test(item.name) && validRole(item.role) && item.status === "Active")) return false;
  if (!value.activity.every((item) => item && ["Sample workspace prepared", "Sample warranty created", "Simulated asset transfer", "Demo operator created", "Simulated policy updated"].includes(item.title) && typeof item.detail === "string" && item.detail.length <= 180 && typeof item.time === "string" && item.time.length <= 30)) return false;
  return true;
}

export function restoreState(raw) {
  if (raw == null) return { state: freshState(), recovered: false };
  try {
    if (typeof raw !== "string" || raw.length > 100_000) throw new Error("Invalid stored sample.");
    const candidate = JSON.parse(raw);
    if (!validState(candidate)) throw new Error("Invalid stored sample.");
    // Explicit fields only: stored objects cannot add configuration or unknown capabilities.
    return { state: { schemaVersion: 1, warranties: candidate.warranties.map(({ id, project, customer, site, type, issued, status }) => ({ id, project, customer, site, type, issued, status })), assets: candidate.assets.map(({ id, name, location, owner, status }) => ({ id, name, location, owner, status })), users: candidate.users.map(({ id, name, role, status }) => ({ id, name, role, status })), activity: candidate.activity.map(({ title, detail, time }) => ({ title, detail, time })), permissions: structuredClone(candidate.permissions) }, recovered: false };
  } catch {
    return { state: freshState(), recovered: true };
  }
}

export function loadDemo(storage) {
  try {
    const result = restoreState(storage.getItem(STORAGE_KEY));
    return { ...result, persistent: true };
  } catch {
    return { state: freshState(), recovered: false, persistent: false };
  }
}

export function saveDemo(storage, state) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

export function validateWarranty(input) {
  if (!input || typeof input !== "object") return { ok: false, message: "Choose the sample fields and try again." };
  const project = typeof input.project === "string" ? input.project.trim().toUpperCase() : "";
  if (!/^DEMO-[0-9]{3,6}$/.test(project)) return { ok: false, message: "Use a sample project such as DEMO-004 (three to six digits)." };
  if (!SAMPLE_CUSTOMERS.includes(input.customer) || !SAMPLE_SITES.includes(input.site) || !WARRANTY_TYPES.includes(input.type)) return { ok: false, message: "Select the supplied synthetic customer, site, and coverage options." };
  if (!validDate(input.issued)) return { ok: false, message: "Choose a valid sample date between 2000 and 2099." };
  return { ok: true, value: { project, customer: input.customer, site: input.site, type: input.type, issued: input.issued } };
}

const denied = () => ({ ok: false, message: "This simulated role does not allow that action. Choose another role preview or reset the demo." });
function nextNumber(records) { return Math.max(0, ...records.map(({ id }) => Number(id.split("-").at(-1)))) + 1; }
function recordActivity(state, title, detail) { state.activity.unshift({ title, detail, time: "Just now · demo" }); state.activity = state.activity.slice(0, MAX_RECORDS); }

export function issueWarranty(state, role, input) {
  if (!can(state, role, "warranties.create")) return denied();
  if (state.warranties.length >= MAX_RECORDS) return { ok: false, message: "The sample limit is reached. Reset sample data to continue." };
  const checked = validateWarranty(input);
  if (!checked.ok) return checked;
  const next = structuredClone(state);
  const item = { id: `DEMO-WAR-${String(nextNumber(next.warranties)).padStart(3, "0")}`, ...checked.value, status: "Issued" };
  next.warranties.unshift(item); recordActivity(next, "Sample warranty created", `${item.id} · ${item.customer}`);
  return { ok: true, state: next, message: "Sample warranty saved only in this browser." };
}

export function transferAsset(state, role, input) {
  if (!can(state, role, "inventory.transfer")) return denied();
  if (!input || !state.assets.some(({ id }) => id === input.assetId) || !["Demo warehouse", "Demo van 01", "Demo van 02"].includes(input.destination) || !SAMPLE_TEAMS.includes(input.owner)) return { ok: false, message: "Select a sample asset, destination, and team." };
  const next = structuredClone(state); const asset = next.assets.find(({ id }) => id === input.assetId);
  asset.location = input.destination; asset.owner = input.owner; asset.status = input.destination === "Demo warehouse" ? "Ready" : "Checked out";
  recordActivity(next, "Simulated asset transfer", `${asset.id} · ${asset.location}`);
  return { ok: true, state: next, message: "Simulated transfer saved only in this browser." };
}

export function createOperator(state, role, targetRole) {
  if (!can(state, role, "users.manage")) return denied();
  if (!validRole(targetRole)) return { ok: false, message: "Select a valid simulated profile." };
  if (state.users.length >= MAX_RECORDS) return { ok: false, message: "The sample limit is reached. Reset sample data to continue." };
  const next = structuredClone(state); const number = nextNumber(next.users);
  const user = { id: `DEMO-USER-${String(number).padStart(3, "0")}`, name: `Demo operator ${String(number).padStart(2, "0")}`, role: targetRole, status: "Active" };
  next.users.unshift(user); recordActivity(next, "Demo operator created", `${user.name} · ${roleLabel(targetRole)}`);
  return { ok: true, state: next, message: "Synthetic operator created. No account or invitation exists." };
}

export function updatePolicy(state, role, policy) {
  if (!can(state, role, "roles.manage")) return denied();
  if (!validatePolicy(policy)) return { ok: false, message: "Select valid simulated permissions for every profile." };
  const next = structuredClone(state); next.permissions = structuredClone(policy);
  recordActivity(next, "Simulated policy updated", "Local role previews now use this sample policy.");
  return { ok: true, state: next, message: "Simulated permissions updated in this browser." };
}
