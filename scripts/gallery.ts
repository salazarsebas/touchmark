/** Renders the README gallery from a fictional demo profile. Run with `bun run gallery`. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseConfig } from "../src/config/load";
import type { Snapshot } from "../src/data/snapshot";
import { appendSnapshot, type History } from "../src/history/history";
import { buildModels } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { toHalftone } from "../src/data/portrait";
import type { RGBAImage } from "../src/data/image";

const out = join(import.meta.dir, "..", "docs", "gallery");
mkdirSync(out, { recursive: true });

const cfg = parseConfig(`
profile:
  name: Mara Quinn
  role: Staff Engineer, Open Source
  thesis: I maintain developer tooling for distributed systems and help new contributors ship their first production code.
maintained: [maraquinn/orbit, maraquinn/lattice]
projects:
  - repo: maraquinn/orbit
    name: Orbit
    evidence: traction
    packages: [{ registry: crates, name: orbit-core }]
    stack: [Rust, WASM]
  - name: Relay
    url: https://example.com
    description: Hosted event relay with exactly-once delivery for edge workers.
    evidence: product
    achievements: [grant]
    stack: [TypeScript, Workers]
    network: mainnet
achievements:
  - { id: grant, date: 2026-06, title: Open infrastructure grant, issuer: Example Foundation, evidence: "https://example.com/grant" }
  - { id: prize, date: 2026-02-20, title: "1st place, systems track", issuer: Example Hackathon, evidence: "https://example.com/prize" }
`);

function snap(date: string, i: number): Snapshot {
  const contributors = (n: number, p: string) => Array.from({ length: n }, (_, k) => `${p}${k}`);
  return {
    takenAt: `${date}T06:00:00.000Z`,
    user: { login: "maraquinn", name: "Mara Quinn", createdAt: "2019-04-02T00:00:00Z", mergedPrs: 1840 + i, reviewsLifetime: 2310 + i * 3, reviewsLastYear: 640 },
    repos: {
      "maraquinn/orbit": { fullName: "maraquinn/orbit", url: "https://github.com/maraquinn/orbit", description: "Deterministic scheduler for async Rust with zero-cost tracing and a WASM runtime.", stars: 2400 + i * 6, forks: 310 + Math.round(i * 1.3), releases: 41, contributors: contributors(180 + Math.round(i / 3), "o"), mergedPrs: 1900, thirdPartyMergedPrs: 1210 + i },
      "maraquinn/lattice": { fullName: "maraquinn/lattice", url: "https://github.com/maraquinn/lattice", description: "", stars: 640, forks: 88, releases: 12, contributors: contributors(72, "l"), mergedPrs: 500, thirdPartyMergedPrs: 260 },
    },
    packages: { "crates:orbit-core": { registry: "crates", name: "orbit-core", url: "https://crates.io/crates/orbit-core", downloads: 182_000 + i * 900, recent: 41_000 + i * 120 + Math.round(Math.sin(i / 4) * 900), recentWindow: "90d" } },
    footprint: {
      totalRepos: 64,
      top: [
        { fullName: "tokio-rs/tokio", url: "", stars: 28900, mergedPrs: 12, ownerAvatar: "" },
        { fullName: "rust-lang/cargo", url: "", stars: 13100, mergedPrs: 4, ownerAvatar: "" },
        { fullName: "maraquinn/wasm-host", url: "", stars: 16200, mergedPrs: 7, ownerAvatar: "" },
        { fullName: "denoland/deno", url: "", stars: 101000, mergedPrs: 2, ownerAvatar: "" },
      ],
    },
    stack: [
      { name: "Rust", color: "#dea584", share: 0.58 },
      { name: "TypeScript", color: "#3178c6", share: 0.24 },
      { name: "Go", color: "#00ADD8", share: 0.09 },
      { name: "Python", color: "#3572A5", share: 0.05 },
      { name: "Shell", color: "#89e051", share: 0.04 },
    ],
    urls: { "https://example.com": true, "https://example.com/grant": true, "https://example.com/prize": true },
    focus: {
      days: 90,
      total: 1240,
      repos: [
        { fullName: "maraquinn/orbit", url: "", count: 620 },
        { fullName: "maraquinn/lattice", url: "", count: 248 },
        { fullName: "maraquinn/tracekit", url: "", count: 136 },
        { fullName: "maraquinn/relay", url: "", count: 112 },
        { fullName: "maraquinn/wasm-host", url: "", count: 64 },
        { fullName: "maraquinn/notes", url: "", count: 60 },
      ],
    },
    notable: [
      { ref: "maraquinn/orbit#412", title: "Lock-free work stealing for the async scheduler", url: "https://example.com/pr/412", repo: "maraquinn/orbit", state: "MERGED", mergedAt: "2026-10-14T00:00:00Z", additions: 2184, deletions: 731, author: "maraquinn" },
      { ref: "maraquinn/tracekit#3120", title: "Zero-cost span fields for no_std targets", url: "https://example.com/pr/3120", repo: "maraquinn/tracekit", state: "MERGED", mergedAt: "2026-08-02T00:00:00Z", additions: 642, deletions: 118, author: "maraquinn" },
      { ref: "maraquinn/lattice#97", title: "Deterministic replay for distributed test runs", url: "https://example.com/pr/97", repo: "maraquinn/lattice", state: "MERGED", mergedAt: "2026-05-21T00:00:00Z", additions: 1530, deletions: 204, author: "maraquinn" },
    ],
    calendar: {
      total: 2847,
      start: "2025-11-30",
      weeks: Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => {
        const r = ((w * 7 + d) * 2654435761) % 101;
        if (d === 0 || d === 6) return r < 30 ? 1 : 0;
        return r < 18 ? 0 : 1 + ((r + w) % 4);
      })),
    },
  };
}

let history: History = [];
const end = Date.parse("2026-12-01");
for (let i = 0; i < 90; i++) history = appendSnapshot(history, snap(new Date(end - (89 - i) * 86_400_000).toISOString().slice(0, 10), i));
const latest = snap("2026-12-01", 89);
const { models } = buildModels(cfg, latest, history);
const book = await FontBook.load(new URL("../fonts/", import.meta.url));
for (const theme of ["instrument", "specsheet", "folio"] as const)
  for (const mode of ["dark", "light"] as const)
    for (const m of models) {
      const svg = await renderComponent(m, { theme, mode, accent: theme === "folio" ? "mono" : "blue", animations: true, book, snapshotDate: "2026-12-01" });
      writeFileSync(join(out, `${theme}-${m.key}-${mode}.svg`), svg);
    }

/** A fictional illustrated bust on a flat backdrop, so the gallery portrait is nobody real. */
function bust(size = 360): RGBAImage {
  const data = new Uint8Array(size * size * 4);
  const c = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 244; // backdrop
      const head = ((x - c) / (size * 0.2)) ** 2 + ((y - size * 0.4) / (size * 0.25)) ** 2;
      const shoulders = y > size * 0.7 && Math.abs(x - c) < size * 0.16 + (y - size * 0.7) * 1.25;
      const neck = y > size * 0.58 && y < size * 0.75 && Math.abs(x - c) < size * 0.075;
      if (shoulders) v = 46 + ((x - c) / size) * 50 + (y > size * 0.74 && Math.abs(x - c) < size * 0.06 ? 120 : 0);
      else if (neck) v = 150 - (x - c) * 0.6;
      if (head < 1) {
        const light = 1 - Math.max(0, (x - (c - size * 0.08)) / (size * 0.3));
        v = 120 + 95 * light * (1 - head * 0.4);
        const hair = y < size * 0.27 + Math.abs(x - c) * 0.35 || (Math.abs(x - c) > size * 0.15 && y < size * 0.45);
        if (hair) v = 38 + 30 * light;
        for (const ex of [c - size * 0.075, c + size * 0.075]) {
          if (((x - ex) / (size * 0.03)) ** 2 + ((y - size * 0.4) / (size * 0.017)) ** 2 < 1) v = 30;
          if (Math.abs(x - ex) < size * 0.045 && Math.abs(y - size * 0.355) < size * 0.006) v = 55;
        }
        if (Math.abs(x - c) < size * 0.012 && y > size * 0.41 && y < size * 0.49) v -= 45;
        if (((x - c) / (size * 0.06)) ** 2 + ((y - size * 0.54) / (size * 0.012)) ** 2 < 1) v = 70;
      }
      const px = Math.max(0, Math.min(255, Math.round(v)));
      data.set([px, px, px, 255], (y * size + x) * 4);
    }
  return { width: size, height: size, data };
}

const withPortrait = { ...cfg, portrait: { image: "avatar", style: "halftone" as const, columns: 64, header: true } };
const portraitSnap = { ...latest, portrait: { source: "avatar", style: "halftone" as const, rows: toHalftone(bust(), { columns: 64 }), rowsLight: toHalftone(bust(), { columns: 64, ink: "light" }) } };
const extra = buildModels(withPortrait, portraitSnap, history).models.filter((m) => m.kind === "header" || m.kind === "portrait");
for (const theme of ["instrument", "specsheet", "folio"] as const)
  for (const mode of ["dark", "light"] as const)
    for (const m of extra) {
      const svg = await renderComponent(m, { theme, mode, accent: theme === "folio" ? "mono" : "blue", animations: true, book, snapshotDate: "2026-12-01" });
      writeFileSync(join(out, `${theme}-${m.kind === "header" ? "header-portrait" : "portrait"}-${mode}.svg`), svg);
    }
console.log(`wrote ${(models.length + extra.length) * 6} files to docs/gallery`);
