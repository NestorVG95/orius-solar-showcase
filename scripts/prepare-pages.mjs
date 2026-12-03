import { mkdirSync, copyFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkRepository, checkRuntime, artifactFiles, root } from "./contracts.mjs";

if (process.env.GITHUB_ACTIONS !== "true") throw new Error("Preparing deployment artifacts is allowed only in GitHub Actions. No local build was performed.");
checkRepository(); checkRuntime();
const output = resolve(root, "_site");
if (existsSync(output)) throw new Error("Deployment output already exists; refusing to reuse a potentially stale artifact.");
mkdirSync(output);
for (const file of artifactFiles) {
  mkdirSync(resolve(output, file, ".."), { recursive: true });
  copyFileSync(resolve(root, "portal", file), resolve(output, file));
}
writeFileSync(resolve(output, ".nojekyll"), "");
console.log(`Prepared ${artifactFiles.length} explicitly allowlisted static files and .nojekyll. No dependencies, server files, or documentation were copied.`);
