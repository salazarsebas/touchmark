import { describe, expect, test } from "bun:test";
import { appendSnapshot, type History } from "../src/history/history";
import { buildModels, historyExtras, type MaintainerData, type ProjectData } from "../src/model/models";
import { fixtureConfig, fixtureSnapshot } from "./helpers/fixtures";

const DAY = 86_400_000;
const dateOf = (i: number) => new Date(Date.parse("2026-12-01") - (39 - i) * DAY).toISOString().slice(0, 10);

describe("delta basis", () => {
  test("multi-package downloads delta covers every package", () => {
    const cfg = fixtureConfig();
    cfg.projects[1]!.packages = [
      { registry: "crates", name: "cougr-core" },
      { registry: "crates", name: "cougr-cli" },
    ];
    cfg.projects[1]!.metrics = ["downloads"];
    const snapAt = (i: number) => {
      const s = fixtureSnapshot(dateOf(i));
      s.packages = {
        "crates:cougr-core": { registry: "crates", name: "cougr-core", url: "", downloads: 100, recent: 10, recentWindow: "90d" },
        "crates:cougr-cli": { registry: "crates", name: "cougr-cli", url: "", downloads: 1000 + i * 10, recent: 10, recentWindow: "90d" },
      };
      return s;
    };
    let h: History = [];
    for (let i = 0; i < 40; i++) h = appendSnapshot(h, snapAt(i), historyExtras(cfg, snapAt(i)));
    const m = buildModels(cfg, snapAt(39), h).models.find((x) => x.key === "project-cougr")!;
    const metric = (m.data as ProjectData).metrics[0]!;
    expect(metric.value).toBe("1,490");
    expect(metric.delta).toBe("▲ 300 · 30d");
  });

  test("maintainer deltas ignore featured repositories the user does not maintain", () => {
    const cfg = fixtureConfig();
    cfg.maintained = ["salazarsebas/cougr"];
    const snapAt = (i: number) => {
      const s = fixtureSnapshot(dateOf(i));
      s.repos["akkuea/akkuea"]!.contributors = Array.from({ length: 200 + i }, (_, k) => `a${k}`);
      s.repos["akkuea/akkuea"]!.thirdPartyMergedPrs = 500 + i;
      return s;
    };
    let h: History = [];
    for (let i = 0; i < 40; i++) h = appendSnapshot(h, snapAt(i), historyExtras(cfg, snapAt(i)));
    const m = buildModels(cfg, snapAt(39), h).models.find((x) => x.key === "maintainer")!;
    const metrics = (m.data as MaintainerData).metrics;
    expect(metrics.find((x) => x.label === "Contributors")!.delta).toBeUndefined();
    expect(metrics.find((x) => x.label === "Third-party PRs merged")!.delta).toBeUndefined();
  });
});
