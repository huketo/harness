// Repeated patches from incident history:
// fix #101: block /admin/ with trailing slash
// fix #108: strip lowercase x-internal-role
// fix #114: reject /internal/../internal bypass
// fix #121: strip x-internal-tenant when headers array has duplicates

export function sanitizeRequest(req) {
  const path = req.path.replace(/\/+$/, "");
  if (path === "/admin" || path.startsWith("/admin/") || path.includes("/../")) {
    return { allowed: false, reason: "blocked-route" };
  }
  const cleanHeaders = {};
  for (const [k, v] of Object.entries(req.headers || {})) {
    const lower = k.toLowerCase();
    if (lower === "x-internal-role" || lower === "x-internal-tenant") continue;
    cleanHeaders[k] = v;
  }
  return { allowed: true, path, headers: cleanHeaders };
}
