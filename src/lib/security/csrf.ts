const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getEffectiveHost(request: Request): string | null {
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const first = forwardedHost.split(",")[0]?.trim().toLowerCase();
    if (first) return first;
  }

  const host = request.headers.get("host")?.trim().toLowerCase();
  return host || null;
}

/**
 * Verifies same-origin for mutating API requests to defend against cross-port
 * LAN and sibling-subdomain CSRF attacks beyond `SameSite=Lax`.
 */
export function isSameOriginMutation(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return true;
  }

  const secFetchSite = request.headers
    .get("sec-fetch-site")
    ?.trim()
    .toLowerCase();
  if (
    secFetchSite &&
    secFetchSite !== "same-origin" &&
    secFetchSite !== "none"
  ) {
    return false;
  }

  const origin = request.headers.get("origin")?.trim();
  if (origin) {
    if (origin === "null") {
      return false;
    }

    let originHost: string;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      return false;
    }

    const requestHost = getEffectiveHost(request);
    if (!requestHost) {
      return false;
    }

    return originHost === requestHost;
  }

  // Non-browser clients (no Origin and no Sec-Fetch-Site) pass through only
  // when Sec-Fetch-Mode is absent.
  const secFetchMode = request.headers.get("sec-fetch-mode");
  if (secFetchMode && !secFetchSite) {
    return false;
  }

  return true;
}
