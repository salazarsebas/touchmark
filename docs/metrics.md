# Metric definitions

Every number on a Touchmark card comes from a public API at the time of the snapshot. Nothing is typed in by hand. This page says exactly what each number counts, so anyone reading a profile can check it.

## Header and maintainer card

**Contributors.** Distinct GitHub logins returned by the REST contributors endpoint (`/repos/{owner}/{repo}/contributors`, default branch, `anon=false`) across the repositories you track (`maintained` plus every project `repo`). Bots (`type: Bot` or a login ending in `[bot]`) and you are excluded. People who only committed with an email that is not linked to a GitHub account are not counted. This is deliberately conservative: every person in the number has a profile you can click.

**Forks** and **stars.** `forkCount` and `stargazerCount` from the GitHub GraphQL API, summed across tracked repositories.

**Merged PRs.** Your lifetime count of merged pull requests in public repositories, from GitHub search (`is:pr is:merged is:public author:you`). It includes pull requests to your own public repositories. Private work is never counted, even when the action runs with a personal access token.

**PR reviews.** The sum of `totalPullRequestReviewContributions` over one-year windows from the day your account was created until today. "Reviews · 12 mo" is the same figure for the last year. With the default `GITHUB_TOKEN` this covers public repositories only. A personal access token with access to private repositories would add reviews you did there, so keep the default token if you want the card to stay strictly public.

**Third-party PRs merged.** Merged pull requests in your maintained repositories whose author is neither you nor a known bot (`dependabot`, `renovate`, `github-actions`), counted with GitHub search (`repo:X is:pr is:merged -author:you`).

**Package downloads.** All-time downloads reported by the registry. For crates.io this is `crate.downloads`; for npm it is the sum of the downloads API in 18-month ranges since January 2015.

## Project cards

Project cards use the same definitions, scoped to one repository. **Downloads · 90d** is crates.io `recent_downloads` (90 days); for npm it is **Downloads · 30d** from `downloads/point/last-month`.

## Trends

Touchmark keeps a daily snapshot on the output branch (`touchmark/history.json`, 400 days). A delta such as `▲ 12 · 30d` compares today's value with the newest snapshot that is at least 30 days old. Deltas and sparklines only appear once there are at least 7 snapshots and a point old enough to compare against, so a new install shows plain values instead of a made-up trend.

## Renamed repositories

History is keyed by the repository's current `owner/name`. After a rename or transfer, Touchmark warns you to update `touchmark.yml`, and trends for that repository start again from the rename, because comparing across names could mix two different series.

## Ecosystem footprint

Repositories where you have at least one merged pull request, found with `is:pr is:merged author:you -user:you`. Your own repositories, everything in `maintained` and organizations in `exclude_owners` are left out. Entries in `footprint.pin` come first, then the rest by stars. GitHub search returns at most 1,000 results per query, so Touchmark splits the date range until each part fits.

## Languages

For each repository you own (public, not a fork) plus the ones you maintain or contributed to, every language's byte count is multiplied by your share of commits on the default branch, then summed. Notebooks, markup and build files (Jupyter Notebook, HTML, CSS, SCSS, Less, Makefile, Dockerfile and similar) are ignored because they measure output rather than code you wrote.

## Contributions

The contribution graph is GitHub's own contribution calendar for the last year (`contributionsCollection.contributionCalendar`), with the same five intensity levels GitHub uses on your profile. The total is `totalContributions` from the same calendar, so it matches what anyone sees on your profile page.

## Evidence

Achievements come from your config, so they are labelled **Evidence**, never **Verified**. Each one must link to a public `https://` page. Touchmark checks the link on every run. A 404, 410, server error or network failure removes the entry's check mark and logs a warning. Some hosts (DoraHacks, X, LinkedIn) refuse automated requests with 403, 405 or 429 even though the page is public; those still count as reachable.
