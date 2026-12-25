# CaptureQA

**[Manual operacional / Operations handbook](docs/OPERATIONS.md)** — contas, responsabilidades, processos, execução, validação e recuperação.

**English** · [Português (Brasil)](README.pt-BR.md)

[![Build and tests](https://github.com/luizcssantos1/capture-qa/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/luizcssantos1/capture-qa/actions/workflows/release.yml)
[![Unit tests / PR build](https://github.com/luizcssantos1/capture-qa/actions/workflows/ci.yml/badge.svg)](https://github.com/luizcssantos1/capture-qa/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Privacy](https://img.shields.io/badge/privacy-local%20only-15803d)

Open-source browser extension for recording video bug evidence. Privacy-first, local processing, built for QA engineers and developers.

[Download from Releases](https://github.com/luizcssantos1/capture-qa/releases) · [View CI/CD](https://github.com/luizcssantos1/capture-qa/actions)

<!-- Add a real recording to docs/ and embed it here when available. -->

## Why CaptureQA

Video evidence makes bug reports easier to reproduce and investigate. CaptureQA is designed to keep recordings on your machine, without a cloud recording service or broad website access.

- **Local only:** recordings are processed and saved locally.
- **Minimal access:** no permanent host permissions or page script injection.
- **Built for QA:** ticket-based file names, pause/resume, keyboard shortcuts and one-click save.

## Features

- Record the **current tab** or a **selected browser window** to capture switches between tabs in that window.
- Export **WebM** or native **MP4** where supported by the browser.
- Browser-native side panel with elapsed time, estimated file size, pause/resume and stop/save controls.
- Optional ticket or evidence name, e.g. `BUG-412_2026-12-18_14-30-00.mp4`.
- English and Brazilian Portuguese UI.
- Toolbar badge: **REC** while recording, **PAU** while paused.
- Keyboard shortcuts: `Alt+Shift+P` (pause/resume) and `Alt+Shift+S` (stop/save), customizable in browser settings.

| Capture mode | Behavior |
| --- | --- |
| Current tab | Records the original tab, including navigation within it; switching tabs does not change the capture target. |
| Window | Requests explicit browser sharing of a selected window; records tab switches within that window if supported. |

> The side panel reduces viewport width and may affect responsive layouts. Window capture can include the browser toolbar, side panel and sensitive content. Close the panel and use shortcuts if needed. No audio is recorded. The video size limit is approximately 200 MB.

## Install (Chrome / Brave)

1. Download the compiled ZIP from [Releases](https://github.com/luizcssantos1/capture-qa/releases), not the source code ZIP.
2. Extract it and open `chrome://extensions/` or `brave://extensions/`.
3. Enable **Developer mode** and choose **Load unpacked**.
4. Select the extracted folder containing `manifest.json`.

## Usage

1. Click the CaptureQA extension icon on the desired tab.
2. Choose **Current tab** or **Window**, select a format and optionally enter a ticket name.
3. Start recording. In Window mode, select and authorize the browser window in the sharing dialog.
4. Use the side panel, popup or shortcuts to pause, resume, stop and save.

Closing the panel does not stop the recording; reopen it from the popup. If the side panel or window sharing is unavailable, use the popup and shortcuts or Current tab mode. Starting a new tab capture from the panel may require invoking the extension icon again on the intended tab. Browser-specific behavior, restricted pages, navigation and codec support require real-browser validation.

## Tech stack

TypeScript (strict) · Manifest V3 · Vite · Chromium APIs (tabCapture, sidePanel, offscreen, downloads, storage) · MediaRecorder · Vitest + jsdom · GitHub Actions

## Development

Use Node.js 22, as in CI.

```bash
npm install
npm run build
```

Load the generated `dist/` folder as an unpacked extension.

### Unit tests

```bash
npm test                # run once
npm run test:watch      # watch mode
npm run test:coverage   # coverage report
npm run test:ci         # CI reports
```

**Verified baseline — v0.6.0, [CI run #36](https://github.com/luizcssantos1/capture-qa/actions/runs/50218649030) (2026-12-18):**

| Metric | Result |
| --- | ---: |
| Tests | 44/44 passing |
| Test suites | 3/3 passing |
| Lines / statements | 99.34% |
| Functions | 92.85% |
| Branches | 76.92% |

These are measured results from the linked run, not live coverage badges. Tests cover background messaging and authorization, recording and file saving, and popup/side panel UI. Browser API mocks and jsdom do not replace real Chromium tests for capture, navigation, user gestures or codecs. No minimum coverage threshold is enforced yet.

### CI/CD

- Feature branch pushes and PRs run tests before building.
- Main pushes run tests, type checking, build and ZIP packaging in the release workflow.
- Failed tests block build and release.
- JUnit XML, HTML coverage, LCOV and JSON summary are uploaded as the `unit-test-reports` artifact for 14 days; coverage also appears in the Actions summary.

### Releasing

Run [Build and release CaptureQA](https://github.com/luizcssantos1/capture-qa/actions/workflows/release.yml) manually on `main` with `publish` enabled, or push a version tag matching both `package.json` and `public/manifest.json` (e.g. `v0.6.0`). Increment both versions before publishing a new prerelease.

## Roadmap

- [ ] Real-browser E2E tests with Playwright (extension loading, recording and codecs)
- [ ] Minimum coverage quality gate
- [ ] Mutation testing with Stryker
- [ ] Configurable video resolution and quality
- [ ] Optional audio capture
- [ ] Screenshots
- [ ] Local evidence history
- [ ] Chrome Web Store listing

## Privacy

CaptureQA processes recordings locally and does not upload or transmit recordings or page data. Window capture requires explicit user authorization. Download feedback confirms initiation, not completion.

## License

[MIT](LICENSE)
