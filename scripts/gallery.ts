/** Renders the README gallery from a fictional demo profile. Run with `bun run gallery`. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseConfig } from "../src/config/load";
import type { Snapshot } from "../src/data/snapshot";
import { appendSnapshot, type History } from "../src/history/history";
import { buildModels } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";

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
        { fullName: "bytecodealliance/wasmtime", url: "", stars: 16200, mergedPrs: 7, ownerAvatar: "" },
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
for (const theme of ["instrument", "specsheet"] as const)
  for (const mode of ["dark", "light"] as const)
    for (const m of models) {
      const svg = await renderComponent(m, { theme, mode, accent: "blue", animations: true, book, snapshotDate: "2026-12-01" });
      writeFileSync(join(out, `${theme}-${m.key}-${mode}.svg`), svg);
    }
console.log(`wrote ${models.length * 4} files to docs/gallery`);
