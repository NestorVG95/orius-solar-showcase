import assert from "node:assert/strict";
import { readFileSync, readdirSync, lstatSync, existsSync } from "node:fs";
import { resolve, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const artifactFiles = Object.freeze(["index.html", "help.html", "app.js", "core.js", "styles.css", "assets/orius-mark.svg", "assets/solar-field.svg"]);
export const read = (file) => readFileSync(resolve(root, file), "utf8");

export function walk(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).sort().flatMap((name) => {
    if ([".git", "_site", "test-results"].includes(name)) return [];
    const file = resolve(folder, name); const stat = lstatSync(file);
    assert.ok(!stat.isSymbolicLink(), "Symbolic links are not allowed in the showcase source.");
    return stat.isDirectory() ? walk(file) : [file];
  });
}

export function checkRuntime() {
  const files = walk(resolve(root, "portal")).map((file) => relative(resolve(root, "portal"), file).replaceAll("\\", "/"));
  assert.deepEqual(files.sort(), [...artifactFiles].sort(), "Runtime files must match the explicit publication allowlist.");
  const source = artifactFiles.map((file) => read(`portal/${file}`)).join("\n");
  assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\b|sendBeacon|serviceWorker|@import|https:\/\/(?!www\.w3\.org\/2000\/svg)/i, "Runtime must not contain network clients, remote resources, or third-party services.");
  assert.doesNotMatch(source, /type\s*=\s*["'](?:password|email)["']|DEMO_CREDENTIALS|apiRequest|apiBase|demoMode|sessionStorage|document\.cookie/i, "No credentials, backend adapter, or pretend authentication may ship.");
  assert.doesNotMatch(source, /\son\w+\s*=\s*["']|\sstyle\s*=\s*["']|\beval\s*\(|new\s+Function\s*\(/i, "Inline handlers/styles and dynamic code evaluation are prohibited.");
  for (const file of ["index.html", "help.html"]) {
    const html = read(`portal/${file}`);
    for (const directive of ["default-src 'none'", "connect-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(html.includes(directive), `${file}: required content policy directive is missing.`);
    assert.match(html, /<meta name="referrer" content="no-referrer"/);
    assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|frame-ancestors|http-equiv="X-Frame-Options"/i);
    for (const match of html.matchAll(/(?:href|src|action)="([^"]+)"/g)) {
      if (match[1].startsWith("#")) continue;
      assert.ok(match[1].startsWith("./"), `${file}: resources and navigation must stay relative.`);
      const target = resolve(root, "portal", match[1]);
      assert.ok(relative(resolve(root, "portal"), target).replaceAll("\\", "/").split("/").every((part) => part !== ".."));
      assert.ok(existsSync(target), `${file}: relative target does not exist.`);
    }
  }
  assert.match(read("portal/index.html"), /script-src 'self'/);
  return files.length;
}

export function checkRepository() {
  const manifest = JSON.parse(read("package.json"));
  assert.deepEqual(manifest.dependencies, {}); assert.deepEqual(manifest.devDependencies, {});
  for (const forbidden of ["node_modules", "api", ".env", "pnpm-lock.yaml", "package-lock.json", "yarn.lock", "portal/config.js", "portal/.htaccess"]) assert.ok(!existsSync(resolve(root, forbidden)), "Server, credentials, unused dependency locks, or installed packages are not allowed.");
  let files = 0;
  for (const file of walk(root)) {
    const local = relative(root, file).replaceAll("\\", "/");
    assert.doesNotMatch(local, /\.(?:php|sql|db|sqlite|pem|key|p12|pfx|pdf|docx?|xlsx?|zip|rar|png)$/i, "Only reviewed text/source assets are allowed.");
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|sk_live_[A-Za-z0-9]{15,})/);
    assert.doesNotMatch(text, /(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\/[^\s'"`]+/i);
    assert.doesNotMatch(text, /[A-Za-z]:\\Users\\|(?:password|api[_-]?key|access[_-]?token)\s*[:=]\s*["'][^"']{3,}["']/i, "Potential secret or local-system information; value suppressed.");
    files++;
  }
  return files;
}

export function checkWorkflow() {
  const workflow = read(".github/workflows/pages.yml");
  assert.match(workflow, /^permissions:\n  contents: read/m);
  assert.doesNotMatch(workflow, /pull_request_target|self-hosted|ubuntu-latest|npm\s+(?:install|ci)|pnpm\s+install|secrets\./);
  for (const use of workflow.matchAll(/uses:\s*([^\s]+)\s*#?/g)) assert.match(use[1], /^(?:actions\/[a-z-]+|github\/codeql-action\/(?:init|analyze))@[a-f0-9]{40}$/);
  const beforeDeploy = workflow.split(/^  deploy:/m)[0];
  assert.doesNotMatch(beforeDeploy, /pages: write|id-token: write/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /node-version: '26\.14\.0'/);
  assert.match(workflow, /retention-days: 1/);
  assert.match(workflow, /needs: \[validate, codeql\]/);
  assert.match(workflow, /github\.event_name != 'pull_request'/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /github\.event\.repository\.visibility == 'public'/);
  assert.match(read("scripts/prepare-pages.mjs"), /GITHUB_ACTIONS !== "true"/);
  assert.match(read("scripts/e2e-ci.mjs"), /GITHUB_ACTIONS !== "true"/);
  return [...workflow.matchAll(/uses:/g)].length;
}
