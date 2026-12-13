# Auckland Live: Cloudflare positions

Positions only. The same-origin endpoint serves a shared Auckland Transport snapshot.
No browser call initiates an AT request or receives the subscription key. Arrivals,
delays and service alerts remain explicitly unavailable until verified separately,
and the page retains its labelled dated sample and static route and stop search.

## What's provisioned

- Worker `assembl-at-positions` on exactly
  `https://lab.assembl.co.nz/api/auckland-positions`. The remaining host stays on
  Pages; no Custom Domain, DNS, Pages binding or site-wide route change is required.
- One SQLite Durable Object, `AtPositionsSnapshot`, and one job every UTC minute.
  The job reserves the minute in durable storage before attempting the fetch; duplicate
  cron delivery and simultaneous readers do not increase upstream calls.
- One documented AT subscription, via the encrypted Worker secret `AT_API_KEY`.
  Use a current key in the authorised account; don't paste it into the repo or a chat.
- Only the latest snapshot is held. The Worker drops old/future/missing vehicle
  timestamps rather than assigning them its own time. No vehicle history is built.
  Latest reports more than 120 seconds old aren't served as fresh. The optional
  eight-second per-edge output cache is not the upstream limiter; the browser
  independently checks provider fix age. HTTP failures are not cached.

[Auckland Transport](https://dev-portal.at.govt.nz/) currently publishes 35,000
calls/week. This Worker attempts at most 10,080/week during continuous operation
(one vehicle-locations request per minute), with no extra retries. Keep room for
other traffic on the same subscription. A 429 opens a pause for 15 minutes or the
provider's longer retry window (up to one day; recheck the account if throttled).
Check current terms and limits before enabling a second feed. The existing
`supabase/functions/at-live` adapter and the stop timetable are not part of this release.

## Deployment gate (not an automated Pages deploy)

1. Confirm the Cloudflare account owns the proxied `lab.assembl.co.nz` hostname,
   has no conflicting exact route, and has access to Workers and SQLite Durable
   Objects. If the host is not proxied, stop instead of editing its DNS.
2. From the repo root, run the tests below. Use an authorised Cloudflare login with
   Wrangler, then deploy this Worker with
   `wrangler deploy --config workers/auckland-transit/wrangler.toml`.
   Set `AT_API_KEY` through **Workers & Pages → assembl-at-positions →
   Settings → Variables and Secrets** (type **Secret**) or through the interactive
   `wrangler secret put AT_API_KEY --config workers/auckland-transit/wrangler.toml`
   prompt. Only one production poller should use the intended budget.
3. Verify the public endpoint during actual bus and ferry service before rolling out
   the app switch. Read it with **no query or trailing slash**. A missing key,
   no fresh fixes, or a delayed trigger should return a safe 503, not a fake
   successful response. Confirm actual fresh positions for at least one bus and
   ferry using the static GTFS route IDs to determine the modes, then verify
   timestamp progression across at least two samples (roughly one minute apart).
   Do not infer mode from the vehicle ID or assume a ferry is in service.
4. Merge/publish the scoped tested Pages change using the existing release process,
   then confirm the production HTML points at `app.js?v=cloudflare-positions1`.
   In a normal JS browser at `/auckland/live/` (no sample flag), verify live
   positions, search, the waterfront start, a selected stop with clear
   no-live-arrivals wording, and no old Supabase requests. In a separate browser
   context, verify `?sample=1` clearly identifies dated data. Verify at least one
   bus and ferry appear and have advancing AT fix times; don't claim phone or
   feed behaviour based only on status 200 or a preview fixture.

**Rollback.** Revert only the Pages cutover commit if necessary. The previous
build falls back to its labelled sample if Supabase remains unavailable. Disable
the new Worker's cron to stop AT usage and remove only the exact Worker route;
don't change DNS or delete any other Supabase app/worker/storage. A replacement
that isn't commissioned yet should not be reported as live.

## Local checks

```sh
node --test tests/live/auckland-*.test.mjs
wrangler deploy --dry-run --outdir /tmp/assembl-at-build \
  --config workers/auckland-transit/wrangler.toml
```

The tests use fixtures and do not need a credential. The production endpoint is
scoped to the Lab custom domain: a Pages preview on a different hostname won't
implicitly call AT or a production Worker. Use fixtures in a local preview.

Sources: [AT realtime API](https://dev-portal.at.govt.nz/realtime-api),
[GTFS realtime reference](https://gtfs.org/documentation/realtime/reference/),
[Cloudflare Workers routes](https://developers.cloudflare.com/workers/configuration/routing/routes/),
[cron triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) and
[SQLite Durable Object storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).
