import type { PackageRef } from "../config/schema";

export interface PackageStats {
  registry: "crates" | "npm";
  name: string;
  url: string;
  downloads: number;
  recent: number;
  recentWindow: "90d" | "30d";
}

export const USER_AGENT = "touchmark (+https://github.com/salazarsebas/touchmark)";

async function getJson<T>(fetchImpl: typeof fetch, url: string): Promise<T> {
  const res = await fetchImpl(url, { headers: { "user-agent": USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return (await res.json()) as T;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

export async function fetchPackage(ref: PackageRef, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<PackageStats> {
  if (ref.registry === "crates") {
    const data = await getJson<{ crate: { downloads: number; recent_downloads: number } }>(fetchImpl, `https://crates.io/api/v1/crates/${encodeURIComponent(ref.name)}`);
    return { registry: "crates", name: ref.name, url: `https://crates.io/crates/${ref.name}`, downloads: data.crate.downloads, recent: data.crate.recent_downloads, recentWindow: "90d" };
  }
  const name = ref.name.replace("/", "%2F");
  const recent = await getJson<{ downloads: number }>(fetchImpl, `https://api.npmjs.org/downloads/point/last-month/${name}`);
  // The npm API caps ranges at 18 months, so the all-time total is summed in chunks from the start of its data.
  let total = 0;
  let start = new Date("2015-01-10T00:00:00Z");
  while (start <= now) {
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 18);
    end.setUTCDate(end.getUTCDate() - 1);
    const stop = end < now ? end : now;
    total += (await getJson<{ downloads: number }>(fetchImpl, `https://api.npmjs.org/downloads/point/${day(start)}:${day(stop)}/${name}`)).downloads;
    start = new Date(stop);
    start.setUTCDate(start.getUTCDate() + 1);
  }
  return { registry: "npm", name: ref.name, url: `https://www.npmjs.com/package/${ref.name}`, downloads: total, recent: recent.downloads, recentWindow: "30d" };
}
