import { parseConfig } from "../../src/config/load";
import type { Config } from "../../src/config/schema";
import type { Snapshot } from "../../src/data/snapshot";
import { appendSnapshot, type History } from "../../src/history/history";

export const CONFIG_YAML = `
profile:
  name: Sebastián Salazar
  role: Founder, Acachete Labs
  thesis: Open-source infrastructure for ZK, blockchain and AI, built in the gaps where tooling does not exist yet.
theme: instrument
accent: blue
maintained: [akkuea/akkuea, salazarsebas/cougr]
exclude_owners: [akkuea]
projects:
  - repo: akkuea/akkuea
    evidence: traction
    metrics: [contributors, forks, stars]
    stack: [TypeScript, Soroban]
  - repo: salazarsebas/cougr
    evidence: traction
    ref: CGR-ECS
    packages: [{ registry: crates, name: cougr-core }]
    stack: [Rust, Soroban, ZK]
  - name: LumenWipe
    url: https://lumenwipe.com
    description: Non-custodial tool that closes a Stellar account and recovers the XLM locked in its reserves.
    evidence: product
    achievements: [scf-44]
    stack: [TypeScript, Soroban]
achievements:
  - id: scf-44
    date: 2026-05
    title: Stellar Community Fund, Round 44 award
    issuer: Stellar Development Foundation
    evidence: https://communityfund.stellar.org/
  - id: pulso
    date: 2026-03-14
    title: 1st Place, Stellar Pulso Hackathon
    issuer: Stellar Pulso
    evidence: https://example.org/pulso
`;

export function fixtureConfig(extra = ""): Config {
  return parseConfig(CONFIG_YAML + extra);
}

export function fixtureSnapshot(date = "2026-12-01", bump = 0): Snapshot {
  return {
    takenAt: `${date}T06:00:00.000Z`,
    user: { login: "salazarsebas", name: "Sebastián Salazar", createdAt: "2022-08-28T03:24:31Z", mergedPrs: 1105 + bump, reviewsLifetime: 1016 + bump, reviewsLastYear: 521 },
    repos: {
      "akkuea/akkuea": { fullName: "akkuea/akkuea", url: "https://github.com/akkuea/akkuea", description: "Real-world asset infrastructure on Stellar: fractional property tokenization with contract-level KYC/AML.", stars: 145, forks: 373 + bump, releases: 0, contributors: Array.from({ length: 298 + bump }, (_, i) => `a${i}`), mergedPrs: 588, thirdPartyMergedPrs: 521 },
      "salazarsebas/cougr": { fullName: "salazarsebas/cougr", url: "https://github.com/salazarsebas/cougr", description: "ECS framework for fully on-chain games. ZK proof flows, commit-reveal and account abstraction.", stars: 54, forks: 157 + bump, releases: 4, contributors: Array.from({ length: 107 }, (_, i) => `c${i}`), mergedPrs: 175, thirdPartyMergedPrs: 153 },
    },
    packages: { "crates:cougr-core": { registry: "crates", name: "cougr-core", url: "https://crates.io/crates/cougr-core", downloads: 2165 + bump * 10, recent: 1580 + bump * 8, recentWindow: "90d" } },
    footprint: { top: [], totalRepos: 0 },
    stack: [],
    urls: { "https://lumenwipe.com": true, "https://communityfund.stellar.org/": true, "https://example.org/pulso": true },
  };
}

/** `days` daily snapshots ending at 2026-12-01, with steadily growing metrics. */
export function fixtureHistory(days: number): History {
  let h: History = [];
  const end = Date.parse("2026-12-01");
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end - i * 86_400_000).toISOString().slice(0, 10);
    h = appendSnapshot(h, fixtureSnapshot(d, days - 1 - i));
  }
  return h;
}
