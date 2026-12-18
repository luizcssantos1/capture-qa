# capture-qa
Open-source browser extension for capturing video and GIF bug evidence. Privacy-first, local processing, built for QA engineers and developers.

## Install (Chrome / Brave)

1. Download the compiled ZIP from [Releases](https://github.com/luizcssantos1/capture-qa/releases), not the source code ZIP.
2. Extract it and open chrome://extensions/ or brave://extensions/.
3. Enable Developer mode and choose Load unpacked. Select the extracted folder containing manifest.json.

## Build and release

Every push to main builds and uploads an Actions artifact. To publish a prerelease, open Actions > Build and release CaptureQA > Run workflow on main with publish enabled, or push a version tag matching package.json and public/manifest.json (e.g. v0.1.0). Increment both versions before publishing a new release. Browser compatibility requires manual testing.

## Recording controls (v0.5.0)

Start a recording from the popup. CaptureQA requests a browser-native side panel in the current window, outside the recorded tab's DOM. The panel shares the popup's recording UI, language, ticket field, format selector, elapsed time, progress, pause/resume and stop/save controls. Navigate within the captured tab, including between origins, without needing content-script reinjection. The panel reduces viewport width and may affect responsive layouts. Closing it does not stop recording. Reopen it from the popup during a recording. If opening fails or the browser lacks support, use the popup or Alt+Shift+P (pause/resume) and Alt+Shift+S (stop/save). The extension icon shows REC or PAU. New capture attempts from the panel may require invoking the extension action again on the intended tab.

CaptureQA uses no permanent host permissions or page script injection. All recordings remain local. WebM, native MP4 where supported, and GIF (5 FPS, up to 150 frames) are available. The download feedback confirms initiation, not completion. Browser-specific behavior and navigation require manual testing.
