/** Statuses that mean the page is gone or broken. Anything else (including bot walls such as 403/405/429) means it exists. */
function isBroken(status: number): boolean {
  return status === 404 || status === 410 || status >= 500;
}

/**
 * True when the URL resolves to a live page. Tries HEAD first and falls back to GET.
 * Hosts like DoraHacks, X or LinkedIn refuse automated requests with 403/405/429 even though the page is public,
 * so those count as reachable; only 404, 410, 5xx and network failures count as broken evidence.
 */
export async function checkUrl(url: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  let reachable = false;
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetchImpl(url, { method, redirect: "follow", headers: { "user-agent": "touchmark" }, signal: AbortSignal.timeout(10_000) });
      if (res.status < 400) return true;
      reachable = !isBroken(res.status);
    } catch {
      // network error or timeout: try the next method
    }
  }
  return reachable;
}
