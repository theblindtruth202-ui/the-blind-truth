# The Blind Truth weekly publishing checklist

The owner approved automatic weekly publishing on Sundays at 9:00 AM Eastern. This workflow is limited to this repository. Never announce successful publication until the production website shows the new edition.

## Seven mandatory checkpoints

1. **Separate permanent code and news.** Read the latest `main` branch and current `edition.json` SHA. For a routine edition, change **only `edition.json`**. Do not rewrite `index.html`, `newsroom.js`, author page, CSS, visitor counter, permanent Case Files, merch, newsletter, or TikTok links.
2. **Standardized article template.** Prepare the structured JSON described below, with unique IDs, correct dates, categories, evidence status, original summaries, article paragraphs, explicit verdicts and article-specific HTTPS sources. Keep all nine sections populated: Breaking (US/world/developing), Trending, Sports, Hip-Hop/Music, Gossip & Rumors, Entertainment, Gaming, Claims, Fact Checks.
3. **Verify fresh reporting and sports.** Find credible dated sources during the preceding seven days. Include major U.S./world developments and relevant gritty music/celebrity reporting; attribute lawsuits, disagreements, rumors and developing claims. Use official league or team sources to confirm every final score, teams, key game highlight and top performers. Never publish an uncorroborated claim as a fact. Use independent corroboration for serious allegations where possible. Remove insufficiently supported articles, rather than inventing information.
4. **Apply 14-day rotation.** Keep stories at most 14 calendar days old, inclusive, based on substantive last update in America/New_York. No blanket ongoing exemption. Keep only genuinely current stories; do not redatestamp old reporting. Future dates are invalid. At least one article per section and the lead and feature must be from the preceding seven days. Permanent Case Files are not part of the JSON and do not expire.
5. **Test and publish.** Validate the entire candidate JSON (see below), confirm links, evidence labels, scores, uniqueness, all sections, lead/feature, expiry, permanent files unchanged, and diff. Re-read the current SHA immediately before writing; do not overwrite concurrent changes. Commit only the validated `edition.json` to `main` using the current SHA, with a dated message. Read back and compare exact content. If a gate fails, correct it before publishing. If it cannot be corrected, preserve the current live edition and explain the blocker. No unlicensed images.
6. **Maintain the simplified automation.** Follow this checklist every run, not a full HTML rewrite. Do not modify the schedule or repository settings. Do not stop after merely researching or drafting an editorial brief. Proceed through validation, commit and deployment unless a real blocker prevents authorized publication. Record all seven checkpoint results in the weekly report.
7. **Verify production.** Check Cloudflare Workers production deployment for the commit where available and directly inspect the official public site at https://theblindtruth.news/ for the expected week/date and at least the main story, one sports result and one gossip headline; inspect the JSON served by the live site if feasible. Report separately whether committed and deployed, with exact commit link, live URL, counts, and any remaining verification limitation. If Cloudflare deployment or custom-domain propagation is pending, report it accurately instead of claiming success.

## Edition structure

`edition.json` is plain UTF-8 JSON (not JavaScript), schemaVersion 1:

- Top level: `schemaVersion: 1`, `editionDate: "YYYY-MM-DD"`, `lead` and `feature` (distinct article IDs), and `articles` array.
- Each article: `id` (lowercase slug), `date` (source or substantive update date), `sections` array (valid section IDs), `category`, `title`, `status`, `summary`, `body` array of original paragraphs, `verdict`, and `sources` array of objects with `name` and exact `url`. Multiple section IDs intentionally cross-list one article and one dialog.
- Statuses: VERIFIED, REPORTED, DEVELOPING, ALLEGED, UNCONFIRMED, FALSE, MISLEADING, DISPUTED, ESTIMATE.
- Completed game recaps: include `sports` in `sections` and additionally include `score: {away, awayPoints, home, homePoints, result}` with numeric final points and result FINAL, FINAL/OT, FINAL/2OT or FINAL/SO. Set status VERIFIED; put highlights/performers in summary and body.
- Off-court sports headlines: for major verified or developing sponsorships, sneaker industry, player trades/signings, injuries, retirements, suspensions, league decisions, lawsuits, and other significant developments that are not game results, set the optional field `sportsType: "news"` and use `breaking` and/or `trending` (or another appropriate existing section) in `sections`; **do not** include `sports` in `sections` or add a score. The renderer automatically cross-lists these in Sports. This backward-compatible format keeps older cached homepage scripts working. A completed game result still requires the complete verified score and highlights.
- Use plain text, not embedded HTML. The renderer uses text nodes and HTTPS links.
- Use exact source URLs, not publisher homepages or invented links. Sources whose browser access is blocked by a publisher or search service should be reported as such, not represented as independently click-tested.

## Local validation

Run from this repository with Node 18+:

```sh
node --check newsroom.js
node newsroom-check.cjs YYYY-MM-DD
```

Use the actual Eastern publication date. The validator checks structure, freshness, coverage, links, scores, article rendering, dialog controls and rotation boundaries, plus the permanent anchors. It uses a simulated DOM; it does not replace human editorial verification or an actual browser/deployment check.

If scheduled execution lacks a shell, use the available code execution tool to parse and validate the JSON against the same rules and read back the commit. Do not require a full browser or shell for ordinary data-only validation; clearly identify which checks could not execute in the report.

The permanent shell uses JavaScript to load `edition.json` with no-store caching. Stable static SEO metadata remains branded for crawlers; the browser title and description update from the lead. Case Files and the newsletter remain static and independent of loading the edition.


## Independent viral feed (December 21, 2026)
The homepage now has TBT Viral — Behind the Clip. Its separate `viral.json` and `viral.js` are managed by the hourly viral automation; see `VIRAL.md`. Case Files remain available at `case-files.html`. Routine weekly and breaking updates still write only `edition.json`; leave the viral feed and archive unchanged.
