import { describe, expect, test } from "bun:test";
import type { ComponentModel } from "../src/model/models";
import { applyBlocks, buildBlock, buildBlocks } from "../src/output/readme";

const base = "https://raw.githubusercontent.com/me/me/touchmark/touchmark";
const model = (key: string, extra: Partial<ComponentModel> = {}): ComponentModel => ({
  key,
  kind: key.startsWith("project-") ? "project" : "header",
  title: key,
  alt: `Alt for "${key}" & more`,
  link: `https://github.com/me/${key}`,
  sources: [{ label: "GitHub API", url: "https://docs.github.com/en/graphql" }, { label: "crates.io", url: "https://crates.io/crates/x" }],
  data: {},
  ...extra,
});

describe("buildBlock", () => {
  test("emits a picture with dark and light variants, link and sources", () => {
    const b = buildBlock(model("header"), base);
    expect(b).toContain(`<source media="(prefers-color-scheme: dark)" srcset="${base}/header-dark.svg">`);
    expect(b).toContain(`src="${base}/header-light.svg"`);
    expect(b).toContain('alt="Alt for &quot;header&quot; &amp; more"');
    expect(b).toContain('<a href="https://github.com/me/header">');
    expect(b).toContain('<a href="https://crates.io/crates/x">crates.io</a>');
    expect(b).toContain('width="830"');
  });

  test("puts sources in their own paragraph so the next card gets breathing room", () => {
    expect(buildBlock(model("header"), base)).toMatch(/<\/picture><\/a>\n<p><sub>Sources: .*<\/sub><\/p>\n<\/div>$/);
    expect(buildBlock(model("header", { sources: [] }), base)).not.toContain("<p>");
  });
});

describe("applyBlocks", () => {
  const blocks = buildBlocks([model("header"), model("project-a"), model("project-b")], base);

  test("replaces only between markers", () => {
    const readme = "# Hi\n\n<!-- touchmark:header -->\nold\n<!-- /touchmark -->\n\nkeep me\n";
    const r = applyBlocks(readme, blocks);
    expect(r.changed).toBe(true);
    expect(r.text.startsWith("# Hi\n\n<!-- touchmark:header -->\n")).toBe(true);
    expect(r.text).toContain("keep me");
    expect(r.text).not.toContain("old");
  });

  test("is idempotent", () => {
    const once = applyBlocks("<!-- touchmark:header --><!-- /touchmark -->", blocks).text;
    const twice = applyBlocks(once, blocks);
    expect(twice.changed).toBe(false);
    expect(twice.text).toBe(once);
  });

  test("projects marker expands to every project card", () => {
    const r = applyBlocks("<!-- touchmark:projects -->\n<!-- /touchmark -->", blocks);
    expect(r.text).toContain("project-a-light.svg");
    expect(r.text).toContain("project-b-light.svg");
    expect(r.missing).toEqual(["header"]);
  });

  test("leaves a README without markers untouched and reports missing keys", () => {
    const r = applyBlocks("# Plain\n", blocks);
    expect(r.changed).toBe(false);
    expect(r.text).toBe("# Plain\n");
    expect(r.missing).toEqual(["header", "project-a", "project-b"]);
  });

  test("reports unknown markers and leaves them intact", () => {
    const readme = "<!-- touchmark:nope -->\nx\n<!-- /touchmark -->";
    const r = applyBlocks(readme, blocks);
    expect(r.unknown).toEqual(["nope"]);
    expect(r.text).toBe(readme);
  });

  test("an unclosed marker never swallows the next block or user text", () => {
    const readme = "<!-- touchmark:header -->\nMy own paragraph.\n\n<!-- touchmark:project-a -->\nold\n<!-- /touchmark -->\n";
    const r = applyBlocks(readme, blocks);
    expect(r.text).toContain("My own paragraph.");
    expect(r.text).toContain("<!-- touchmark:header -->");
    expect(r.text).toContain("project-a-light.svg");
    expect(r.unclosed).toEqual(["header"]);
  });

  test("markers with unsupported syntax are reported", () => {
    const r = applyBlocks("<!-- touchmark:project:cougr -->\n<!-- /touchmark -->", blocks);
    expect(r.invalid).toEqual(["<!-- touchmark:project:cougr -->"]);
    expect(r.changed).toBe(false);
  });
});
