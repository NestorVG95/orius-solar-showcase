// A resource event is not necessarily network traffic. Validate embedded images
// separately; every actual connection remains subject to the exact HTTP allowlist.
const MAX_EMBEDDED_SVG_BYTES = 16_384;
const SHAPE_TAGS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);

export function classifyResource(request, { origin, baseURL, files }) {
  let url;
  try { url = new URL(request.url); } catch { return { allowed: false, kind: "rejected", reason: "Invalid resource URL." }; }
  if (["http:", "https:"].includes(url.protocol)) {
    const paths = new Set([new URL(baseURL).pathname, ...files.map((file) => new URL(file, baseURL).pathname)]);
    return { allowed: url.origin === origin && paths.has(url.pathname) && !url.search, kind: "network", reason: "HTTP resources require the exact same-origin file allowlist and no query." };
  }
  if (url.protocol !== "data:" || request.type !== "Image") return { allowed: false, kind: "rejected", reason: "Non-HTTP connections, data navigation, and data scripts are prohibited." };
  if (request.url.length > MAX_EMBEDDED_SVG_BYTES * 4 + 100) return { allowed: false, kind: "embedded", reason: "Embedded image encoding exceeds the bounded size." };
  const match = request.url.match(/^data:([^,]*),(.*)$/s);
  if (!match || !/^image\/svg\+xml(?:;(?:charset=(?:utf-8|us-ascii)|utf8|base64))*$/i.test(match[1])) return { allowed: false, kind: "embedded", reason: "Only small, shape-only embedded SVG image resources are recognized." };
  let svg;
  try {
    if (/;base64$/i.test(match[1])) {
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(match[2])) throw new Error("Invalid encoding.");
      svg = Buffer.from(match[2], "base64").toString("utf8");
    } else svg = decodeURIComponent(match[2]);
  } catch { return { allowed: false, kind: "embedded", reason: "Invalid embedded image encoding." }; }
  const bytes = Buffer.byteLength(svg, "utf8");
  const tags = [...svg.matchAll(/<\/?([A-Za-z][\w:.-]*)\b/g)].map((tag) => tag[1].toLowerCase());
  const safe = bytes > 0 && bytes <= MAX_EMBEDDED_SVG_BYTES && /^\s*<svg\b/i.test(svg) && /<\/svg>\s*$/i.test(svg) && tags.every((tag) => SHAPE_TAGS.has(tag)) && !/[&\\]|<!|<\?|\b(?:href|src|style|on[a-z]+)\s*=|url\s*\(|@import/i.test(svg);
  return { allowed: safe, kind: "embedded", mime: "image/svg+xml", bytes, reason: safe ? "Validated embedded shape image; no network connection." : "Embedded SVG contains unsupported markup, references, or size." };
}
