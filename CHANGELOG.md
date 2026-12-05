# Changelog

All notable changes to Touchmark. Versions follow [semantic versioning](https://semver.org), and `v1` always points to the latest 1.x release.

## 1.4.2 (2026-12-04)

- The sources line under each card sits in its own paragraph, so the next card no longer touches it.

## 1.4.1 (2026-12-04)

- When the header shows both contributors and forks, each repository appears once in its sources line, linking to the page that shows both figures.

## 1.4.0 (2026-12-04)

- New `folio` theme: monochrome, sentence-case labels, larger numbers and hairline rules. Pair it with the new `mono` accent.
- New default portrait style, `halftone`: dots sized by tone, faithful at card size.
- Gray conversion keeps color contrast, edges are sharpened, and the portrait is no longer a negative on dark cards.
- The ASCII ramp is calibrated against the font.
- Balanced line wrapping for paragraphs, and shares rounded to whole percentages.

## 1.3.0 (2026-12-03)

- Projects take `network: mainnet | testnet` and `team: [logins]`.
- Maintainer card: people onboarded in the last 12 months, median merge time per repository, and every maintained repository listed.
- New `focus` and `notable` cards.
- Footprint ranks repositories by merged work and skips archived, idle or excluded ones.
- Logo and social preview. Emoji in descriptions no longer render as empty boxes.

## 1.2.0 (2026-12-03)

- New ASCII portrait of your avatar or a repository image, in the header or as its own card.

## 1.1.0 (2026-12-02)

- New `contributions` card with an animated snake.
- Architecture docs with four diagrams.
- Header sources link to the page that shows each figure.
- Merged pull requests count public repositories only, even with a personal token.
- Characters missing from the bundled fonts are measured as full-width.

## 1.0.0 (2026-12-01)

- First release: header, project, maintainer, footprint, achievements and stack cards.
- `instrument` and `specsheet` themes with six accents that pass WCAG AA.
- Every figure comes from the GitHub API, crates.io or npm, with a sources line under each card.
- Daily history on a dedicated branch powers deltas and trends.
