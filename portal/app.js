import { ROLES, PERMISSIONS, SAMPLE_CUSTOMERS, SAMPLE_SITES, SAMPLE_TEAMS, WARRANTY_TYPES, escapeHtml as esc, roleLabel, can, freshState, loadDemo, saveDemo, formatDate, issueWarranty, transferAsset, createOperator, updatePolicy } from "./core.js";

const icon = (name) => `<svg aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
const statusClass = (status) => ({ Issued: "status-green", Review: "status-amber", Ready: "status-cyan", "Checked out": "status-amber" }[status] || "status-cyan");
const options = (items) => items.map((value) => `<option value="${esc(value)}">${esc(value)}</option>`).join("");
const welcome = document.querySelector("#welcome-view");
const shell = document.querySelector("#app-shell");
const view = document.querySelector("#app-view");
let state = freshState();
let role = "admin";
let activeRoute = "overview";
let entered = false;
let storage;

function toast(message, error = false) {
  const node = document.createElement("div");
  node.className = `toast${error ? " is-error" : ""}`; node.textContent = message;
  document.querySelector("#toast-region").append(node);
  window.setTimeout(() => node.remove(), 4500);
}

function persist() {
  const saved = saveDemo(storage, state);
  document.querySelector("#storage-status").textContent = saved ? "Sample changes stay in this browser." : "Storage is unavailable. Changes last only until this page closes.";
  return saved;
}

function renderWelcome() {
  entered = false; shell.hidden = true; welcome.hidden = false;
  welcome.innerHTML = `<div class="auth-visual"><div class="auth-visual-copy"><p class="kicker">Solar operations / interactive showcase</p><h1>A sample workday, with a <em>clear paper trail.</em></h1><p>Explore warranties, asset custody, and role previews using a small, fictional workspace.</p><div class="auth-proof"><span>01</span><p>Local interactions. Synthetic records. No account required.</p></div></div></div><div class="auth-panel"><div class="auth-panel-inner"><div class="auth-brand"><img src="./assets/orius-mark.svg" alt="" /><div><strong>orius solar</strong><span class="role-chip">portfolio showcase</span></div></div><div class="auth-header"><p class="kicker">Guest demonstration</p><h2>Explore the workspace</h2><p>This is a frontend simulation, not a live business service. No registration, credentials, or real customer information is needed.</p></div><button class="button button-primary" type="button" id="enter-demo">Enter demo as a guest ${icon("arrow")}</button><div class="demo-access"><span class="note-mark">i</span><div><strong>Synthetic data only</strong><span>Use only the supplied sample options. Do not enter personal or business information. Sample changes remain in this browser and can be reset.</span></div></div><p class="auth-legal">Role previews are local UI simulations, not authentication or a security boundary. <a class="inline-link" href="./help.html">Read the demo scope</a>.</p></div></div>`;
  document.querySelector("#enter-demo").addEventListener("click", enterDemo);
}

function enterDemo() {
  const loaded = loadDemo(storage); state = loaded.state;
  entered = true; welcome.hidden = true; shell.hidden = false;
  document.querySelector("#storage-status").textContent = loaded.persistent ? "Sample changes stay in this browser." : "Storage is unavailable. Changes last only until this page closes.";
  if (loaded.recovered) toast("Stored sample data was invalid and has been reset.");
  navigate(window.location.hash.slice(1) || "overview");
}

function shellHeader(kicker, title, body, action = "") {
  return `<header class="${action ? "view-header" : "subpage-header"}"><div><p class="kicker">${esc(kicker)}</p><h1 tabindex="-1">${esc(title)}</h1><p>${esc(body)}</p></div>${action}</header>`;
}

function renderOverview() {
  const latest = state.warranties[0];
  return `${shellHeader("Field operations / fictional workspace", "Solar operations, with a clear paper trail.", "A frontend demonstration of sample warranties, asset custody, and connected activity.", can(state, role, "warranties.read") ? `<button class="button button-primary" data-route="warranties">Explore warranties ${icon("arrow")}</button>` : "")}<section class="hero-workbench" aria-label="Sample warranty workbench"><div class="hero-copy"><p class="kicker">Sample workbench</p><h2>One record. Every sample detail connected.</h2><p>Follow a fictional project, its sample coverage, and its demo equipment without contacting a business system.</p>${can(state, role, "traceability.read") ? `<button class="button button-secondary" data-route="traceability">Open sample history ${icon("arrow")}</button>` : ""}</div><div class="certificate-preview"><div class="preview-head"><div><p class="kicker">Fictional record</p><h3>Sample warranty</h3></div><span class="status ${statusClass(latest.status)}">${esc(latest.status)}</span></div><div class="cert-id">${esc(latest.id)} / ${esc(latest.type)}</div><div class="cert-party">${esc(latest.customer)}</div><div class="cert-address">${esc(latest.site)}</div><div class="cert-line"></div><div class="cert-details"><div class="cert-detail"><small>Project</small><span>${esc(latest.project)}</span></div><div class="cert-detail"><small>Sample date</small><span>${formatDate(latest.issued)}</span></div><div class="cert-detail"><small>Source</small><span>Synthetic fixture</span></div></div><div class="signature-line">${icon("check")} Illustrative record, not a legal certificate</div></div></section><div class="section-grid"><section class="section-block"><div class="block-head"><h3>Sample activity</h3></div><div class="trail">${activityRows(4)}</div></section><section class="section-block"><div class="block-head"><h3>Demo asset custody</h3></div><div class="asset-list">${state.assets.map((asset) => `<div class="asset-row"><span class="asset-icon">${icon("box")}</span><div><strong>${esc(asset.name)}</strong><span>${esc(asset.location)} · ${esc(asset.owner)}</span></div><span class="status ${statusClass(asset.status)}">${esc(asset.status)}</span></div>`).join("")}</div></section></div>`;
}

function warrantyRows(records) {
  return records.length ? records.map((item) => `<tr><td><span class="record-title">${esc(item.id)}</span><span class="record-subtitle">${esc(item.project)}</span></td><td><span class="record-title">${esc(item.customer)}</span><span class="record-subtitle">${esc(item.site)}</span></td><td>${esc(item.type)}</td><td>${formatDate(item.issued)}</td><td><span class="status ${statusClass(item.status)}">${esc(item.status)}</span></td></tr>`).join("") : `<tr><td colspan="5"><div class="empty-state">No sample warranties match this search.</div></td></tr>`;
}

function renderWarranties() {
  const create = can(state, role, "warranties.create");
  return `${shellHeader(`Document registry / ${state.warranties.length} sample records`, "Warranties", "Browse fictional records and create a local sample. No document is issued or sent.")}<div class="toolbar"><div class="search-field">${icon("search")}<input id="warranty-search" type="search" maxlength="80" placeholder="Search sample customer, project, or ID" aria-label="Search sample warranties" autocomplete="off" /></div></div><div class="data-table-wrap"><table class="data-table"><thead><tr><th>Sample record</th><th>Fictional customer / site</th><th>Sample type</th><th>Date</th><th>Status</th></tr></thead><tbody id="warranty-rows">${warrantyRows(state.warranties)}</tbody></table></div>${create ? `<div class="form-layout"><form class="form-panel" id="new-warranty-form"><h2>Create a sample warranty</h2><div class="form-grid"><div class="field"><label for="project">Sample project ID</label><input id="project" name="project" value="DEMO-004" minlength="8" maxlength="11" pattern="DEMO-[0-9]{3,6}" autocomplete="off" required aria-describedby="project-hint" /><small id="project-hint">DEMO- followed by three to six digits. No real project IDs.</small></div><div class="field"><label for="customer">Fictional customer</label><select id="customer" name="customer">${options(SAMPLE_CUSTOMERS)}</select></div><div class="field field-full"><label for="site">Synthetic location</label><select id="site" name="site">${options(SAMPLE_SITES)}</select></div><div class="field"><label for="type">Sample coverage</label><select id="type" name="type">${options(WARRANTY_TYPES)}</select></div><div class="field"><label for="issued">Sample date</label><input id="issued" name="issued" type="date" value="2026-01-04" min="2000-01-01" max="2099-12-31" required /></div></div><div class="form-actions"><button class="button button-primary" type="submit">Save sample warranty ${icon("plus")}</button><span class="form-message">Local illustration only. Not a real warranty.</span></div></form><aside class="info-rail"><h3>Keep the sample fictional</h3><p>Choose the supplied records. Reset sample data at any time to return to the starting workspace.</p></aside></div>` : `<div class="empty-state">Creating samples is disabled for this role preview.</div>`}`;
}

function assetRows(records) {
  return records.length ? records.map((asset) => `<tr><td><span class="record-title">${esc(asset.name)}</span><span class="record-subtitle">${esc(asset.id)}</span></td><td>${esc(asset.location)}</td><td>${esc(asset.owner)}</td><td><span class="status ${statusClass(asset.status)}">${esc(asset.status)}</span></td></tr>`).join("") : `<tr><td colspan="4"><div class="empty-state">No demo assets match this search.</div></td></tr>`;
}

function renderInventory() {
  return `${shellHeader(`Asset register / ${state.assets.length} demo assets`, "Inventory", "Explore fictional equipment and simulate custody changes within this browser.")}<div class="toolbar"><div class="search-field">${icon("search")}<input id="asset-search" type="search" maxlength="80" placeholder="Search demo equipment" aria-label="Search demo assets" autocomplete="off" /></div></div><div class="data-table-wrap"><table class="data-table"><thead><tr><th>Demo asset</th><th>Sample location</th><th>Demo team</th><th>Status</th></tr></thead><tbody id="asset-rows">${assetRows(state.assets)}</tbody></table></div>${can(state, role, "inventory.transfer") ? `<div class="form-layout"><form class="form-panel" id="new-transfer-form"><h2>Simulate an asset transfer</h2><div class="form-grid"><div class="field field-full"><label for="asset">Demo asset</label><select id="asset" name="assetId">${state.assets.map((asset) => `<option value="${esc(asset.id)}">${esc(asset.name)} · ${esc(asset.id)}</option>`).join("")}</select></div><div class="field"><label for="destination">Sample destination</label><select id="destination" name="destination">${options(["Demo warehouse", "Demo van 01", "Demo van 02"])}</select></div><div class="field"><label for="owner">Demo team</label><select id="owner" name="owner">${options(SAMPLE_TEAMS)}</select></div></div><div class="form-actions"><button class="button button-primary" type="submit">Save simulated transfer ${icon("arrow")}</button><span class="form-message">No real equipment or team is affected.</span></div></form><aside class="info-rail"><h3>Sample traceability</h3><p>A local event connects the demo asset, destination, and team. Nothing is sent to a business service.</p></aside></div>` : `<div class="empty-state">Transfers are disabled for this role preview.</div>`}`;
}

function activityRows(limit = 50) {
  return state.activity.slice(0, limit).map((item) => `<div class="trail-item"><div class="trail-marker"></div><div><strong>${esc(item.title)}</strong><p>${esc(item.detail)}</p></div><time>${esc(item.time)}</time></div>`).join("");
}

function renderTraceability() {
  return `${shellHeader(`Sample history / ${state.activity.length} local events`, "Traceability", "A resettable, local illustration of connected actions. This is not a protected audit log.")}<section class="section-block"><div class="trail">${activityRows()}</div></section>`;
}

function renderUsers() {
  return `${shellHeader(`Demo team / ${state.users.length} synthetic operators`, "Demo operators", "Create fictional operators to preview the interface. No account, invitation, or identity is created.")}<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Synthetic operator</th><th>Role preview</th><th>Sample status</th></tr></thead><tbody>${state.users.map((user) => `<tr><td><span class="record-title">${esc(user.name)}</span><span class="record-subtitle">${esc(user.id)}</span></td><td>${esc(roleLabel(user.role))}</td><td><span class="status status-green">${esc(user.status)}</span></td></tr>`).join("")}</tbody></table></div><div class="form-layout"><form class="form-panel" id="new-user-form"><h2>Add a synthetic operator</h2><p>The name and ID are generated as demo labels. No personal information is requested.</p><div class="field"><label for="operator-role">Simulated profile</label><select id="operator-role" name="role">${ROLES.map(({ id, label }) => `<option value="${esc(id)}">${esc(label)}</option>`).join("")}</select></div><div class="form-actions"><button class="button button-primary" type="submit">Add demo operator ${icon("plus")}</button></div></form></div>`;
}

function renderPermissions() {
  return `${shellHeader("Local simulation / role policy", "Permissions", "These settings change role previews in this browser. They do not protect a real system.")}<form class="permissions-panel" id="permissions-form"><div class="permissions-intro"><div><p class="kicker">Capability preview</p><h2>Simulated access matrix</h2><p>Select a role in the header to observe the local policy. Reset sample data restores all defaults.</p></div><button class="button button-primary" type="submit">Save simulated policy ${icon("check")}</button></div><div class="permission-table-wrap"><table class="permission-table"><thead><tr><th>Demo profile</th>${PERMISSIONS.map(({ label }) => `<th>${esc(label)}</th>`).join("")}</tr></thead><tbody>${ROLES.map((demoRole) => `<tr><th scope="row">${esc(demoRole.label)}</th>${PERMISSIONS.map((permission) => `<td><label class="permission-toggle"><input type="checkbox" data-permission-role="${esc(demoRole.id)}" data-permission="${esc(permission.id)}" ${can(state, demoRole.id, permission.id) ? "checked" : ""} aria-label="${esc(demoRole.label)}: ${esc(permission.label)}" /><span></span></label></td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="form-message">Simulated permissions are checked by each local action. Anyone can reset this demo; this is not authentication.</p></form>`;
}

const routes = { overview: { render: renderOverview, permission: "dashboard.view" }, warranties: { render: renderWarranties, permission: "warranties.read" }, inventory: { render: renderInventory, permission: "inventory.read" }, traceability: { render: renderTraceability, permission: "traceability.read" }, users: { render: renderUsers, permission: "users.manage" }, permissions: { render: renderPermissions, permission: "roles.manage" } };

function navigate(route = "overview") {
  const safe = Object.hasOwn(routes, route) ? route : "overview"; activeRoute = safe;
  view.innerHTML = can(state, role, routes[safe].permission) ? routes[safe].render() : `${shellHeader("Local role preview", "Action unavailable in this preview", "Choose another simulated role in the header, or reset sample data to restore the default policy.")}<div class="empty-state">No protected service or business data is involved.</div>`;
  document.querySelectorAll(".nav-item").forEach((button) => { button.classList.toggle("is-active", button.dataset.route === safe); button.disabled = !can(state, role, routes[button.dataset.route].permission); });
  document.querySelector("#breadcrumb-current").textContent = safe[0].toUpperCase() + safe.slice(1);
  document.querySelector("#user-role").textContent = `${roleLabel(role)} · local preview`;
  if (window.location.hash.slice(1) !== safe) window.location.hash = safe;
  bindViewEvents(); view.querySelector("h1")?.focus({ preventScroll: true });
}

function applyResult(result) {
  if (!result.ok) { toast(result.message, true); return; }
  state = result.state; persist(); toast(result.message); navigate(activeRoute);
}

function bindViewEvents() {
  view.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.route)));
  document.querySelector("#warranty-search")?.addEventListener("input", (event) => { const query = event.target.value.trim().toLowerCase(); document.querySelector("#warranty-rows").innerHTML = warrantyRows(state.warranties.filter((item) => Object.values(item).some((value) => String(value).toLowerCase().includes(query)))); });
  document.querySelector("#asset-search")?.addEventListener("input", (event) => { const query = event.target.value.trim().toLowerCase(); document.querySelector("#asset-rows").innerHTML = assetRows(state.assets.filter((item) => Object.values(item).some((value) => String(value).toLowerCase().includes(query)))); });
  document.querySelector("#new-warranty-form")?.addEventListener("submit", (event) => { event.preventDefault(); applyResult(issueWarranty(state, role, Object.fromEntries(new FormData(event.currentTarget)))); });
  document.querySelector("#new-transfer-form")?.addEventListener("submit", (event) => { event.preventDefault(); applyResult(transferAsset(state, role, Object.fromEntries(new FormData(event.currentTarget)))); });
  document.querySelector("#new-user-form")?.addEventListener("submit", (event) => { event.preventDefault(); applyResult(createOperator(state, role, new FormData(event.currentTarget).get("role"))); });
  document.querySelector("#permissions-form")?.addEventListener("submit", (event) => { event.preventDefault(); const policy = {}; for (const demoRole of ROLES) policy[demoRole.id] = [...event.currentTarget.querySelectorAll(`[data-permission-role="${demoRole.id}"]:checked`)].map((input) => input.dataset.permission); applyResult(updatePolicy(state, role, policy)); });
}

function boot() {
  try { storage = window.localStorage; } catch { storage = undefined; }
  const preview = document.querySelector("#role-preview");
  for (const demoRole of ROLES) { const option = document.createElement("option"); option.value = demoRole.id; option.textContent = demoRole.label; preview.append(option); }
  preview.addEventListener("change", () => { role = preview.value; navigate(activeRoute); });
  document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => { navigate(button.dataset.route); document.querySelector("#sidebar").classList.remove("is-open"); }));
  document.querySelector("#menu-button").addEventListener("click", () => { const open = document.querySelector("#sidebar").classList.toggle("is-open"); document.querySelector("#menu-button").setAttribute("aria-expanded", String(open)); });
  document.querySelector("#user-menu-button").addEventListener("click", () => { const open = document.querySelector("#user-menu").classList.toggle("is-open"); document.querySelector("#user-menu-button").setAttribute("aria-expanded", String(open)); });
  document.querySelector("#leave-demo").addEventListener("click", () => { document.querySelector("#user-menu").classList.remove("is-open"); document.querySelector("#user-menu-button").setAttribute("aria-expanded", "false"); renderWelcome(); document.querySelector("#enter-demo").focus(); });
  document.querySelector("#reset-demo").addEventListener("click", () => { state = freshState(); role = "admin"; preview.value = role; persist(); navigate(activeRoute); toast("Sample records and simulated permissions have been reset."); });
  window.addEventListener("hashchange", () => { const route = window.location.hash.slice(1) || "overview"; if (entered && route !== activeRoute) navigate(route); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") { document.querySelector("#user-menu").classList.remove("is-open"); document.querySelector("#user-menu-button").setAttribute("aria-expanded", "false"); document.querySelector("#sidebar").classList.remove("is-open"); document.querySelector("#menu-button").setAttribute("aria-expanded", "false"); } });
  renderWelcome();
}

if (window.top !== window.self) {
  const note = document.createElement("p"); note.className = "standalone-note"; note.textContent = "This interactive demo is available only in its own browser tab. ";
  const link = document.createElement("a"); link.href = window.location.href; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Open the demo directly"; note.append(link); document.body.replaceChildren(note);
} else {
  boot();
}
