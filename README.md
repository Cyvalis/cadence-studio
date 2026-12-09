# Cadence Studio

A local-first Electron desktop app for planning and tracking a 2027 content strategy across Twitch, TikTok and Instagram Reels/carousels. Built around rotating retail shifts, flexible weekly quotas, a three-cover content waterfall and a local Ollama strategy manager.

## Features

- **Shift Energy Mode:** Low / Normal / High recommendations adapt to the energy available. The app does not assume fixed weekdays.
- **Pre-2027 Launchpad:** Editable completion checklist for the foundations of the content system.
- **3-Cover Waterfall:** Editable song names, April/August/December milestones, production progress and five downstream riff formats per cover.
- **Shift-Proof Quotas:** Editable weekly targets and completed counts for streams, short-form posts, music progress and community engagement. Archive a week to preserve its numbers and reset the current ledger.
- **Desk Stream Lab:** Four stream pillars plus a persistent hook scratchpad.
- **Contingency & Pivots:** One-click logs for shift recovery, delayed covers, the 3-Stream Rule and first-two-second reel hook rewrites.
- **Local persistence:** App state is stored as JSON in Electron's `userData` directory. A daily snapshot is created on launch and the newest 30 snapshots are retained. Export/import JSON backups are available in the app.
- **Ollama integration:** Model discovery via `http://127.0.0.1:11434/api/tags` and chat via the Electron main process. The current energy, week, launchpad completion, cover progress and quota numbers are injected into the system prompt. No hosted AI API is used.
- **GitHub auto-updates:** Packaged builds check GitHub Releases using `electron-updater`. Users can manually check and install downloaded updates.

## Requirements

- Node.js 20 or newer (Node 20 LTS recommended).
- npm.
- Windows 10/11 or a supported macOS version for desktop builds.
- Optional: [Ollama](https://ollama.com/) installed and running locally, with at least one model pulled.

## Run locally

```bash
npm install
npm start
```

To use the local AI manager, start Ollama and pull a model, for example:

```bash
ollama pull llama3.2
```

Ollama normally listens on `http://127.0.0.1:11434`. Cadence Studio makes requests from the Electron main process, not the renderer, avoiding browser CORS restrictions. If you use a custom Ollama host or port, update the constants in `src/main.js` (`hostname` and `port`) before building.

## Configure your GitHub repository

1. Create a public GitHub repository named **cadence-studio**. A public repository is the simplest setup for `electron-updater`; private releases require additional token handling.
2. Upload this repository's files, preserving the `.github/workflows/release.yml` path.
3. In `package.json`, replace both instances of `YOUR_GITHUB_USERNAME` with your GitHub username. Also update `author` if desired.
4. Commit the change to the default branch.
5. In GitHub, open **Settings → Actions → General → Workflow permissions** and allow workflows to have read and write permissions if your organization policy requires it. The workflow declares `contents: write`.
6. Create and push a version tag. From a local clone:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The `v*` tag triggers `.github/workflows/release.yml`. It builds:
- Windows x64 NSIS installer (`.exe`)
- macOS DMG and ZIP

The workflow publishes artifacts to a GitHub Release. Future `v*` tags build and publish subsequent versions.

### Uploading with the GitHub web interface (no Git required)

1. Open your `cadence-studio` repository in GitHub.
2. Choose **Add file → Upload files**.
3. Drag in the contents of this project. Ensure `.github/workflows/release.yml` is included; hidden folders may need to be added through the GitHub web UI's file-creation flow if your browser omits hidden files.
4. Commit the upload to the default branch.
5. Open **Releases → Draft a new release**.
6. In **Choose a tag**, type `v1.0.0` and select **Create new tag: v1.0.0 on publish**.
7. Give the release a title such as `Cadence Studio v1.0.0`, then publish the release.

**Important:** A release created manually through the Releases page does not itself run a workflow that listens to `push` tags in every GitHub UI flow. The reliable web-only trigger is to create the tag through **Repository → Releases → Draft a new release → Create new tag**, then publish. Confirm the workflow ran under the **Actions** tab. If it did not, use a local Git tag push as shown above.

## GitHub release configuration

`electron-builder` uses the GitHub publish provider configured in `package.json`:

```json
"publish": [{
  "provider": "github",
  "owner": "YOUR_GITHUB_USERNAME",
  "repo": "cadence-studio",
  "releaseType": "release"
}]
```

The GitHub Actions workflow supplies `GITHUB_TOKEN` for publishing. The workflow's `softprops/action-gh-release` step attaches the installer/update metadata files. For auto-updates, keep the repository and release channel accessible to the installed app.

## Auto-update notes

- Automatic update checks run only in packaged builds, shortly after launch.
- The Local Data & GitHub tab includes **Check for Updates**.
- `electron-updater` downloads available updates and exposes status in the UI. After download, use **Restart and install update**.
- The app uses the GitHub provider configured in `package.json`; change the owner before creating releases.
- Do not overwrite a published version. Increment the version in `package.json`, commit, then tag the new version (for example `v1.0.1`).

## Local data and backups

On each launch the app creates its data directory and a daily snapshot if one does not already exist for that date. It retains up to 30 daily snapshots.

Typical locations:
- Windows: `%APPDATA%/cadence-studio/`
- macOS: `~/Library/Application Support/cadence-studio/`

The exact location is controlled by Electron's `app.getPath("userData")`. Use **Local Data & GitHub → Open local data folder** to open it. Main state file: `cadence-state.json`; snapshots live in `backups/`.

Use **Export JSON backup** before reinstalling or moving computers. **Import / restore JSON backup** replaces the current state after confirmation. Chat history, weekly archives, scratchpad items, song progress and quotas are part of the JSON state.

## Security and privacy

- Renderer has `nodeIntegration: false` and `contextIsolation: true`.
- A narrow preload API exposes specific IPC calls.
- Ollama requests are made only by the main process to loopback.
- No cloud account, analytics, hosted database or remote AI API is configured.
- The JSON file is local and is not encrypted. Protect your operating-system account and backups accordingly.

## macOS signing and Windows distribution

This workflow creates unsigned macOS installers. macOS may warn that the app is from an unidentified developer. For frictionless public distribution, configure Apple Developer ID signing and notarization. Add the required signing credentials as GitHub Actions secrets and extend the macOS build step. Windows SmartScreen reputation likewise generally requires code signing for a polished public release.

## Troubleshooting

- **No Ollama models:** Start Ollama, run `ollama pull llama3.2`, then click the refresh icon next to the model selector.
- **Ollama unavailable:** Confirm the local service responds at `http://127.0.0.1:11434/api/tags`.
- **Updates unavailable:** Confirm `YOUR_GITHUB_USERNAME` was replaced, the release is published, and the installed app version is lower than the latest release.
- **Build fails on macOS:** Build macOS artifacts on a macOS runner (the included workflow does this). Local cross-platform builds are not guaranteed.
- **Workflow cannot publish:** Check repository Actions permissions and ensure `GITHUB_TOKEN` has contents write permission.

## License

MIT. Add a `LICENSE` file with your preferred copyright holder before public distribution if you intend to publish under the MIT license.
