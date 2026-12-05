<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/lockup-dark.svg">
  <img alt="Touchmark" src="docs/brand/lockup-light.svg" width="300">
</picture>

**Verified impact cards for your GitHub profile.**

Every number links back to its source, and the cards are designed for people who decide whether to fund or hire you.

[Quick start](#quick-start) · [Gallery](#gallery) · [How it works](#how-it-works) · [Configuration](docs/configuration.md) · [Metric definitions](docs/metrics.md) · [Changelog](CHANGELOG.md)

</div>

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-contributions-dark.svg">
  <img alt="Contribution graph with an animated snake eating the active days" src="docs/gallery/instrument-contributions-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-header-portrait-dark.svg">
  <img alt="Example header card with a halftone portrait beside the name, role, thesis and four verified metrics" src="docs/gallery/instrument-header-portrait-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-project-orbit-dark.svg">
  <img alt="Example project card with downloads, contributors, forks, stars and a 90 day trend" src="docs/gallery/instrument-project-orbit-light.svg" width="830">
</picture>

## Why

Most profile widgets show activity: streaks, commit graphs, top languages. A grant committee or a hiring manager learns little from those. What they want to know is whether people use what you build, whether other engineers trust your code, and whether the claims in your README hold up.

Touchmark answers those questions with numbers fetched from GitHub and package registries, then shows where each one came from. Awards and grants, which no API knows about, have to link to public evidence, and they are labelled that way.

It runs as a GitHub Action in your own repository. There is no hosted service to go down or hit a shared rate limit, and nothing to pay for.

## Quick start

**1.** Add a workflow to your profile repository (`<you>/<you>`):

```yaml
# .github/workflows/touchmark.yml
name: Touchmark
on:
  schedule:
    - cron: "0 6 * * *"
  workflow_dispatch:
permissions:
  contents: write
concurrency:
  group: touchmark
jobs:
  cards:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: salazarsebas/touchmark@v1
```

**2.** Add `touchmark.yml` next to your README:

```yaml
profile:
  name: Mara Quinn
  role: Staff Engineer, Open Source
  thesis: I maintain developer tooling for distributed systems.
maintained: [maraquinn/orbit]
projects:
  - repo: maraquinn/orbit
    evidence: traction
    packages: [{ registry: crates, name: orbit-core }]
```

**3.** Put markers where the cards should appear:

```md
<!-- touchmark:header --><!-- /touchmark -->
<!-- touchmark:projects --><!-- /touchmark -->
<!-- touchmark:maintainer --><!-- /touchmark -->
<!-- touchmark:footprint --><!-- /touchmark -->
```

Run the workflow once from the Actions tab. Touchmark commits the SVGs to a `touchmark` branch and fills in the markers. After that it refreshes daily, and it only touches your README when something structural changes.

To see the whole setup working, with nothing else around it, open [touchmark-example](https://github.com/salazarsebas/touchmark-example): one config file, one workflow and a README with four cards.

## Gallery

Each card comes in three themes, with light and dark variants that follow the viewer's GitHub setting.

### Instrument (default)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-header-dark.svg">
  <img alt="Classic header card without a portrait: name, role, thesis and four verified metrics" src="docs/gallery/instrument-header-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-maintainer-dark.svg">
  <img alt="Maintainer card: pull request reviews, third-party pull requests merged and contributors" src="docs/gallery/instrument-maintainer-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-footprint-dark.svg">
  <img alt="Ecosystem footprint card listing external repositories with merged pull requests" src="docs/gallery/instrument-footprint-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/instrument-project-relay-dark.svg">
  <img alt="Product card with a live status check and an award with linked evidence" src="docs/gallery/instrument-project-relay-light.svg" width="830">
</picture>

### Specsheet

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/specsheet-header-portrait-dark.svg">
  <img alt="Specsheet header card with a halftone portrait" src="docs/gallery/specsheet-header-portrait-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/specsheet-project-orbit-dark.svg">
  <img alt="Specsheet project card with modular metric blocks" src="docs/gallery/specsheet-project-orbit-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/specsheet-stack-dark.svg">
  <img alt="Specsheet language card weighted by authorship" src="docs/gallery/specsheet-stack-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/specsheet-achievements-dark.svg">
  <img alt="Specsheet recognition card with evidence links" src="docs/gallery/specsheet-achievements-light.svg" width="830">
</picture>

### Folio

A quiet, monochrome theme: sentence-case labels, hairline rules and ink that is white on dark and near-black on light. Pair it with `accent: mono`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/folio-header-portrait-dark.svg">
  <img alt="Folio header card with a halftone portrait" src="docs/gallery/folio-header-portrait-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/folio-maintainer-dark.svg">
  <img alt="Folio maintainer card" src="docs/gallery/folio-maintainer-light.svg" width="830">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/folio-contributions-dark.svg">
  <img alt="Folio contribution graph with the snake" src="docs/gallery/folio-contributions-light.svg" width="830">
</picture>

<sub>Gallery cards use a fictional demo profile.</sub>

## Components

| Marker | What it shows |
|---|---|
| `header` | Name, role, thesis and up to four aggregate metrics. |
| `projects` or `project-<id>` | One card per project, adapted to its evidence type: traction, recognition or product. |
| `maintainer` | Reviews, third-party pull requests merged and contributors per repository. |
| `footprint` | External repositories where your pull requests were merged, ranked by relevance rather than count. |
| `achievements` | Awards, grants and selections, each tied to a public link. |
| `stack` | Languages weighted by how much of each repository you actually wrote. |
| `portrait` | Your avatar or a photo as a halftone or in ASCII, in a single ink. It also goes inside the header with `portrait.header`. |
| `focus` | Where your public work went over the last 90 days, by repository. |
| `notable` | Pull requests you choose to highlight, with their size and merge date. |
| `contributions` | Your contribution graph for the last year, with an animated snake that eats the active days and lets them grow back. |

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/system-architecture-dark.svg">
  <img alt="Touchmark architecture: a scheduled workflow runs Touchmark, which collects public data, models history, renders cards and writes them to the touchmark branch and the README" src="docs/diagrams/system-architecture.svg">
</picture>

A scheduled workflow in your profile repository runs Touchmark with your own token. It collects public data from GitHub and the package registries, checks every evidence link, keeps a daily history on the `touchmark` branch, renders the cards and rewrites the blocks in your README.

### One run, step by step

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/run-sequence-dark.svg">
  <img alt="Sequence of one run: read history, fetch data, append snapshot, render, push with retry, replace README blocks" src="docs/diagrams/run-sequence.svg">
</picture>

Pushes are never forced. If another run or a person pushed to the output branch first, Touchmark rebuilds its commit on top of theirs and tries again. If the branch can't be read, the run stops instead of starting a fresh history, so a network hiccup never wipes your trends.

## How verification works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/verification-model-dark.svg">
  <img alt="Verification model: API numbers are labelled verified, achievements need a public link and are labelled evidence, profile text is context, typed numbers are rejected" src="docs/diagrams/verification-model.svg">
</picture>

- **Verified** means the value came from an API on the date printed in the card's footer: GitHub GraphQL and REST, crates.io or npm.
- **Evidence** means the item came from your config and links to a public page. Touchmark checks the link on every run.
- **Rejected:** the configuration has no field that accepts a number, so a figure you type yourself can't reach a card.
- Every card is followed by a `Sources:` line in your README, linking to the data behind it. GitHub serves README images through a proxy that disables links inside SVGs, so the links live in Markdown.
- The exact definition of every metric is in [docs/metrics.md](docs/metrics.md). For example, contributors are counted by GitHub login, without bots or anonymous emails, so each person behind the number can be looked up.

## How trends appear

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/trends-dark.svg">
  <img alt="Timeline: values only on day 1, sparkline from day 7, first 30-day delta on day 31, full 90-day window on day 91, retention of 400 days" src="docs/diagrams/trends.svg">
</picture>

Trends never get invented. A new install shows current values only; sparklines and deltas appear once the stored history can back them up. The [architecture page](docs/architecture.md) covers each diagram in more detail.

## Design notes

- The SVGs are drawn by hand rather than rasterized, so they stay sharp on any screen. A subset of Inter and JetBrains Mono is embedded, which keeps a card at roughly 15 to 40 KB.
- Text is measured with HarfBuzz using the same fonts that render it. Long names and descriptions get an ellipsis instead of spilling out of the card.
- Every accent passes WCAG AA contrast in both modes. You choose a theme and an accent; there is no free-form color picker, so the result always looks deliberate.
- Motion is subtle and plays once. Cards render completely without it and respect `prefers-reduced-motion`.

## FAQ

**Why not a hosted API like other profile cards?** Shared instances go down and burn through one shared rate limit. Running in your repository with your own token avoids both.

**Why a separate `touchmark` branch?** Other tools, such as the popular contribution snake, often force-replace their output branch. Touchmark keeps 400 days of history to compute trends, so it needs a branch nobody else overwrites.

**Does it read private repositories?** No. With the default token Touchmark only reports public data, which anyone can check, and merged pull requests are always restricted to public repositories. See [metric definitions](docs/metrics.md) for the one exception if you switch to a personal token.

**Can I use it without touching my README?** Yes. Set `readme: ""` and reference the SVGs on the `touchmark` branch yourself.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before starting, ask setup questions in [Discussions](https://github.com/salazarsebas/touchmark/discussions), and report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## License

MIT. Fonts: Inter and JetBrains Mono, both under the SIL Open Font License (see `fonts/`).
