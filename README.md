# Orius Solar Showcase

A static frontend demonstration of a fictional solar operations workspace. It illustrates interface design and local workflows; it is not a business service or a complete server-backed product.

## Explore

- Enter as a guest: no account or credentials are required.
- Browse and search sample warranties and demo equipment.
- Create sample warranties, simulate transfers, and add generated demo operators.
- Preview roles and edit a simulated capability matrix. Local actions use that matrix, but it is **not authentication or an access-control boundary**.
- Reset sample records and permissions at any time.

All supplied records use explicit Demo/Synthetic labels and non-physical sites. Forms offer synthetic options rather than asking for personal details. Do not enter real personal or business information.

## Local review without a build

Node.js 22 or later is sufficient; there are no third-party Node dependencies and no dependency installation or lockfile is needed.

```sh
node scripts/check.mjs
node --test tests/*.test.mjs
node scripts/serve.mjs
```

The review server binds only to loopback port 3101 and exposes an explicit static-file allowlist under `/orius-solar-showcase/`. It does not expose the repository, configuration, or a server adapter. Stop it with Ctrl+C.

## Data and runtime boundary

The application uses no external fonts, analytics, messaging, payment, or business services. Sample state is stored under the new `orius-solar-showcase:synthetic:v1` key. It does not read or migrate other applications' storage. Invalid, oversized, or unavailable storage falls back to fresh samples or temporary memory.

Paths on the same GitHub Pages owner domain share a browser origin. A path or a namespaced storage key is **not strong isolation** from other applications on that origin. Store no sensitive information here. The hosting provider still processes ordinary requests and may log visitor metadata.

## CI and publication

Build/artifact preparation and browser E2E are restricted to GitHub Actions. The workflow uses the standard Ubuntu 24.04 runner, a pinned supported Node LTS, full-SHA action references, and Chrome already provided by the runner. No dependencies or browsers are installed by this project. The runner image/browser can change; CI logs their versions, so the browser environment is not bit-for-bit frozen.

PRs run static/security contracts, pure Node tests, and browser flows. CodeQL runs when the repository is public. Deployment runs only from `main`, after validation and CodeQL, and publishes only the runtime allowlist. Deploy permissions are separate from validation. The Pages artifact expires after one day; no videos, traces, dependency caches, or browser profiles are uploaded.

There is no local build command. `scripts/prepare-pages.mjs` refuses to prepare an artifact outside GitHub Actions. Public publication and retiring any previous showcase require a separate reviewed decision; this documentation does not assert they have happened.

## Security limitations

See [SECURITY.md](./SECURITY.md) and the self-contained [demo scope](./portal/help.html). GitHub Pages does not support arbitrary application response headers. The HTML content policy is restrictive, but unsupported meta framing directives are deliberately absent. A JavaScript standalone-tab guard reduces accidental interaction inside a frame; it is not an HTTP framing policy and is not a security guarantee.

This repository contains no server implementation, database schema, private documents, or production configuration. No license grant for third-party material is implied.
