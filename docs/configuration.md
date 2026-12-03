# Configuration

Touchmark reads `touchmark.yml` from the root of your profile repository. Unknown keys are rejected, so a typo fails loudly instead of being ignored. There are no fields for numbers: everything numeric is fetched.

| Key | Type | Default | Notes |
|---|---|---|---|
| `profile.name` | string | required | Shown on the header card. |
| `profile.role` | string | required | One line, for example `Founder, Acme Labs`. |
| `profile.thesis` | string | required | What you build and why. Wraps to two lines, or four beside a portrait. |
| `theme` | `instrument` \| `specsheet` | `instrument` | |
| `accent` | `blue` \| `green` \| `amber` \| `violet` \| `rose` \| `lime` | `blue` | Every accent passes WCAG AA in light and dark mode. |
| `animations` | boolean | `true` | Subtle one-shot motion. Always off for `prefers-reduced-motion`. |
| `maintained` | `owner/repo[]` | `[]` | Feeds the header, the maintainer card and the footprint exclusions. |
| `exclude_owners` | string[] | `[]` | Owners left out of the footprint. |
| `header.metrics` | up to 4 of `contributors`, `forks`, `merged_prs`, `downloads`, `reviews` | first four | |
| `portrait.image` | `avatar` or a repository path | `avatar` | See [Portrait](#portrait). |
| `portrait.columns` | 24 to 96 | `56` | More columns, more detail. |
| `portrait.header` | boolean | `true` | Draw the portrait inside the header card. |
| `footprint.limit` | 1 to 12 | `6` | |
| `footprint.pin` | `owner/repo[]` | `[]` | Shown first, in this order, if you have a merged PR there. |
| `footprint.exclude` | `owner/repo[]` | `[]` | Never featured, for example projects that are no longer active. They still count toward the total. |
| `notable` | `owner/repo#number[]`, up to 6 | `[]` | Pull requests for the notable card. |
| `stack.limit` | 1 to 12 | `8` | |
| `stack.include` / `stack.exclude` | `owner/repo[]` | `[]` | Adjust which repositories count toward languages. |

## Projects

```yaml
projects:
  - repo: owner/name          # or name + url for something without a public repo
    name: Display name        # optional, defaults to the repo name
    id: custom-id             # optional, defaults to a slug of the name
    description: One or two lines.   # optional, defaults to the repo description
    evidence: traction        # traction | recognition | product
    metrics: [downloads_recent, contributors, forks]   # optional, up to 4
    packages: [{ registry: crates, name: my-crate }]   # crates | npm
    achievements: [award-id]  # ids from the achievements list
    stack: [Rust, WASM]       # labels shown on the card
    ref: ABC-01               # optional code shown in the eyebrow
    network: testnet          # optional: mainnet | testnet
    team: [you, cofounder]    # optional, up to 6 GitHub logins
```

**`network`** tells readers where the project runs. A live product shows **Live on testnet** or **Live on mainnet** instead of just **Live**; other cards show the network in their eyebrow.
**`team`** adds a row with each person's avatar and @login.

**`traction`** shows up to four metrics and a 90-day trend. Without `metrics`, Touchmark picks the strongest ones and skips anything under 10.
**`recognition`** leads with achievements instead of numbers.
**`product`** needs a `url`. The card shows **Live** only when the URL answered during the run.

Available metrics: `stars`, `forks`, `contributors`, `merged_prs`, `releases`, `downloads`, `downloads_recent`.

## Portrait

```yaml
portrait:
  image: avatar          # your GitHub avatar, or a PNG/JPEG path in this repository
  columns: 56
  header: true           # false keeps the classic header and only builds the portrait card
```

Touchmark turns the image into ASCII on every run: it removes a plain background, crops to the subject, boosts local contrast so features survive the downsampling, and maps each cell to a character from ` .:-=+*#%@`. Dense characters take your accent color. With animations on, the rows are typed in from the top behind a scan line.

A transparent PNG gives the cleanest result, because Touchmark uses its alpha channel as the cutout. Busy photo backgrounds can't be separated reliably, so cut the subject out first, for example with an image editor's "remove background" tool. A path outside the repository is rejected. If the image can't be read on a run, the last portrait is kept.

## Achievements

```yaml
achievements:
  - id: scf-44
    date: 2026-05            # YYYY, YYYY-MM or YYYY-MM-DD; use only the precision you can back up
    title: Community Fund award
    issuer: Example Foundation
    evidence: https://example.org/announcement   # required, https only
```

## README markers

Place a pair of markers where each card should go. Touchmark replaces what is between them and leaves the rest of your README alone.

```md
<!-- touchmark:header --><!-- /touchmark -->
<!-- touchmark:projects --><!-- /touchmark -->      all project cards
<!-- touchmark:project-orbit --><!-- /touchmark --> one project card
<!-- touchmark:maintainer --><!-- /touchmark -->
<!-- touchmark:footprint --><!-- /touchmark -->
<!-- touchmark:achievements --><!-- /touchmark -->
<!-- touchmark:stack --><!-- /touchmark -->
<!-- touchmark:contributions --><!-- /touchmark -->   contribution graph with the snake
<!-- touchmark:portrait --><!-- /touchmark -->        ASCII portrait card, 400 px wide
<!-- touchmark:focus --><!-- /touchmark -->           where the last 90 days of work went
<!-- touchmark:notable --><!-- /touchmark -->         pull requests listed under `notable`
```

The snake respects `animations: false` and `prefers-reduced-motion`; in both cases the graph is drawn without it.

## Action inputs

| Input | Default | |
|---|---|---|
| `config` | `touchmark.yml` | Path to the config file. |
| `output_branch` | `touchmark` | Where SVGs and history are committed. |
| `readme` | `README.md` | Set to `""` to only publish SVGs. |
| `token` | `${{ github.token }}` | Needs `contents: write`. |
