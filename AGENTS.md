# finance - agent guide

## Commands

Run in `site`; commands come from `site/package.json`.

- Install: `npm install --legacy-peer-deps`.
- dev: `npm run dev`.
- build: `npm run build`.
- typecheck: `npm run typecheck`.
- lint: `npm run lint`.
- test: `npm run test`.
- check:budget: `npm run check:budget`.
- preview: `npm run preview`.

## Ownership

- This scope is `subs/oriz-money/subs/oriz-money-calculators` inside the ORIZ family.
- Repository knowledge: [okf/index.md](./okf/index.md).
- Family instructions: [oriz-site AGENTS.md](../../../../AGENTS.md).
- Workspace standards: [C:/ws/AGENTS.md](../../../../../../../../AGENTS.md).
- Parent instructions: [AGENTS.md](../../AGENTS.md).
- Parent bundle: [okf/index.md](../../okf/index.md).
- Parent instructions: [AGENTS.md](../../AGENTS.md).
- Put implementation details and review lessons in the owning repository bundle. Work in the child first, then update parent Git pointers bottom-up.

## Rules

- Financial facts and formulas need official sources and dates; unknown values stay unknown.
- Keep private financial inputs out of analytics, URLs, logs, and tracked fixtures.
- Keep credentials out of tracked files. Preserve existing child work. Do not create CLAUDE.md or log.md.
