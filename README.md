# Chase

**Run like someone's chasing you. Because they are.** A full run tracker where every run can be a race, against a cast of sticker-style rivals.

React + TypeScript + Vite, wrapped with Capacitor for **iOS** and **Android**, and also deployable as a website (that's what challenge links open).

## The cast

| | Who | What happens |
|---|---|---|
| 👻 | **Boo, your ghost** | Race a second-by-second replay of yourself: a whole past run, or your best 1 km / mile / 5K / 10K / half / full (bests are found *anywhere inside* a run). |
| 🔵 | **Friends** | Send any run (or its best 5K, etc.) as a link. The link *is* the ghost, so no account or server is needed. Your friend opens it and races your exact run. Attempts are tracked. |
| 🔴 | **The Pack** | Blaze, Nova, Echo, Rio and Juno: five rivals spread from 7% faster to 6% slower than your usual pace. Live position, and a callout when you pass one. |
| 🐰 | **Pace Bunny** | Wears shades. Runs exactly your target pace, with an optional race distance. |
| 🧟 | **Zombie mode** | Works on top of any of the above. A horde spawns a few metres behind you, running 12–25% faster than your last 90 seconds. Stay ahead until the timer ends. Chill / Normal / Horde = one surge every 8 / 5 / 3 minutes, lasting 15–25 / 20–40 / 30–60 s. |

### Zombies, tuned not to be annoying
- **Random timing within fair windows.** Each difficulty has a time window, and exactly one surge lands at a random moment inside each window. One can hit right at the start; two can land nearly back to back (late in one window, early in the next). There's always at least ~30 s of breathing room between surges.
- **Two-stage alert.** "ZOMBIES NEARBY" comes first: a hazard banner, one siren wail and a voice warning, 15 s out. Then a full-screen "ZOMBIES IMMINENT" with caution tape, a spinning radiation sign, an alarm and a 5-4-3-2-1 countdown, then "Go!" At most one "right behind you!" during the surge.
- Nothing while you're stopped (the schedule runs on moving time). If you stop mid-surge, the horde waits. An optional warm-up is in settings (default: none).
- The card shows the horde shuffling after you (the on-screen gap is your real lead) and the exact pace you need to escape.
- **Not now** or **Skip** on any surge, with no penalty.
- Relative difficulty: cruising at your normal pace gets you caught about 60% of the way in, and a real pick-up gets you away.

## Made to keep you coming back
- **Playable demo.** New users get a 45-second demo on the Home screen: a pretend run where zombies show up and you hold a button to sprint. Nothing is saved.
- **Stickers.** 20 collectible feats (First Steps, Ghostbuster, Untouchable, Close Call, Hot Streak…). They are derived from run history each time, so there's nothing extra to store. New ones are revealed on the run summary; the full book is on the You tab.
- **Eyes-free surges.** With the phone in a pocket you still know how a surge is going: a halfway call ("holding them off" or "they're gaining, push"), ticks for the last three seconds, and escape streaks called out ("three in a row").
- **Run goals.** Optional distance or time goal with a progress bar, a halfway call and a "goal reached" call.
- **Share image.** Any run can be exported as a story-sized result image (drawn on a canvas, no server) through the system share sheet.
- **Works offline.** A small service worker caches the web app after the first visit, so it opens with no signal. PNG home-screen icons are included.
- **Simulated runs stay separate.** Runs made in Demo mode only show while Demo mode is on, so they never affect real totals, bests, streaks or stickers.

## Look
Flat, high-contrast and bold: pure white / pure black, gray cards with no borders, yellow for the main action, pill buttons, heavy Figtree type. Rivals appear as story bubbles, Start is a shutter-style **GO** button, and the characters are sticker-style with thick black outlines.

## Tracking
Distance, moving and elapsed time, current and average pace, auto splits with voice cues, elevation, calories and auto-pause. GPS cleanup drops bad fixes, rejects jumps and gates stationary jitter. Plus hold-to-finish, screen lock, a 3-2-1 countdown and voice cues that play over your music.

After a run: a story-style result card (yellow when you win), plus route, pace and elevation charts, splits, PR badges, pack standings and a zombie log. Also: weekly goal ring, week streak, 12-week chart, personal bests, chase records, light/dark/auto theme (the live screen is always dark, camera-style) and JSON export. Data stays on the device (IndexedDB).

## Screen off / phone in pocket
- **Native apps** use `@capacitor-community/background-geolocation`. On iOS this is the `location` background mode (blue status pill). On Android it's a foreground service with a "Run in progress" notification (Android 13+ asks for notification permission first).
- GPS fixes drive the run clock, not just JS timers, so splits, rivals and zombies keep working while the WebView is backgrounded.
- Voice cues use native text-to-speech plus the iOS `audio` background mode. The audio session is `.playback` + `.mixWithOthers`, so cues play over music without pausing it.
- **Run recovery:** the run is checkpointed every 10 s and whenever the app is backgrounded. If the OS kills the app, the next launch offers **Resume**. It comes back paused, and resuming re-anchors on the next fix (no straight-line jump).
- The web build can't track with the screen off (browser limit), so it keeps the screen awake instead.

## Try it from the couch
**You → Demo mode** gives you a simulated runner with hills and GPS noise, plus Faster / Slower buttons. Add `?sim=20` to the URL to fast-forward 20×. The demo runner usually responds to zombie surges, so you see both outcomes.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests: geo, ghosts, best efforts, zombie timing and coaching, session, recovery, share codes
npm run build
```

### iOS / Android
```bash
npm run ios        # build, sync, open Xcode          (Mac + Xcode)
npm run android    # build, sync, open Android Studio
```
Permissions are already in `ios/App/App/Info.plist` and `android/app/src/main/AndroidManifest.xml`. In Xcode, set your signing team. App id is `app.chaserun` (change it in `capacitor.config.ts` and the native projects before publishing). To make native icons from the artwork, export `public/icon.svg` to `resources/icon.png` (1024²) and run `npx @capacitor/assets generate`.

Share links use `VITE_SHARE_URL` in native builds (default `https://kentlord16.github.io/Chase-/`). `.github/workflows/pages.yml` deploys `main` there once Pages is set to "GitHub Actions".

## Code map
```
src/core/          pure, tested logic (no DOM)
  session.ts       RunSession: fixes + ticks → distance, splits, auto-pause, chase events, dump/restore
  zombie.ts        ZombieDirector: schedule, warning → surge → result, gap physics, skip
  rival.ts         RivalTracker: ghost / bunny / pack gaps, passes, finish lines
  series.ts        [seconds, metres] interpolation, best efforts, slicing ghosts out of runs
  codec.ts         challenge ⇄ short URL-safe code
src/lib/           GPS (native background / web / simulator), runner + checkpoints, voice & haptics, storage,
                   stickers, run recap, share image
src/components/    Mascots.tsx (the cast, flat sticker SVGs), Sticker.tsx, Hazard.tsx, ui.tsx, ChasePicker, Countdown
src/screens/       Home · Live · RunDetail · Chase · Activity · You · ChallengeOpen · Onboarding
```

## Not built yet
Live group runs, clubs and global leaderboards need a backend. Challenges work peer-to-peer through links today.
