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
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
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

/**
 * Removes emoji and their joiners. The bundled fonts have no emoji, and a fallback glyph would break the
 * card's typography (or render as an empty box), so descriptions pulled from GitHub are cleaned first.
 */
export function plain(s: string): string {
  return s
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}‍︎️⃣]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Hours as a short duration: "45m", "16h", "3.5d". */
export function formatHours(h: number): string {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 48) return `${Math.round(h)}h`;
  const d = h / 24;
  return `${d < 10 ? Math.round(d * 10) / 10 : Math.round(d)}d`;
}
