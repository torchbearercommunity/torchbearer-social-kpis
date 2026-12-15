---
name: collect-kpis
description: Weekly collection of Torchbearer Community social media KPIs — API pass, then browser pass in Kevin's logged-in Chrome, then validate, build, push to GitHub Pages, and post a Discord summary. Use when asked to collect/gather/update the social KPIs, run the weekly numbers, or retry a partial week.
---

# Weekly KPI collection — runbook

Work in `C:\Users\kevin\Programming\TBCsocialMediaKPIsClaude`. Read `CLAUDE.md`
and `docs/collection-guide.md` first; the guide has every URL, field name, and UI
quirk. **This usually runs unattended** — nobody is watching and nobody can answer
a question mid-run, so make reasonable decisions, never block on input, and put
anything that needs Kevin into the final Discord summary instead.

## 0. Preflight

```
git pull --rebase
node scripts/preflight.mjs
```
Pull first: the GitHub Actions job (`.github/workflows/weekly-api.yml`) commits the
API platforms early every Monday, so the week usually exists already and preflight
reports RETRY with the browser-only metrics left to fill.
It prints the reporting week (`<start>`) and the mode:
- **NEW** — collect everything.
- **RETRY** — the week exists with nulls (Tuesday after a bad Monday, or a rerun).
  Collect **only** the listed null metrics; leave existing values alone.
- **DONE** — post `--status ok "Week <start> already fully collected"` via
  `scripts/notify.mjs` and stop.
If preflight exits non-zero (data file invalid), post `--status fail` with its
output and stop — do not touch the data file.

## 1. API pass (no browser)

```
node scripts/fetch-api.mjs --week <start> --apply
```
Skip this step when the GitHub job already ran for the week (the week exists and
Bluesky is filled). Bluesky always works; YouTube/Facebook/Instagram/Threads are
collected here too whenever their credentials are in `.env`. Note `stillNeedBrowser` from its output —
that is the browser to-do list.

## 2. Browser pass

1. Load the claude-in-chrome tools (ToolSearch `select:` the core set, plus
   `list_connected_browsers`, `select_browser`). Browsers are chosen by
   **deviceId**, not name (the extension cannot rename them):
   - TBC profile `f869c2a9-d0fa-47a9-93eb-9f36ac4abfab`: instagram, substack,
     x, youtube, threads.
   - Kevin's personal profile `6f74ec9d-ec80-44b7-b0da-64fb931a8ddf`:
     linkedin, facebook.

   Call `list_connected_browsers` first. **If either ID is not listed**, that
   profile's Chrome window is closed or its extension is asleep; after a PC
   restart both are missing. The IDs themselves have not changed, and another
   browser in the list is not the missing profile (on 2026-12-15 an unknown third
   browser was listed, signed in as @kevinlotto). Open only the missing
   profile's window by running the one line that matches; the script also waits
   15 seconds for the extension:
   ```
   node scripts/open-chrome-profile.mjs tbc            # the TBC ID is missing
   node scripts/open-chrome-profile.mjs personal       # the personal ID is missing
   node scripts/open-chrome-profile.mjs tbc personal   # both are missing
   ```
   Then list again. A profile still missing: collect the other profile's
   platforms first and list once more afterwards. Missing even then: put its
   platforms on the `blocked` list (TBC: instagram, substack, x, youtube,
   threads; personal: linkedin, facebook) and tell Kevin in the Discord summary
   that its Chrome window would not connect. Whenever this step ran, say so in
   the summary, and whether it worked.

   `select_browser` the TBC one first (never AskUserQuestion), then
   `tabs_context_mcp` with `createIfEmpty`, and confirm
   `x.com/i/account_analytics` shows @JoinTorchbearer. A browser with a
   different ID counts as the TBC profile only if that check passes in it (an
   extension reinstall would give a new ID); put the new ID in the Discord
   summary. Switch with `select_browser` for the personal group; tab IDs do not
   carry across browsers.
2. **Site-access probe**: `navigate` to each domain still needed. Any
   "Navigation to this domain is not allowed", or an approval prompt that times
   out with nobody there → add that platform to a `blocked` list and skip it
   (tell Kevin to approve the domain in that profile). If *every* platform is blocked, go straight to step 4 with
   status `fail`.
3. Collect in this order, recording each platform immediately with
   `node scripts/add-week.mjs <start> platform.metric=value …` before moving on:
   **instagram, substack** (irrecoverable — always first), then **x, linkedin,
   youtube, facebook**, then **threads, tiktok**. Skip metrics the API pass
   already filled. Apply the rules in the collection guide; anything unreadable is
   `null`, never a guess. Where the page shows them, also record the optional
   `posts`, `linkClicks`, and `watchHours` (see the collection guide). Cap effort per platform at roughly a dozen tool calls —
   if a page will not cooperate, null it, note why, move on.
4. Close the tabs you opened (`tabs_close_mcp`).

## 3. Validate, build, publish

```
node scripts/validate.mjs && node scripts/build.mjs
git add data/kpi-history.json data/summary.json index.html
git commit -m "KPIs for week of <start>"
git pull --rebase && git push
```
Also commit any edits you made to `docs/collection-guide.md`. If nothing at all
was collected, skip the commit. Only push what validates.

## 4. Discord summary — always, even on failure

Compose a summary and send it with `node scripts/notify.mjs --status <ok|warn|fail> "<text>"`:
- `ok` when every platform has its core metrics; `warn` when anything is null;
  `fail` when nothing was collected or preflight failed.
- Include: per-platform followers with week-over-week change and the week's
  main engagement number; any **derived** values; the `blocked` domains (tell
  Kevin to allow them in the extension's site access); and a **fill-in list** of
  exactly what is missing, as ready-to-run commands, e.g.
  `node scripts/add-week.mjs <start> substack.subscribers=… substack.views=…`.
- End with the dashboard URL: https://torchbearercommunity.github.io/torchbearer-social-kpis/

Then finish with the same summary as your final message.

## Maintenance

If you find a better URL, a renamed metric, or a new quirk, fix
`docs/collection-guide.md` in the same run. Never edit `index.html` by hand.
