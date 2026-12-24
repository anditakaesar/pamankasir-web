<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Human-only docs

Do not read, index, or reference `docs/for-human/` unless the user explicitly asks you to — it contains human-only learning notes. Use the source code, `docs/WebImplementationPlan.md`, and `docs/milestones/` as the source of truth.

## Releasing

- The app version lives in `package.json` (`"version"`) and is loaded into the UI via `next.config.ts` (`NEXT_PUBLIC_APP_VERSION`) and `src/lib/version.ts` — do not hardcode version strings in components.
- When preparing a release:
  1. Update `"version"` in `package.json`.
  2. Update `RELEASE.md` with the new version heading and summary of changes.
  3. Stop and let the developer commit, tag (`vX.Y.Z`), and push manually to trigger `.github/workflows/release.yml` (do not push tags automatically).
