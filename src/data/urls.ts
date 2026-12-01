/** True when the URL answers 2xx or 3xx; tries HEAD first and falls back to GET. */
export async function checkUrl(url: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetchImpl(url, { method, redirect: "follow", headers: { "user-agent": "touchmark" }, signal: AbortSignal.timeout(10_000) });
      if (res.status < 400) return true;
    } catch {
      // network error or timeout: try the next method
    }
  }
  return false;
}
