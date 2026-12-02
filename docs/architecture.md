# How Touchmark works

These diagrams are generated from `docs/diagrams/source/` (run `bun run diagrams`), each with a light and a dark variant that follows your GitHub theme.

## System architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/system-architecture-dark.svg">
  <img alt="Touchmark architecture: a scheduled workflow runs Touchmark, which collects public data, models history, renders cards and writes them to the touchmark branch and the README" src="diagrams/system-architecture.svg">
</picture>

Touchmark runs as a step in your own profile repository, with your own token.

1. **Collect.** Reads `touchmark.yml`, then fetches profile and repository counts, the contribution calendar, the ecosystem footprint and language bytes from the GitHub API, downloads from crates.io and npm, and the status of every evidence link. A source that fails falls back to the last snapshot and logs a warning.
2. **Model.** Appends today's snapshot to the history read back from the `touchmark` branch, computes deltas and trends where the history supports them, and builds the text and alt text for each card.
3. **Render.** Draws each card as hand-built SVG in the chosen theme, measures text with HarfBuzz and embeds only the glyphs it uses.
4. **Publish.** Commits the SVGs and the history to the `touchmark` branch, then replaces the blocks between `<!-- touchmark:... -->` markers in your README.

## One run, step by step

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/run-sequence-dark.svg">
  <img alt="Sequence of one run: read history, fetch data, append snapshot, render, push with retry, replace README blocks" src="diagrams/run-sequence.svg">
</picture>

Pushes are never forced. If another run or a person pushed to the output branch first, Touchmark rebuilds its commit on top of theirs and tries again. README updates are skipped on pull request and tag runs, so they always land on a real branch.

## What a card can claim

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/verification-model-dark.svg">
  <img alt="Verification model: API numbers are labelled verified, achievements need a public link and are labelled evidence, profile text is context, typed numbers are rejected" src="diagrams/verification-model.svg">
</picture>

The configuration has no field that accepts a number, so every figure on a card has to come from an API. Achievements are the one thing you write yourself, and each one has to link to a public page. Exact definitions are in [metric definitions](metrics.md).

## How trends appear over time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/trends-dark.svg">
  <img alt="Timeline: values only on day 1, sparkline from day 7, first 30-day delta on day 31, full 90-day window on day 91, retention of 400 days" src="diagrams/trends.svg">
</picture>

A new install never shows a made-up trend. Deltas and sparklines appear only once the stored history can back them up.
