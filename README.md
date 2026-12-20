# sleepcast-player

A sleep podcast player. Add your own feeds, it shuffles episodes, and a sleep
timer stops the audio. No account and no database: everything you add lives
in your browser's `localStorage`. The only server code is a small Worker
that fetches feeds, searches podcast directories and writes the iOS app's
morning note (`worker/`).

This is the player from [sleepcast.pro](https://sleepcast.pro), and its
canonical home; sleepcast.pro consumes it as a submodule. It can be
self-hosted and modified. MIT.

```bash
npm install
npm run dev        # http://localhost:4321
```

Node 22+ required (Astro 6). No env vars are needed to run it. Imports are
relative on purpose, with no `@/` alias: mounted inside sleepcast.pro, an
alias would resolve against the host app's `src/`.

## Why it works this way

The design premise is that **a podcast app is the wrong shape for falling
asleep**. A normal player asks you to choose an episode, shows you what's next,
and keeps a queue you feel obliged to manage. At 1am each of those is a small
decision, and decisions are the thing keeping you awake.

So:

- **No next-up.** You never see what's coming, because knowing invites waiting.
- **Shuffle, not a queue.** Episodes are picked from your feeds with a bias
  against ones you've already heard (`src/lib/plays.ts`). Opt in to "Favour
  what puts me under" and it also leans toward shows you've fallen asleep to
  and away from ones you skip, never ruling one out (`shuffleWeights` in
  `src/lib/rest/sleepscore.ts`). "Never again" in the player takes an
  episode out for good; Settings → Hidden episodes brings it back.
- **A timer, and little else to set.** 25, 45, 75 or 110 minutes, One
  episode, or All night (`src/lib/timer-presets.ts`). With Learn my timer
  on, five timed nights are enough for Sleepcast to set it from how long
  you take to fall asleep (`src/lib/rest/learned-timer.ts`).
- **It resumes the night, not the episode.** Fall asleep 20 minutes into a
  90-minute episode and the app remembers where you went under, so the next
  night doesn't restart the same thing from 0:00 (`src/lib/positions.ts`).
  A night also survives a full reload: `store.saveLive` keeps a snapshot,
  and the Sleep screen offers to keep going.
- **Playback that behaves on a locked phone.** The lock screen shows the
  night and its controls (`src/lib/lock-screen.ts`). A pause is kept when
  you skip to the next episode, the player says when it is loading rather
  than looking stuck, and a track that never starts is skipped
  (`src/lib/media/transport.ts`). Playback speed is remembered per show
  (`src/lib/speed.ts`).
- **Nothing downloads unless you ask.** Settings → Keep playing without
  internet (off by default) downloads tonight's episode and the one picked
  to follow it whole into the browser's cache, on any connection, and the
  service worker plays them from there (`src/lib/offline-audio.ts`,
  `public/sw.js`). A show page's Keep the latest 3 / 5 / 10, and Save to
  this device on an episode, keep episodes ahead of any night
  (`src/lib/keep-latest.ts`). Episodes over 250 MB (twelve-hour sound
  machines) stream instead.
- **Find any podcast, and a short list to start from.** Podcasts → Find a
  podcast searches Apple's directory through the worker (`worker/search.ts`:
  the typed words go to Apple from Cloudflare, not from you, and aren't
  logged; when Apple is busy, the same words go to Podcast Index instead,
  signed with the `PODCASTINDEX_KEY` / `PODCASTINDEX_SECRET` worker
  secrets, and its artwork links are signed with the `ART_KEY` secret so
  `/api/art` fetches only images a search handed out). More sleep podcasts
  offers shows picked by hand and checked for long episodes, recent
  activity and audio that can be saved offline (`src/lib/catalog.ts`, which
  records the checks). A directory search mostly turns up generated loops
  and ten-minute clips.
- **Your history is yours to carry.** Settings → Your data → Back up saves
  one JSON file with the feeds, settings, play ledger and every night the
  rest engine has logged, and restores it on another browser
  (`src/lib/backup.ts`); shows also export and import as OPML. On an
  iPhone the file goes through the share sheet (`src/lib/download.ts`).
  Nothing else keeps a copy, so this is the only way it survives a cleared
  browser or a new phone. Sleepcast asks the browser to keep its storage
  once there's a night in it (`src/lib/keep.ts`).

## The first visit, and the daily guide

A first visit goes through a few screens instead of a banner
(`src/components/Onboarding.tsx`): a welcome, an age question (Sleepcast
isn't for under-13s; only "old enough" or "too young" is kept, never the
date, `src/lib/age.ts`), a few shows to start with, the analytics choice,
and the offer of a daily guide.

The guide is ten short cards, one on the Sleep screen each day the app is
opened, alternating a tip on Sleepcast with one on sleep
(`src/lib/guide.ts`). It is off unless asked for, there or in Settings. The
cards ship with the app and the place is kept on the device: no email, no
push, not in a backup. A day away is not a card missed, a card is hidden
while a night plays, and each sleep card says it is general information,
not medical advice, and links to the NHS, NHLBI or AASM.

## Analytics

Off unless the visitor allows it, and nothing of Google's loads until then:
not the script, not a cookieless ping (`src/lib/analytics.ts`). The age
screen comes first, and Privacy → Change your choice withdraws it and clears
Google's cookies. Scripts in layouts must not be `is:inline`: Astro's CSP
hashes only the scripts it processes.

Beyond page views, three events are sent, none with a show, an episode or
anything identifying:

- `first_sleep_playback`: once per device, the first time a night's audio
  actually sounds (the audio element's `playing`, so a failed load sends
  nothing).
- `guide_opt_in`: the daily guide was turned on, and where (`onboarding` or
  `settings`).
- `guide_card_viewed`: a guide card's number, the first time it is shown.

The player also fires a few name-only counters at `/api/_event`
(`src/lib/beacon.ts`). This Worker has no such route and answers 404; they
are counted only where a host app provides one.

## The rest engine (`src/lib/rest/`)

The player tries to notice when you have fallen asleep, using nothing but
whether you are touching the screen. It is a sequential test: evidence
accumulates while you are quiet and falls back when you interact. Evidence
alone never decides. A night counts as slept only if it also reaches its
last minute untouched, since letting the audio run out is the one thing
that separates asleep from awake and resting (`docs/gated-model.md`).

It is deliberately conservative: a false positive ends up in someone's
record of their sleep, and tunes the timer, so under-counting is preferred.
A new night started within five minutes of the stop sets the last night's
guess aside as undecided (`restart.ts`), and the Sleep screen's "Did you
sleep well?" the next day settles it and tightens the detector after a
wrong call.

`detector.ts` holds the test, `session.ts` drives it from real events,
`ledger.ts` stores nights, `calibrate.ts` tightens the threshold when you tell
it that it got one wrong. Every one of these has tests, including a simulation
harness (`detector.sim.test.ts`) that runs synthetic nights. Run it after
any change to `detector.ts`: it is the only thing that catches a threshold
change that looks fine in unit tests.

### What was removed, and what it left

The Rest tab is gone, and the Apple Watch import with it. Their data and
some of their code remain:

- **Stored nights are untouched.** Everything the rest engine recorded
  stays in `localStorage` and in backups.
- **The Apple Watch import.** An iPhone Shortcut used to hand Apple Watch
  sleep to Sleepcast in a `/#watch=…` link or on the clipboard. Nothing
  reads it now. A Shortcut that still opens the link has its data taken
  out of the address bar unread, and the Sleep screen says the import is
  gone (`watch.ts`). Nights it had already matched keep the watch's onset
  and stages and still count as measured: the learned timer uses them, and
  they still tune and grade the detector (`calibrate.ts`).
- **Experiments** (two shows or two timers, on random nights) can no longer
  be started. One already running still assigns its nights and can be
  ended from its card on the Sleep screen; a show that won still leans the
  shuffle (`provenShows` in `experiment.ts`), and a timer that won is still
  "your timer" (`kept-timer.ts`).
- **No screen uses** the night chart's figures and trends (`trends.ts`),
  the wake checks (`wakes.ts`), the 1-to-5 rested rating (`rested.ts`) or
  the backup reminder in `keep.ts`. They are still in the tree, with their
  tests.

## `/api/relay` — read this before deploying

Browsers cannot fetch most podcast feeds directly (CORS), so the server fetches
them on the caller's behalf. **That makes it a proxy, and an unguarded proxy on
the public internet is somebody else's tool.** The guard is not optional
decoration:

- `relay-guard.ts` allows only https URLs to named public hosts, on every
  redirect hop. The relay runs on Cloudflare Workers (`worker/relay.ts`),
  which cannot reach private networks, so a public name that resolves to a
  private address goes nowhere. **Move it to a host that can, and you must
  add DNS pinning back** (git history has the Node version that did).
- Workers rate limiting (`RELAY_LIMIT` in `wrangler.jsonc`) caps requests per
  IP. It bounds abuse; it is not an exact quota.
- The response body is sniffed and rejected if it is not a feed.
- There is a size cap (32MB — some real sleep podcast feeds are over 20MB).

If you fork this and remove those checks, you have built an open SSRF relay
that can reach your cloud metadata endpoint. Don't.

Feeds are cached at the edge for 30 minutes, and served from an older copy
when the feed's host is down. (The Cache API does nothing on a `workers.dev`
address, only on a custom domain.)

## `/api/morning` — the morning note

The iOS app can ask for a short note on your nights, written by Claude. It
is off by default. On, the app POSTs a brief (`worker/morning.ts`,
`BriefSchema`): medians, the last night's record, what played, the watch's
summary. Aggregates only, no raw Health samples, nothing identifying. The
Worker validates the brief against a bounded schema, rate-limits per address
(`MORNING_LIMIT`), asks Claude Opus 5.5 for a fixed-shape answer (structured
output, a fixed system prompt) and returns it. Nothing is stored or logged.

It needs an Anthropic API key as a Worker secret; without one the endpoint
answers 503 and the app says the note isn't set up:

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

## Deploying

It runs on Cloudflare Workers, which is free at a personal app's traffic: the
pages are static files, and `/api/*` is a small Worker.

```bash
npx wrangler login
npm run preview   # build, then run the Worker locally
npm run deploy    # build, then deploy
```

To serve it on your own domain, add it in the Cloudflare dashboard under the
Worker's Settings → Domains & Routes.

Search falls back to Podcast Index only with its key and secret set, and
artwork for those results needs `ART_KEY`; without them search uses Apple
alone:

```bash
npx wrangler secret put PODCASTINDEX_KEY
npx wrangler secret put PODCASTINDEX_SECRET
npx wrangler secret put ART_KEY
```

Tailwind's Vite plugin is pinned to Astro's Vite (`overrides` in
`package.json`). Vitest brings a newer Vite, and the plugin picking that up
breaks the static build.

**Read `SECURITY.md` before putting this on the public internet.**

## Tests

```bash
npm test
npm run typecheck
```

CI runs both, and the build, on every push to `main` and every pull request
(`.github/workflows/ci.yml`).

The interesting ones are `src/lib/rest/*.test.ts` (the sleep detector, including
the simulation) and `src/lib/relay-guard.test.ts` (the SSRF cases).
`src/lib/analytics*.test.ts` hold the consent rules: nothing loads and
nothing is sent without an accept.
