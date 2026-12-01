export function formatNumber(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  return v.toLocaleString("en-US");
}

export function formatDelta(d: number | null, days: number): string | undefined {
  if (d === null || d === 0) return undefined;
  return `${d > 0 ? "▲" : "▼"} ${formatNumber(Math.abs(d))} · ${days}d`;
}

/** Rounds down to stable thresholds so alt text (and therefore the README) changes rarely. */
export function roundForAlt(v: number): string {
  if (v < 10) return String(v);
  if (v < 100) return `${Math.floor(v / 10) * 10}+`;
  if (v < 1000) return `${Math.floor(v / 100) * 100}+`;
  return `${Math.floor(v / 1000)}k+`;
}

export function formatMonth(date: string): string {
  const [y, m] = date.split("-");
  if (!m) return y ?? date;
  const names = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  return `${names[Number(m) - 1] ?? ""} ${y}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatCompact(v: number): string {
  if (v < 1000) return String(v);
  if (v < 100_000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${Math.round(v / 1000)}k`;
}
