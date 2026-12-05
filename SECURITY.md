# Security policy

## Supported versions

Security fixes land in the latest 1.x release, and the `v1` tag is moved to it. Pin `@v1` to receive them, or pin a full commit SHA and update it when a new release comes out.

## Reporting a vulnerability

Please do not open a public issue. Use [private vulnerability reporting](https://github.com/salazarsebas/touchmark/security/advisories/new) instead.

Include what you found, how to reproduce it and what an attacker could do with it. You will get a reply within 72 hours, and a fix or a plan within 14 days for confirmed issues. Reporters are credited in the advisory unless they ask not to be.

## What Touchmark touches

Knowing the boundaries helps when judging impact:

- The action reads public data from the GitHub API, crates.io, npm and public avatars on github.com. Your token is sent only to GitHub: to `api.github.com`, and to `github.com` for git operations on your repository.
- The token is registered as a secret, so it is masked in workflow logs.
- It writes only to the output branch (default `touchmark`) and to the README content between `touchmark` markers. It never force-pushes.
- It does not commit on `pull_request` runs, so forks cannot make it push.
- Generated SVGs contain no scripts and no external references: fonts and avatars are embedded.

The default `GITHUB_TOKEN` with `contents: write` is enough. A personal token is optional and only needs read access to public data.
