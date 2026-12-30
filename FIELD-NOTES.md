# Publishing Melbourne field notes

Edit `content/field-notes.mjs` and add the newest article first. Keep drafts and personal recordings outside this public repository. The build renders every listed article.

- Pick a permanent lowercase slug with hyphens, a descriptive title, a one-sentence summary in `description`, a category, an introduction in `intro` and a cover image ID from `assets/photos.json`.
- Write each section as a title and an array of plain-text paragraphs. The renderer escapes HTML. A section can include a `stop` ID from `walks.js` to link to a landmark.
- For a route walkthrough, set `route` to a route key and cover each stop in order. Omit `route` for personal essays.
- Only add an `author` name after the person has approved the wording and byline. Verify quotations and firsthand claims with them. Check rights and consent before publishing photos. The default attribution is Melbourne Field Guide.
- Run `SITE_ORIGIN=https://melbourneguide.app npm test`, then inspect `/field-notes/` and the article in a local preview with `SITE_ORIGIN=https://melbourneguide.app npm run dev`.
- Commit the source, generated HTML and sitemap together. Remove old generated folders if retiring an article and arrange a redirect for any published URL.

The first walk uses the route order, distance and time from `walks.js` and the Flinders Street Station, Federation Square, Hosier Lane and St Paul’s Cathedral entries in `GUIDE.md`. Timing is an estimate. The article offers suggested observations and activities and makes no claim of a personal visit.
