# Weekly KPI collection guide

The reference for *where each number comes from*. The step-by-step runbook is
`.claude/skills/collect-kpis/SKILL.md`; API setup is `docs/api-setup.md`.

## The week

Weeks run **Monday–Sunday**. The reporting week is the most recent completed
one; `node scripts/preflight.mjs` prints it and says whether it is new, partially
collected (retry — fill nulls only), or done.

## Priority order — this matters

1. **Instagram** and **Substack** first. Their analytics expose only rolling
   windows (last 7/30/90 days), so a week that is not captured within a day or
   two of ending is gone forever. Everything else can be backfilled later with a
   custom date range.
2. Then X, LinkedIn, YouTube, Facebook.
3. Then Threads. Bluesky is API-only and never needs the browser.

Record each platform as soon as it is collected (`node scripts/add-week.mjs …`)
so a crash halfway through keeps what was already gathered.

## Two browsers, not one

The accounts live in two Chrome profiles, and a run needs both connected:

- **TBC profile** (signed in as the TBC accounts): X, YouTube Studio, Substack,
  Instagram, Threads.
- **Kevin's personal profile**: LinkedIn and Facebook. Those are pages administered
  from his personal logins, so the TBC profile cannot open their analytics.

The extension has no rename setting, so the browsers list as "Browser 1" and
"Browser 2" and are picked by deviceId (recorded 2026-11-17):

| Profile | deviceId | Listed as |
|---|---|---|
| TBC | `f869c2a9-d0fa-47a9-93eb-9f36ac4abfab` | Browser 1 |
| Kevin personal | `6f74ec9d-ec80-44b7-b0da-64fb931a8ddf` | Browser 2 |

Pick the browser with `select_browser` before each group. The quickest check that
you are in the right one: `x.com/i/account_analytics` shows @JoinTorchbearer.
The personal profile is signed in to Substack as Kevin and gets "this page is
private" on the TBC dashboard. Each profile approves sites separately; a site
that was never approved raises a prompt that blocks unattended runs.
TBC has no TikTok account; it was dropped from the dashboard in November 2026.

A third browser can be listed. On 2026-12-15 it was
`73ac6a8d-8834-4aef-8053-8421ca5e1807`: a Chrome signed in to the same Claude
account that is not one of this computer's Chrome profiles (no `onThisComputer`
flag, X signed in as @kevinlotto, Substack signed out). It is not the TBC profile;
do not collect from it. When `f869c2a9…` is missing from the list, the TBC
profile's extension is simply not connected: that day it came back under the same
ID three seconds after the TBC Chrome window became active. The IDs themselves
have not changed since November.

`node scripts/open-chrome-profile.mjs tbc` opens a Chrome window on the TBC
profile (folder `Profile 7`, display name TBC) for that case, and
`… personal` does the same for Kevin's profile (folder `Default`, display name
Kevin Personal); name both after a PC restart, when neither is open. The runbook
calls it when an ID is missing. An idle profile can also drop off the list for a
few minutes while its window is open: on 2026-12-15 all three browsers lost the
connection at 16:44 UTC, the two in use were back within seconds, and the idle TBC
one returned by itself at 16:49 (and again at 17:11 after another idle spell). The
extension's background worker wakes on tab and window events, so a new window
should bring it back. Checked that day: the script opens each profile's window in
a running Chrome; with Chrome closed (tried on a throwaway data folder) one Chrome
starts, takes both profiles, and outlives the script. Not yet checked: a reconnect
from a disconnected state, because both profiles were connected during the tests.
Update this paragraph the first time the step runs for real.

## Catching up after missed weeks (methods proven on 2026-11-12)

Each of these returns daily numbers for a long range in one page load, so ten
missed weeks cost about the same as one. Sum the days Monday to Sunday.

- **X**: on Account overview pick 3M, then the download icon. The CSV is built in
  the page: wrap `URL.createObjectURL` first to keep the Blob, then read its text
  (no need to open the Downloads folder). Making
  `HTMLAnchorElement.prototype.click` a no-op for anchors that carry a `download`
  attribute first keeps the file from being saved at all. Summing the daily rows
  Monday to Sunday reproduces the week's overview cards (checked against the
  recorded week of Nov 30, 2026), so the date picker is not needed for impressions,
  engagements or profile visits. Columns include Impressions,
  Engagements, Profile visits, New follows, Unfollows. "Create Post" is not the
  number of posts published. New follows minus unfollows does not reconcile with
  the follower total (off by 7 over ten weeks), so past follower totals stay null.
- **YouTube**: advanced mode with `dimension=DAY` lists one row per day, 50 rows
  per page (use two ranges for more). Studio counts days in Pacific time and the
  end of `time_period` is exclusive, so for a last day D pass midnight Central of
  D+2. Daily "Subscribers" is the net change and reconciles exactly with the
  current total, so past subscriber totals can be rebuilt from it. Weekly CTR is
  the impression-weighted mean of the daily CTRs; watch hours are summed.
- **LinkedIn**: set the range to Last 90 days. The chart is Highcharts:
  `Highcharts.charts[0].series[0].data` holds one point per day for the metric
  chosen in the dropdown (Impressions, Clicks, Reactions, Comments, Reposts).
  Members reached: for Nov 9–15, 2026 the custom-range total (53) equalled
  the sum of the seven daily points, so summing days appears to work; it was
  previously assumed not to, so check against a custom-range total when
  backfilling (it held again on 2026-12-15: 547 for Nov 16–22 and 84 for Nov 23–29).
  The Followers tab charts new followers only, which does not rebuild totals.
- **Substack**: `/api/v1/publish-dashboard/summary-v2?range=N` (fetched from the
  dashboard page while signed in) returns `totalSubscribersStart`, the subscriber
  total N days ago. That gives every past week's total; it matched the recorded
  232 for Aug 9 exactly. `/publish/posts/published` lists each post's date, views
  and open rate for the per-post `views`, `openRate` and `posts` fields.
- **Facebook**: the insights results page reaches back about a month (30 days on
  2026-12-15, 28 before), so a missed week has to be read within about three weeks
  of its Sunday.
- **Instagram**: nothing weekly is recoverable. Record the follower total.
- **Threads**: now at `threads.com`; the extension may refuse page scripts there,
  so read the follower count from a screenshot of the profile. Insights accept a
  custom range (see the Threads section), so a past week's `views` and
  `interactions` can still be read.

## Browser prerequisites

Collection uses Kevin's real Chrome via the claude-in-chrome tools, in the two
profiles described above.

The extension only navigates domains Kevin has allowed in its site-access settings
(Claude toolbar icon → site access). Required: `x.com`, `linkedin.com`,
`studio.youtube.com` + `youtube.com`, `business.facebook.com`, `instagram.com`,
`substack.com` + `torchbearercommunity.substack.com`, `threads.com`, and `facebook.com`. A `navigate` that returns **"Navigation to this domain is not allowed"**
is a configuration problem: record it, report it in the summary, never guess the
numbers. As of 2026-09-01 only `x.com` was allowed.

Screenshots via CDP often time out for a few seconds right after a click on heavy
SPAs (LinkedIn, Meta, Substack) — wait and retry, or prefer `get_page_text`.

## Rules

- "Total" metrics (followers, subscribers) are the current total at collection
  time; everything else is the week's count.
- Record exactly what the platform reports. A metric that cannot be read is
  `null` — never estimated, never last week's value.
- Engagement rate: the platform's own figure if shown, else engagements ÷
  impressions × 100 to 1 decimal.
- Sanity-check against last week: totals rarely drop more than a few percent; a
  10× jump means re-read the page.
- A follower count reconstructed from "today's total minus reported daily
  changes" is acceptable for backfill only, and must be called out as derived.

## Three numbers added in v2.1, on every platform that shows them

- `posts`: how many posts (or videos) TBC published that week. It is the one input
  the team controls, and it turns every other number into a per-post figure. Count
  original posts and quote posts; leave out replies and plain reposts.
- `linkClicks`: X, LinkedIn, Facebook. Clicks on links in posts: the step from
  attention to the website, the DIP, or a sign-up.
- `watchHours`: YouTube only. Watch time for the week, in hours to one decimal.

These are optional. A week without them is still a complete week; `preflight` only
asks for metrics a week already lists as `null`.

## Platforms → `data/kpi-history.json` fields

### x — @JoinTorchbearer (browser)
`https://x.com/i/account_analytics`. Calendar icon next to the 7D/2W presets →
pick Monday then Sunday → Escape. Cards: Verified followers *A / B* (B = total
followers), Impressions, Engagement rate, Engagements, Profile visits. Page-text
extraction misses the card numbers — read them from a screenshot.
`posts` and `linkClicks`: open
`https://x.com/i/account_analytics/content?type=posts&sort=date&dir=desc&days=14`
(the "Posts" filter excludes replies but keeps quote posts), wrap
`URL.createObjectURL`, click the download icon, and read the per-post CSV: sum the
`URL Clicks` column of the rows dated Mon–Sun for `linkClicks`. For `posts`, count
the entries dated Mon–Sun in the on-page Posts list, not the CSV rows: the export
ignores the filter and includes replies (checked 2026-12-15: Nov 16 to Dec 7 held
8 entries on the Posts list, 7 on the `type=replies` list, and 15 CSV rows).
Fields: `followers`, `verifiedFollowers`, `impressions`, `engagements`,
`engagementRate`, `profileVisits`, `linkClicks`, `posts`. Historical follower
counts are not shown, so backfilled weeks leave `followers` null.

### instagram — Torchbearer Community (browser, or Meta API)
`instagram.com/accounts/insights/?timeframe=7` opens Account insights on **Last 7
days** (the page defaults to 30 days; no custom ranges exist and the menu shows no
dates). Views, Viewers → `reach`, Interactions, Profile visits, Followers.
Fields: `followers`, `views`, `reach`, `interactions`, `profileVisits`,
`reachToInteractionRate` (= interactions ÷ reach × 100). Instagram is **not**
linked in the Meta Business Suite this org uses; use instagram.com directly.

### substack — torchbearercommunity.substack.com (browser only; no API)
`…/publish/stats`. Subscribers and followers from the Home overview. The Traffic
tab's custom date range fails to load ("Failed to load") every time — take
`views` as the sum of the week's posts' views from Stats → Posts, and
`uniqueVisitors` from the default 30-day Traffic view only if it can be isolated
to the week (else null). Substack has no weekly open rate; `openRate` is the
average of the week's posts' per-post engagement-rate column (Kevin's decision,
2026-07-02). Check before relying on that wording: every week recorded from
September to December 2026 holds the posts' **open rate** (`stats.open_rate` × 100,
for example 32.8 for the week of Dec 7), not the engagement rate, and the series
only stays comparable if new weeks do the same. Fast path from the stats page: `summary-v2?range=2` →
`totalSubscribersEnd` is the current total, and
`/api/v1/post_management/published?offset=0&limit=8&order_by=post_date&order_direction=desc`
lists posts with `stats.views` and `stats.engagement_rate`. A week with no post
records `posts=0`, `views=0`. The Home page no longer shows a followers count.
Substack is signed in as TBC only in the TBC profile; Kevin's personal profile
gets "this page is private". Fields: `followers`, `subscribers`, `views`, `uniqueVisitors`,
`subscriberConversionRate`, `openRate`.

### linkedin — company id 109655987 (browser)
`https://www.linkedin.com/company/109655987/admin/analytics/updates/` → date
dropdown → **Custom** → type Start/End into the inputs → Update. Highlights give
impressions, reactions, comments, reposts; the Metrics dropdown gives Members
reached and Clicks. `engagements` = reactions + comments + reposts + clicks;
`engagementRate` = engagements ÷ impressions × 100. Followers from the sidebar
(current only). Fields: `followers`, `membersReached`, `impressions`,
`engagements`, `engagementRate`, `linkClicks` (the Clicks metric), `posts`.
When moving the custom range to a later week, type the End date first, and press
Tab after each date so the field commits.
`posts`: the **Content engagement** table lower on the same page has its own Time
range control (it filters by the date a post was created; set it to the week).
Count only the rows that show numbers. A row whose metric cells are all "-" is
another account's post that the page reposted, whatever its Post type says (the
column shows the original's media type; "Repost" appears on only some of them):
LinkedIn shows analytics only for posts the page itself started. Checked
2026-12-15 against the Page posts feed (`…/admin/page-posts/published/`), where
every "-" row carries "Torchbearer Community reposted this".

### youtube — channel UCo1kAWa39iW5DPIHk__qvXQ (browser, or API for subscribers)
Studio → Insights → **Advanced mode**. Since Studio renamed Analytics to
"Insights" (Nov 2026) the old `analytics/tab-overview/…/explore` URLs show
"Oops, something went wrong". The working URL (verified 2026-11-17):

```
https://studio.youtube.com/channel/UCo1kAWa39iW5DPIHk__qvXQ/analytics/hub_overview/explore?entity_type=CHANNEL&entity_id=UCo1kAWa39iW5DPIHk__qvXQ&time_period=<startMs>%2C<endMs>&explore_type=TABLE_AND_CHART&metrics_computation_type=DELTA&metric=EXTERNAL_VIEWS&granularity=DAY&t_metrics=RATINGS_LIKES&t_metrics=COMMENTS&t_metrics=SHARINGS&t_metrics=EXTERNAL_VIEWS&t_metrics=VIDEO_THUMBNAIL_IMPRESSIONS&t_metrics=VIDEO_THUMBNAIL_IMPRESSIONS_VTR&t_metrics=EXTERNAL_WATCH_TIME&t_metrics=SUBSCRIBERS_NET_CHANGE&dimension=DAY&o_column=DAY&o_direction=ANALYTICS_ORDER_DIRECTION_ASC
```

Studio counts days in Pacific time, so for a Mon–Sun week pass **midnight
Central of Tuesday** as start and **midnight Central of the following Tuesday**
as end (Nov 9–15, 2026 = `1794290400000%2C1794895200000`; compute with
`node -e "console.log(Date.parse('2026-11-10T00:00:00-06:00'))"`, `-05:00` in
summer). Check that the date control reads the exact week. The table renders in
an overlay that page-text extraction misses; read the **Total** row from a
screenshot (scroll right for watch time and subscribers). Columns: Likes,
Comments added, Shares, Views, Thumbnail impressions, Thumbnail CTR, Watch time,
Subscribers. Fields: `subscribers` (current), `views`, `impressions`,
`likes`, `comments`, `engagements` (= likes + comments + shares), `impressionsCtr`,
`watchHours`, `posts` (videos and Shorts published in the week). Current
subscribers are on the Studio dashboard card; for `posts`, count rows by date on
`…/videos/upload` and `…/videos/short`.

### facebook — Torchbearer Community page (browser, or Meta API)
The Business Suite date picker ignores automated clicks. Use
`https://business.facebook.com/latest/insights/results?asset_id=947794068426173`
— its page text exposes **daily value arrays with epoch-second timestamps** for
views, viewers, content interactions, link clicks, visits, and follows over the
last 28 to 30 days; sum the seven days of the week. Current followers from the page
itself (`facebook.com/profile.php?id=61587232704207`). For `posts`, count rows by
Date published on
`https://business.facebook.com/latest/posts/published_posts?asset_id=947794068426173`.
Fields: `followers`,
`views`, `viewers`, `engagements` (content interactions), `viewsCtr`
(= link clicks ÷ views × 100), `linkClicks`, `posts`.

### threads — @torchbearercommunity (browser, or Threads API)
`https://www.threads.com/insights?start_date=<Monday>&end_date=<Sunday>` opens
Insights on the exact week (verified 2026-12-15; the range menu also offers Custom).
The Summary cards give Views, Viewers, Net followers and Interactions, and page
text reads them. Insights are no longer gated at 100 followers: they showed with
18. There is no profile-visits figure, so `profileVisits` stays unrecorded.
`followers` comes from the profile header at `threads.com/@torchbearercommunity`.
Fields: `followers`, `views`, `interactions`, `profileVisits`.

### bluesky — jointorchbearer.bsky.social (API only)
The Monday GitHub Actions job collects it from the public API (no credentials);
`node scripts/fetch-api.mjs --week <start> --apply` does the same by hand. Fields:
`followers`, `engagements` (likes + reposts + replies + quotes on TBC's own posts
from the week; posts by others that TBC reposted are not counted), `posts`. No
browser step. Past weeks can be backfilled for `engagements` and `posts`; the
follower total cannot, so a backfill leaves it alone.

## Recording

```
node scripts/add-week.mjs 2026-09-01 instagram.followers=140 instagram.reach=310 instagram.interactions=28
node scripts/add-week.mjs 2026-09-01 substack.subscribers=241 substack.views=305 substack.openRate=null
```
Creates the week if needed, patches only the given metrics, validates, rebuilds
`index.html`. Then `git add data/kpi-history.json index.html`, commit
`KPIs for week of <start>`, push — GitHub Pages republishes within a minute.

## Maintenance

When you discover a better URL, a renamed metric, or a UI quirk, update this
file in the same commit so the next run is smoother.
