# Melbourne Field Guide

A map, illustrated stops, history and local information for walking together in Melbourne’s CBD. Fifteen languages are published. English and Russian have narration today. The others can be read now, and their recordings are added later. The list is `languages.js`. A custom domain and search setup are in [RUNBOOK.md](RUNBOOK.md). This repository does not buy a domain or change DNS.

## Review or edit the text

[Read the bilingual guide text](GUIDE.md) or [edit it on GitHub](https://github.com/bepobepo/Melbourne-guide/edit/main/GUIDE.md). Each stop has a description, historical background, a question, an answer and an image description in both languages. The same file holds the history chapters, transport advice and interface wording. Coordinates and image files are maintained separately from the prose.

Outbound visitor links live in `partners.js`. Their titles and one-line descriptions are in [GUIDE.md](GUIDE.md). Replace a url there, and set `sponsored` to `true`, when an affiliate address should be used. A “Buy me a flat white” link is published only when `TIP_JAR_URL` is set for the build.

Commit your changes to `main` to rebuild the site. The voice generator uses the edited text to refresh the affected recordings. If you edit locally, run `npm run content:build` to regenerate the display files, or use `npm start`. The same command writes a public introduction and walking-route page for every language in `languages.js`, plus `sitemap.xml` and `robots.txt`. Those pages contain the guide text in the HTML. The app reads `?lang=` before a saved choice, and the language buttons still remember a choice on that phone.

## Run locally

Run `npm start` with Node.js 20 or later. The development server listens on port 5173. Change the port with `npm run dev -- --port 3000`. There are no package dependencies.

## Install and use offline

Open the guide once over HTTPS (or localhost during development) and allow it to finish downloading the map, text, photos and fonts. Install through the browser’s install menu, or choose **Share → Add to Home Screen** in iPhone Safari. The guide works in a browser tab as well. Location suggestions require the browser’s location permission.

## Static hosting

Run `npm run prepare:offline` after editing app files or assets. This updates `precache.js`, including the version used for cache updates. The development server generates this file in memory for each request. Serve the app’s static files over HTTPS with `index.html` as the directory index. Ship `sw.js`, `precache.js`, `manifest.webmanifest`, icons, styles, scripts and media together.

## Voice guides

Open a landmark, History, or Local info and tap **Listen to the guide**. Jarrah narrates the English text and Polina narrates the Russian text. Other languages can be read before their recordings exist. The player says the recording is not available yet and does not request a missing file. How to record them with ElevenLabs is in [RUNBOOK.md](RUNBOOK.md). English and Russian recordings stay on these voices unless their text changes. When the player shows **Available offline on this device**, that recording can be played again in the same browser or installed app without a download. Each phone and language has its own recordings. If the browser clears its storage, listen once online again.

## Publish

A push to `main` starts the **Voice guides** workflow. It tests the guide, restores recordings from the private R2 bucket `melbourne-guide-audio`, rebuilds only tracks whose text changed, and deploys the static site to the Cloudflare Pages project `melbourne-field-guide`. The public address is [https://melbourne-field-guide.pages.dev](https://melbourne-field-guide.pages.dev) until `melbourneguide.app` is attached. Secrets, the domain, and search submission are in [RUNBOOK.md](RUNBOOK.md).

The browser receives the public MP3s. API keys stay in GitHub Actions secrets. To generate recordings locally, run `npm run voice:generate` with those keys set. The development server serves files from `audio/` with `npm start`. An optional [voice backend](backend/README.md) can still synthesize on first play; the Pages deploy ships the static files instead.
