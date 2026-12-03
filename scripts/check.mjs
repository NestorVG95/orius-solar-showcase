import { execFileSync } from "node:child_process";
import { extname } from "node:path";
import { checkRepository, checkRuntime, checkWorkflow, walk, root } from "./contracts.mjs";

const files = checkRepository();
const runtime = checkRuntime();
const actions = checkWorkflow();
for (const file of walk(root)) if ([".js", ".mjs"].includes(extname(file))) execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
console.log(`Static/security contracts passed: ${files} source files, ${runtime} allowlisted runtime files, ${actions} pinned action references. Zero third-party Node dependencies.`);
