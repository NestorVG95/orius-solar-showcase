# Security scope

This is a public-facing frontend simulation using synthetic local records. It is not authentication, a protected audit log, a document issuer, or a server-backed business service.

## Boundaries

- No real personal or business data, credentials, private documents, or production endpoints belong in source, tests, logs, issues, or screenshots.
- No external runtime services or network clients are included. Styles, scripts, illustrations, and help are served from the same static deployment.
- Sample forms use supplied fictional choices. Local storage uses a new namespaced key, validates its schema and size, and can be reset. Browser-origin sharing still applies; namespacing is not strong isolation.
- DOM rendering escapes variable content; local mutations validate options and simulated capabilities. These are defensive demo controls, not a claim of production authorization.
- Only a small explicit runtime-file allowlist can enter the Pages artifact. Repository metadata, automation, documentation, and test files are excluded.

## Hosting and supply chain

GitHub Pages supplies the hosting response headers; this repository cannot configure arbitrary headers there. The HTML applies a restricted content policy and a no-referrer meta policy. The interactive page declines to start inside a frame using JavaScript, which is a limited UI mitigation rather than a replacement for a framing response header.

There are no third-party Node package dependencies. GitHub Actions are pinned to reviewed full commits and monitored through Dependabot. Validation has no Pages deployment authority. Only the separate deployment job can request a Pages token, and it runs only for the public repository's main branch after the required checks.

Browser checks use Chrome supplied by a standard hosted runner. Its version is logged; runner/browser updates are an acknowledged environment dependency. Automated checks do not guarantee that every vulnerability or unsafe change will be detected.

## Reporting a concern

Use GitHub's private vulnerability reporting feature if it is enabled. Otherwise contact the repository owner privately before including sensitive details. Do not post a suspected credential, personal record, exploit payload, or private endpoint in a public issue. Public reports should contain only a sanitized description using synthetic examples.

Never validate a suspected secret against a real service as part of this demo. Stop publication and obtain owner guidance if sensitive material is discovered.
