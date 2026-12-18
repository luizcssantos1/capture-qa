# capture-qa
Open-source browser extension for capturing video and GIF bug evidence. Privacy-first, local processing, built for QA engineers and developers.

## Install (Chrome / Brave)

1. Download the compiled ZIP from [Releases](https://github.com/luizcssantos1/capture-qa/releases), not the source code ZIP.
2. Extract it and open chrome://extensions/ or brave://extensions/.
3. Enable Developer mode and choose Load unpacked. Select the extracted folder containing manifest.json.

## Build and release

Every push to main builds and uploads an Actions artifact. To publish a prerelease, open Actions > Build and release CaptureQA > Run workflow on main with publish enabled, or push a version tag matching package.json and public/manifest.json (e.g. v0.1.0). Increment both versions before publishing a new release. Browser compatibility requires manual testing.

## Floating recording controls

On supported web pages, recording starts a draggable floating overlay with elapsed time, pause/resume, save and hide controls. The overlay may appear in recordings. Hide it and use Alt+Shift+P (pause/resume) or Alt+Shift+S (stop/save), or the popup. Shortcuts can be customized in the browser extension settings. The overlay uses activeTab and scripting permissions, without permanent host access. Restricted pages and cross-origin navigation may prevent injection.
