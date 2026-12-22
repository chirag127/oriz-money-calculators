---
okf_version: "0.3"
title: "oriz-money-calculators knowledge"
description: "Repository scope, commands, and navigation for oriz-money-calculators within the ORIZ site family."
license: AGPL-3.0-or-later
---

# oriz-money-calculators knowledge

Finance calculators — EMI, SIP, mutual-fund returns, tax (India + US), retirement, mortgage, currency, P/E, NPS. Pure-JS, no server.

## Scope and ownership

- Checkout: `subs/oriz-money/subs/oriz-money-calculators` inside `oriz-site`.
- This repository owns its local source, commands, architecture, decisions, and review lessons. Family policy and routing belong to the [ORIZ umbrella](../../../../../okf/index.md).
- This checkout has no checked-out child repositories declared in its root `.gitmodules`.
- Parent bundle: [oriz-money](../../../okf/index.md).

## Commands

Commands below are taken from the checked-out package manifests. Run them in the listed directory; deploy and publishing commands are not implied by a build.

### `site`

Source: [site/package.json](../site/package.json).

`pnpm install` installs this package.

| Command | Script |
| --- | --- |
| `pnpm run dev` | `astro dev` |
| `pnpm run build` | `astro build` |
| `pnpm run preview` | `astro preview` |
| `pnpm run deploy` | `wrangler deploy` |
| `pnpm run typecheck` | `astro check` |
| `pnpm run lint` | `biome check .` |
| `pnpm run format` | `biome format --write .` |
| `pnpm run test` | `vitest run` |
| `pnpm run check:budget` | `node --experimental-strip-types scripts/check-budget.ts` |
| `pnpm run test:watch` | `vitest` |
| `pnpm run test:e2e` | `playwright test` |
| `pnpm run test:coverage` | `vitest run --coverage` |

## Local sources

- [README.md](../README.md)
- [AGENTS.md](../AGENTS.md)

Package scripts and `.gitmodules` describe this checkout. Older README names and URLs may describe a retired deployment; use the umbrella route table before deploying.
