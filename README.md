# Cadence Studio

A local-first Electron desktop app for planning a 2027 content strategy across Twitch, TikTok and Instagram Reels/carousels. Built around rotating retail shifts, flexible weekly quotas, a three-cover content waterfall and a local Ollama strategy manager.

## Features

- Low / Normal / High energy recommendations without assuming fixed weekdays.
- Editable pre-season checklist and April / August / December cover milestones.
- Five downstream short-form ideas per cover.
- A next-step suggestion based on unfinished cover milestones and current energy.
- A production board for seeing each cover's current stage.
- A lightweight content calendar for planning posts and streams.
- Progress notes summarising completed milestones, published posts and archived weeks.
- Versioned local state migrations and recovery from damaged state files using retained backups.
- Weekly quotas for streams, short-form posts, music progress and community engagement, with week archiving.
- Four desk-friendly stream pillars, hook scratchpad and contingency/pivot logs.
- Local JSON persistence, daily snapshots (30 retained), and import/export backups.
- Optional local Ollama model discovery and chat via `127.0.0.1:11434`.
- GitHub Releases update checks in packaged builds.
- A next-step suggestion based on unfinished cover milestones and current energy.
- A production overview, lightweight content calendar and progress summaries.
- Versioned local state migrations and recovery from a damaged state file using retained backups.

## Requirements and local development

- Node.js 20+ and npm.
- Windows for the currently supported desktop installer.
- Optional: Ollama with at least one model installed.

```bash
npm install
npm start
```

For local AI, start Ollama and pull a model, for example:

```bash
ollama pull llama3.2
```

## Build locally

```bash
npm run dist:win
(macOS packaging is not part of the current release workflow.)
```

Build each platform on its own OS. The GitHub Actions workflow does this automatically.

## GitHub releases

This repository is configured for owner `Cyvalis` and repo `cadence-studio`. The workflow at `.github/workflows/release.yml` runs when a version tag matching `v*` is pushed. It builds a Windows x64 NSIS installer and attaches the installer and updater metadata to a GitHub Release.

To publish the next version:

1. Update the `version` in `package.json` (never reuse a published version).
2. Commit the change to `main`.
3. Create and push a matching tag, e.g. `v1.0.2`:

```bash
git tag v1.0.2
git push origin v1.0.2
```

The workflow requires the repository Actions token to have Contents: write permission; this is declared in the workflow. Watch the **Actions** tab for both platform builds and the publish job.

## Data and privacy

State is stored in Electron's `app.getPath("userData")` directory as `cadence-state.json`; snapshots live in `backups/`. Use **Local Data & GitHub** in the app to open the data folder or import/export a JSON backup. The JSON is not encrypted.

The renderer runs with Node integration disabled and context isolation enabled. Ollama requests are made from the Electron main process to loopback; no hosted AI API, analytics, or cloud database is configured.

## Update and distribution caveats

- Packaged builds check GitHub Releases. Updates are downloaded only when requested by the updater flow; after download, restart to install.
- The current release workflow publishes Windows installers only. Windows installers are unsigned, so SmartScreen may show a warning.
- Windows installers are currently unsigned, so SmartScreen may show a warning.
- Do not overwrite a published release. Increment the package version and use a new tag.

## Troubleshooting

- **Ollama unavailable:** start Ollama and verify `http://127.0.0.1:11434/api/tags` responds locally.
- **No models:** run `ollama pull llama3.2`, then refresh the model list.
- **No release assets:** inspect the Actions run; both platform artifact uploads and the publish job must succeed.
- **Update check fails:** confirm the GitHub release is published, the app version is older than the release, and the release assets include the platform updater metadata.
