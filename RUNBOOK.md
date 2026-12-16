# Runbook: Cloudflare Pages, audio, and search

The live guide is the Cloudflare Pages project `melbourne-field-guide`. Until a custom domain is attached, it is served at `https://melbourne-field-guide.pages.dev`. Recordings live in the private R2 bucket `melbourne-guide-audio`, under `audio/<filename>`. A push to `main` runs the Voice guides workflow: test, restore those recordings, rebuild any track whose text changed, and deploy. This file does not buy a domain, change DNS, submit a sitemap, or publish `main`.

`npm run content:build` writes canonical URLs, `sitemap.xml` and `robots.txt` from `SITE_ORIGIN` and `SITE_BASE_PATH`. Both default to `https://melbourne-field-guide.pages.dev` and `/`. Set them in the environment before that command when the public address changes. The Pages assembly copies the files that command already wrote. Links inside the pages are relative.

## GitHub Actions secrets and variables

Add these under Settings → Secrets and variables → Actions.

Secrets:

- `CLOUDFLARE_API_TOKEN`. Needs Cloudflare Pages edit, plus R2 object read and write on `melbourne-guide-audio` (`Workers R2 Storage Read` and `Workers R2 Storage Write`, or the bucket item equivalents).
- `CLOUDFLARE_ACCOUNT_ID`. The 32-character account id.
- `ELEVENLABS_API_KEY`. Optional. Set it only when a future edit must record an ElevenLabs language. A normal deploy restores the existing files and does not call ElevenLabs.
- `INWORLD_API_KEY`. Optional in the same way, for an English or Russian text change. Jarrah and Polina stay on Inworld.
- `POSTHOG_KEY` and `POSTHOG_HOST`. Optional, and only together. Each may be an Actions variable or a secret; the variable is used when both exist. `POSTHOG_HOST` is the HTTPS ingest origin with no path. The build step injects them into the guide and the language pages. Leave either one unset and those pages make no analytics requests.

Variables, once `melbourneguide.app` is attached:

- `SITE_ORIGIN` = `https://melbourneguide.app`
- `SITE_BASE_PATH` = `/`

Leave both unset until then. The workflow falls back to `https://melbourne-field-guide.pages.dev` and `/`.

## Attach melbourneguide.app

1. Buy `melbourneguide.app`. This repository does not register it.
2. In the Cloudflare dashboard, open **Workers & Pages → melbourne-field-guide → Custom domains → Set up a custom domain**, and enter `melbourneguide.app`.
3. If the domain’s DNS is on Cloudflare, accept the record it adds. If DNS is elsewhere, create the CNAME Cloudflare shows. Use one hostname as the public address. Pages serves HTTPS for that name.
4. Set the `SITE_ORIGIN` and `SITE_BASE_PATH` variables above, then run the Voice guides workflow. Check that a Russian page’s canonical link is `https://melbourneguide.app/ru/` before telling a search engine about the site.
5. Cloudflare Pages does not use a `CNAME` file in the upload. Do not add one.

## Search engines

Do this after `melbourneguide.app` answers on HTTPS. Nothing here has been submitted.

**Google Search Console.** Add a domain property for `melbourneguide.app`, or a URL-prefix property for `https://melbourneguide.app/`. Verify it with the DNS TXT record Search Console shows. Submit `https://melbourneguide.app/sitemap.xml`. Inspect `https://melbourneguide.app/ru/` and `https://melbourneguide.app/ru/walking-route/`.

### IndexNow and webmaster accounts

After a verified production deployment, the separate **Notify IndexNow** job in **Voice guides** sends an [IndexNow](https://www.indexnow.org/documentation) notification for the public guide. Participating engines include Bing, Yandex, Naver, Seznam and Yep. They share the submission. Google and Baidu use their own channels. No search account is needed for IndexNow notifications.

- The first run submits the recently published pages in the main sitemap. Subsequent runs compare titles, descriptions and main text against the last received batch. They also report added and removed URLs. A release that changes only styling or verification tags sends nothing.
- The public proof file is required at the site root. The script checks its exact content and the live sitemap before submitting. Only canonical melbourneguide.app URLs go to IndexNow. The private R2 object `search/melbourneguide.app/indexnow-v1.json` holds URLs and hashes. Nothing under `audio/` changes.
- In [Actions](https://github.com/bepobepo/Melbourne-guide/actions/workflows/voice-guides.yml), check **Notify IndexNow**. HTTP 200 means received. HTTP 202 means received with key verification pending. Neither guarantees indexing. On HTTP 403 the job waits one minute, rechecks both production files and tries [Yandex](https://yandex.com/indexnow) once. If the job fails, check the key and sitemap on the custom domain. Use **Re-run failed jobs** on the latest main run to retry without redeploying the guide. A failed submission leaves the previous receipt intact. The next deployment retries outstanding changes. Avoid repeated requests after a rate limit.
- For ownership dashboards add `https://melbourneguide.app/`. Select HTML tag verification and paste only the public content value into the corresponding [Actions repository variable](https://github.com/bepobepo/Melbourne-guide/settings/variables/actions). Never put a password or submission API token there. Re-run **Voice guides** on main and click Verify once the tag is live. Keep the variable for future checks.

| Portal | Repository variable | Submission |
| --- | --- | --- |
| [Yandex Webmaster](https://webmaster.yandex.com/) | `YANDEX_VERIFICATION` | In Sitemap files add https://melbourneguide.app/sitemap.xml |
| [Bing Webmaster Tools](https://www.bing.com/webmasters/) | `BING_SITE_VERIFICATION` | Alternatively import the verified Google Search Console property. Check the main sitemap. |
| [Naver Search Advisor](https://searchadvisor.naver.com/) | `NAVER_SITE_VERIFICATION` | Submit the main sitemap for the Korean pages. |
| [Baidu Search Resource Platform](https://ziyuan.baidu.com/) | `BAIDU_SITE_VERIFICATION` | Under 用户中心 → 站点管理 → 添加网站 add the HTTPS root. Choose HTML标签验证. After verification open [普通收录](https://ziyuan.baidu.com/linksubmit/index) and submit https://melbourneguide.app/sitemap-zh.xml if available. |

The Chinese sitemap contains Simplified and Traditional Chinese pages, derived from the main sitemap. If Baidu only offers manual submission, start with the following URLs within the displayed quota.

```text
https://melbourneguide.app/zh-hans/
https://melbourneguide.app/zh-hans/walking-route/
https://melbourneguide.app/zh-hans/melbourne-essentials/
https://melbourneguide.app/zh-hant/
https://melbourneguide.app/zh-hant/walking-route/
```

Google’s own guidance is that its AI answers use the same crawlable text, titles and links as ordinary search. These pages put that text in the HTML. No extra AI file is required, and none of this promises a ranking.

## Update the words

Edit [GUIDE.md](GUIDE.md). That file is the prose for the app, the narration and every language page. Then run `npm run content:build` (or `npm test`, which builds first). Commit `GUIDE.md` and the generated pages. Merging to `main` publishes. The workflow downloads current MP3s from R2, records only tracks whose text changed, uploads those new files back to `audio/<filename>`, and deploys.

Do not paste the same paragraph into a second file. The walking loop in `walking-route.js` is the stop list for both the map page and `/walking-route/`.

## Add a language and its audio

Simplified Chinese (`zh-hans`), Traditional Chinese (`zh-hant`), Japanese (`ja`), Korean (`ko`), Vietnamese (`vi`), Indonesian (`id`), Hindi (`hi`), Spanish (`es`), French (`fr`), German (`de`), Italian (`it`), Hebrew (`he`) and Arabic (`ar`) each have an ElevenLabs voice ID. New recordings use `eleven_v4` and send that language’s `language_code`. The current MP3s are in R2. The player requests a file only after the deploy copies it; a missing file shows “not available yet” and is not fetched. `npm run voice:generate` calls ElevenLabs only when `ELEVENLABS_API_KEY` is set and the text has no matching receipt, so a normal deploy does not spend credit.

Narration size, counted as Unicode characters in the 18 tracks that would be sent (16 places, plus history, plus transport). English is 21,649 and Russian is 22,017; those stay on Inworld. The ElevenLabs languages add up to 238,641 characters:

| Language | Characters |
| --- | ---: |
| Simplified Chinese | 8,487 |
| Traditional Chinese | 8,443 |
| Japanese | 11,721 |
| Korean | 12,664 |
| Vietnamese | 21,182 |
| Indonesian | 23,734 |
| Hindi | 19,619 |
| Spanish | 24,608 |
| French | 25,080 |
| German | 23,803 |
| Italian | 23,803 |
| Hebrew | 17,208 |
| Arabic | 18,289 |

To record one of them:

1. The thirteen languages above already have voice IDs and use `eleven_v4`, which receives `language_code`. Simplified and Traditional Chinese use two different voices. A further language needs its own ElevenLabs voice ID and `languageCode` in `languages.js`. Leave `modelId` unset so the default stays `eleven_v4`. `eleven_multilingual_v2` does not accept `language_code`.
2. Put `ELEVENLABS_API_KEY` in the environment, or in the Actions secret of that name. Run `npm run voice:generate`. Files land in `audio/` as `<id>-<lang>-<revision>.mp3` plus a `.sha256` receipt. Unchanged text is reused and is not sent again. A cold cache bills a new recording for every track in that language. Do not run the command just to see whether the pages build.
3. Run `npm run content:build` afterwards. That refreshes `audio-ready.js`, and the player then requests only the files that exist.
4. English and Russian stay on Inworld (`Jarrah`, `Polina`) unless their text or voice changes. The worker path is Inworld only. An ElevenLabs language is always the static MP3, even when `VOICE_WORKER_URL` is set, and the Pages artifact copies a file only when it exists.
5. A further language still needs a column in `GUIDE.md`, a matching `####` heading on every place, and one object in `languages.js`. The build names the missing field. System fonts already cover Cyrillic, CJK and Devanagari. Hebrew and Arabic use the Noto files shipped with the guide, and the app sets `dir="rtl"` for those languages. Arabic narration uses the ElevenLabs library voice Anas (`R6nda3uM038xEEKi7GFl`).

To unpublish a language, remove it from `languages.js` and delete its generated directory in the same change. Do not leave the directory in the site.

## What stays offline

The installed guide caches the map, the app shell, photos and fonts. It does not cache the landing pages, `sitemap.xml` or `robots.txt`. Those pages are for reading in a browser and for crawlers. Installation still starts from the guide (`index.html` and `manifest.webmanifest`), not from `/ru/`.

## What to measure

Product analytics is optional PostHog. The browser loads it asynchronously, keeps the id in memory only (no cookie and no consent banner), records page views, and does not autocapture clicks or session recordings. Custom events cover language, tab, landmark, audio, near you, currency and outbound links, including calls to action on the language pages. Visitor essentials in Local info are tracked as `local_info:skybus`, `local_info:esim`, `local_info:skydeck` and `local_info:tours`. The support link, when it is published, is `tip_jar`. The service worker does not intercept PostHog. If the script fails to load, the installed guide still works.

The guide has no checkout. The four visitor links in `partners.js` are plain destination URLs. To measure an affiliate offer later, replace that partner’s `url` and set `sponsored` to `true`, then rebuild. A support link is published only when `TIP_JAR_URL` is an https page (a repository variable or secret of that name, passed into the pages build). Leave it unset and neither the Local info line nor the listening banner is rendered. The banner appears after two different audio tracks start in the same visit, and it can be closed for that browser session.

After the domain is verified, use Search Console (and Yandex, if you added it) for impressions and clicks, especially queries in Russian and the URLs `/ru/` and `/ru/walking-route/`. Look again after several weeks; useful data can take longer, and a listing is not guaranteed. Count completed support payments separately from search clicks and from `outbound_link_clicked`. Add a page per landmark only if these pages, or people using the guide, show that it is worth it.

### Walk and offline audio reports

All four events include the route slug in `walk_id`, the active language in `lang` and the route length in `stop_count`. The event payloads use built-in routes and languages. They never include a visitor identifier, GPS coordinates, an error message or a raw URL.

| Event | Trigger | Additional properties |
| --- | --- | --- |
| `walk_started` | The interactive guide opens the first stop on a new walk. A route description, a reload and a link to a later stop do not count. | None |
| `walk_progress` | The visitor reaches a later stop for the first time in this page view. Going back and forward to a previously reached stop does not count again. | `entry_stop` and `stop_number`, both starting at 1 |
| `walk_completed` | The visitor presses Finish at the final stop. This records use of the guide and cannot establish physical attendance. | `entry_stop`, the first stop opened in this page view |
| `audio_download_result` | The download button finishes processing the entire route. Each completed request counts once, including a retry. | `saved_count` includes existing cached recordings. `result` is `success` for all stops, `partial` for some and `failure` for none. |

In PostHog, create an ordered funnel from `walk_started` to `walk_progress` with `stop_number = 2`, then `walk_completed`. Keep `walk_id` constant and filter the last two steps to `entry_stop = 1`. Break down the first step by language or route. Use a separate trend for `audio_download_result` grouped by `result`. A visitor who closes the page during a download may leave no result.

PostHog identity and duplicate suppression stay in memory. A new page, reload or later visit can separate events from the same walk, and an offline browser may miss events. Treat the funnel as an estimate of uninterrupted use. Check resumed activity separately with `entry_stop > 1`.

For a smoke test with PostHog configured, open the English 30-minute walk, advance to stop 2, go back and forward, and finish the walk. Expect one start, progress at 2, 3 and 4, and one completion. On the route description, download all four recordings and confirm one result with `saved_count = 4` when all four are available.

### Sitemap change dates

Production adds UTC main commit dates for new pages and pages with changed titles, descriptions or main text. The regular and Chinese sitemaps use the same dates. Unchanged pages keep their dates. Older pages without verifiable history omit lastmod. On first use, the last accepted IndexNow hashes provide a baseline when available. After comparing the rebuilt sitemap to the live XML, the notification job saves a separate private R2 record at `search/melbourneguide.app/sitemap-dates-v1.json`. If the comparison fails, check the live release and rerun the failed job. Preview builds need no R2 access.
