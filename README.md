# capture-qa
Open-source browser extension for capturing video and GIF bug evidence. Privacy-first, local processing, built for QA engineers and developers.

## Install (Chrome / Brave)

1. Download the compiled ZIP from [Releases](https://github.com/luizcssantos1/capture-qa/releases), not the source code ZIP.
2. Extract it and open chrome://extensions/ or brave://extensions/.
3. Enable Developer mode and choose Load unpacked. Select the extracted folder containing manifest.json.

## Build and release

Every push to main builds and uploads an Actions artifact. To publish a prerelease, open Actions > Build and release CaptureQA > Run workflow on main with publish enabled, or push a version tag matching package.json and public/manifest.json (e.g. v0.1.0). Increment both versions before publishing a new release. Browser compatibility requires manual testing.
