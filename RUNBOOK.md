# Runbook: domain, languages and search

This prepares the guide for a custom domain and for more languages. It does not buy a domain, change DNS, submit a sitemap, or publish `main`. English and Russian are the languages on the site today.

The public address is `SITE_ORIGIN` plus `SITE_BASE_PATH` in `site.config.mjs`. Until those are set, every canonical URL, social image and sitemap entry uses `https://bepobepo.github.io/Melbourne-guide/`. Links inside the pages are relative, so the same HTML works in that project folder and at a domain root.

## Update the words

Edit [GUIDE.md](GUIDE.md). That file is the prose for the app, the narration and the pages under `en/` and `ru/`. Then run `npm run content:build` (or `npm test`, which builds first). Commit `GUIDE.md` and the generated pages, `sitemap.xml`, `robots.txt`, `install.html` and `photo-credits.html`. Merging to `main` is what publishes. A push to `main` starts the Voice guides workflow.

Do not paste the same paragraph into a second file. The walking loop in `walking-route.js` is the stop list for both the map page and `/walking-route/`.

## Choose a domain

Pick one hostname and buy it yourself. An ordinary `.com` is often about £10–£25 a year; check the registrar’s price before paying. `melbournefieldguide.com` is only an example. This repository does not register it.

Use the domain with the current GitHub Pages site. Do not move hosts just to have a custom name. The workflow already publishes with GitHub Actions. For an Actions site, GitHub reads the custom domain from **Settings → Pages**, and a `CNAME` file in the artifact is not what turns the domain on. The build still writes `CNAME` when `SITE_ORIGIN` is not a `github.io` host, so the artifact shows the intended name.

Suggested order, after the name is yours:

1. In the repository, open **Settings → Pages → Custom domain** and save the hostname you want people to see, for example `melbournefieldguide.com`. Add the domain on GitHub before the DNS change, which is what GitHub recommends to avoid someone else hosting on that name.
2. At the DNS host, point the name at GitHub Pages and remove old records for the same host. GitHub’s current addresses for an apex name are:
   - `A`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `AAAA`: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - `www`: a `CNAME` to `bepobepo.github.io`, with no repository name on the end
   Confirm the numbers in [GitHub’s custom-domain documentation](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) on the day you change them. DNS can take a while to settle.
3. Use one canonical host. If the Pages setting is the apex, also add the `www` record so GitHub can redirect `www` to the apex. Then turn on **Enforce HTTPS** once the certificate is ready.
4. Set the repository variables `SITE_ORIGIN` to `https://melbournefieldguide.com` and `SITE_BASE_PATH` to `/`. Run the Voice guides workflow so the published HTML, sitemap and `CNAME` use that origin together. Check one Russian page’s canonical link before telling a search engine about the site.
5. If narration is served by the voice worker, add the new origin to the worker’s `ALLOWED_ORIGINS`. The worker still synthesizes English and Russian through Inworld.
6. GitHub Pages redirects the old `bepobepo.github.io/Melbourne-guide/` URL to the custom domain once the domain is active. Confirm that redirect on a real request. Do not add a second redirect in the site.

`robots.txt` in this project only controls crawling when the site is the hostname root. On `bepobepo.github.io` the host’s robots file is not this one. The custom domain is what makes `https://<your-domain>/robots.txt` the file crawlers read. The generated file allows crawling and points at the sitemap.

## Search engines

Do this after the domain serves the new pages. Nothing here has been submitted.

**Google Search Console.** Add a domain property (or a URL-prefix property for `https://<your-domain>/`). Verify it with the DNS TXT record Search Console shows. Submit `https://<your-domain>/sitemap.xml`. Use URL inspection on `https://<your-domain>/ru/` and on `https://<your-domain>/ru/walking-route/`.

**Bing Webmaster Tools.** Add the same site, verify it, and submit the same sitemap.

**Yandex Webmaster.** Optional, for Russian queries. Add the site, verify it, and submit the sitemap.

Google’s own guidance is that its AI answers use the same crawlable text, titles and links as ordinary search. These pages put that text in the HTML. No extra AI file is required, and none of this promises a ranking.

## Add a language and its audio

The next languages to write are Simplified Chinese (`zh-hans`, `zh-Hans`), Traditional Chinese (`zh-hant`, `zh-Hant`), Japanese (`ja`) and Korean (`ko`). Their narration is meant to come from ElevenLabs. They are not in `languages.js` yet, so they are not in the switcher, the sitemap or the site.

1. Translate every place, chapter and transport section in `GUIDE.md` under a new `####` heading, and add a column to every short-text table. The column title must match `labelHeading`. The build stops and names the missing field if anything is absent. Keep `%count%` and the other placeholders identical in every column.
2. Add one object to the `languages` array in `languages.js`: `code`, `htmlLang`, `locale`, `ogLocale`, `guideHeading`, `labelHeading`, `shortKey`, `nameKey`, and `voice`. For ElevenLabs use `provider: 'elevenlabs'`, the voice id from your ElevenLabs account, and `language` set to the tag you want stored with the track (for example `ja` or `zh`). Also add `ui.language.<code>` and the name key, with a cell in every column.
3. Leave `modelId` unset to use `eleven_multilingual_v2`. That model does not accept `language_code`. Set `modelId` to a newer model such as `eleven_v4`, and `languageCode` to an ISO 639-1 code such as `zh`, `ja` or `ko`, only if that model’s current docs say it accepts the code. Check ElevenLabs’ language list when you do this. Simplified and Traditional Chinese may need two voices; do not assume one Chinese voice covers both scripts.
4. Rewrite `seo.landing.audioBody` in every language so the sentence about who reads the guide stays true.
5. Put `ELEVENLABS_API_KEY` in the environment, or in the Actions secret of that name for CI. Run `npm run voice:generate`. Files land in `audio/` as `<id>-<lang>-<revision>.mp3` plus a `.sha256` receipt. Unchanged text is reused and is not sent again. A cold cache bills a new recording for every track in that language. Do not run the command just to see whether the pages build.
6. English and Russian stay on Inworld (`Jarrah`, `Polina`) unless their text or voice changes. The worker path is Inworld only. An ElevenLabs language is always the static MP3, even when `VOICE_WORKER_URL` is set, and the Pages artifact copies those files.
7. `npm test` rebuilds the landing pages, the route pages, hreflang, the sitemap and the switcher from the list. No new route table is required. System fonts already cover Cyrillic and CJK; do not add font files for a new script.

To unpublish a language, remove it from `languages.js` and delete its generated directory in the same change. Do not leave the directory in the site.

## What stays offline

The installed guide caches the map, the app shell, photos and fonts. It does not cache the landing pages, `sitemap.xml` or `robots.txt`. Those pages are for reading in a browser and for crawlers. Installation still starts from the guide (`index.html` and `manifest.webmanifest`), not from `/ru/`.

## What to measure

There is no analytics tag on the site, and this change does not add one. After the domain is verified, use Search Console (and Yandex, if you added it) for impressions and clicks, especially queries in Russian and the URLs `/ru/` and `/ru/walking-route/`. Look again after several weeks; useful data can take longer, and a listing is not guaranteed. Visits to the guide itself are not counted unless you later add a privacy-respecting counter. There is no payment flow on the site. If one is connected later, count completed payments separately from search clicks. Add a page per landmark only if these pages, or people using the guide, show that it is worth it.
