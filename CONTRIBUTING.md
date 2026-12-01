# Contributing

Thanks for taking a look. Touchmark is small on purpose, so please open an issue before starting on a large change.

```sh
bun install
bun test           # unit and end-to-end tests
bun run typecheck
bun run preview    # renders fixture cards to preview/*.png for a visual check
bun run gallery    # regenerates docs/gallery
bun run build      # rebuilds dist/, which is committed
```

A few rules the code relies on:

- Every number on a card must come from an API. Do not add config fields that accept numbers.
- New accents or themes must pass the contrast tests in `test/palette.test.ts`.
- Each generated SVG must stay under 60 KB with fonts included.
- Commit `dist/` together with the source change; CI fails if it is stale.
