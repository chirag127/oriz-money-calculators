# oriz-networth - agent guide

## Commands

Run in `.`; commands come from `package.json`.

- Install: `npm ci`.
- dev: `npm run dev`.
- build: `npm run build`.
- typecheck: `npm run typecheck`.
- test: `npm run test`.
- preview: `npm run preview`.

## Ownership

- This scope is `subs/oriz-money/subs/oriz-money-calculators/networth` inside the ORIZ family.
- Repository knowledge: [okf/index.md](../okf/index.md).
- Family instructions: [oriz-site AGENTS.md](../../../../../AGENTS.md).
- Workspace standards: [C:/ws/AGENTS.md](../../../../../../../../../AGENTS.md).
- Parent instructions: [AGENTS.md](../AGENTS.md).
- Parent bundle: [okf/index.md](../okf/index.md).
- Parent instructions: [AGENTS.md](../../../AGENTS.md).
- Put implementation details and review lessons in the owning repository bundle. Work in the child first, then update parent Git pointers bottom-up.

## Rules

- Keep holdings local or in the user's private data repository. Do not add analytics, cookies, authentication, or a backend.
- CRUD logic stays pure and immutable; callers own persistence. Keep CAS PDFs and raw import JSON untracked.
- Use captured fixtures for NAV parser tests; never fetch live prices in unit tests.
- Keep credentials out of tracked files. Preserve existing child work. Do not create CLAUDE.md or log.md.
