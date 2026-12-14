# Maze Game — Project Context

## Project Description

**CURRENT FLOW (Dec 13 2026, user-approved; overrides anything older below):**
- Projector: title card (moving maze, waits for Begin; user loves it, keep it) → **re-training film** (`src/projector/opening-retraining.js`, 29 s; the first film stays in opening.js with `drawTitle`, demo only) → QR. The picture follows the music (`filmStep`), the track is fetched whole as a blob.
- **Stage 1 = pair, stage 2 = group of 4** (`lastLinkRound: 2`, `battleRound: 3`). The old named Round 2 is gone.
- Stage 1 found → meeting scene (name) → goCheckin (too slow, real time) → phase `seek` (goSeek, screens/round2.js: call out, sit together, **both** press "I found my partner" → players/{uid}/together, `seek-wait`) → colour → **both picks always rejected** (`colourTakenChance: 1`) → bloom → merge queue → becomeFour.
- Stage 2 found → goWork: "You personally contributed X% of your group's work. We expect 100% from everyone." X is real: distance rolled (S.travelled → players/{uid}/travelled) as a share of the group's, so it adds up to 100 (user: unique per person, not timing) → goRejected: let go from the company, quoting the wish → after ~8 s the message fades to the holding screen in rejected.js (`hold`): four twirling dots, "Please return to your seat." (SEAT) + "Please keep your phone on while we load our offboarding process." (OFFBOARDING); no button, until the ending.
- Dashboard row button "Move them on" (admin.chooseColour) works from `seek` and colour. No digs after Round 1.
- **Ending** (`src/ending.js`, ~20 s): "Your time with the company has ended." → button presses itself → doorway → one corner → the corridor's lines (darkwalk.js `corridor()`) slide onto edges traced over `images/red-moon.jpg` (EDGES) → moon → stone → "Welcome to the maze of life." → **holds on the picture** on projector and phones until Reset; only the moon's glow breathes. The next group starts from this exact image, so the picture must never move or be altered. Late phones go straight to it. Music fades out as it settles.

- **Dec 13 (evening), for the Lincoln Center show on Dec 14 2026; restore point: git tag `before-lincoln-center`:** the training is called the **Belonging Improvement Plan** (user-chosen; film WORDS, welcome screen). People are *employees*, not participants; "friend" until they meet, "partner" after. RUNSHEET.md is the user's page for the day.
- QR screen: trampoline + seesaw replaced by `drawOfficeCorners()` (opening-retraining.js), the film's own furniture: a lone dot in a cubicle, three at the water cooler who go quiet when it hops.
- **Nobody stuck:** `src/memory.js` (localStorage `maze-me`, tied to the session epoch) + `comeBack()` in main.js put a reloaded phone back in its place (phase `returning`). `src/scenes/holding.js` = overlay for a lost connection (`setLost`) and an absent partner (`setAway`). `waitForPartner()` re-takes a lost /lobby/waiting slot, makes the dot look around (arrive.js lookAround), and after `oddOneOutSeconds` joins a group (mp.findGroupFor + admin.moveInto, up to `maxGroupByHand`). The odd one placed into a pair has a `~` in its `pair` value and is nobody's partner. `addSelf` / `forwardDropped` / `takeForward` (/lobby/moves) bring back a phone that dropped as its pair was merged. `autoReadySeconds`, `replacementSeconds`. Phones let themselves in once the session is open (admitMyself), so late arrivals are automatic. Projector reload → QR (`gameReturnMinutes`) or red moon (`moonReturnMinutes`). Backstage `troubles()` = "Might need help" box.

- **Dec 14, sound (restore point: git tag `before-game-music`):** `audio/game.mp3` (user's 15-min corporate track) loops on the projector from Start (session open, mode `qr`) until the ending, where it fades out under the ending's music; `syncGameMusic()` in display.js. Master volume slider `src/volume.js` (gain = level²) bottom right on the projector (auto-hides 3 s after the mouse stops, with the pointer) and always on the dashboard, synced through /lobby/projector/volume (kept by Reset). "Click for sound" appears when the browser refuses to play. Any new sound must multiply its volume by `volume.gain()`.

Older history (some of it superseded by the above):

**New arc (Dec 2026, user-requested):** this game is now phase 1 of a larger piece. Its arc is a *false sense of belonging that ends with people disembodied and separate*. The tone is a cheery, slightly creepy corporate pitch: "The Maze™: Friendship, delivered at scale" (corporate team-building voice; film script workshopped in the claude.ai doc "The Maze™ — Opening Film Script"; film captions wrap onto balanced lines). The dot and the mazes stay. Changes:
- **Rigged colour pick** (`src/screens/colour.js` decideColour): each partner picks privately (players/{uid}/pick). The lower uid writes rooms/{id}/verdict {colour, kind: 'win'|'taken', winner}. Same picks, or `colourTakenChance`, → 'taken' (a colour neither chose). bloom.js shows each phone its own verdict (won / lost / taken) and drains the losing picks.
- **Whispers** (`src/whispers.js`, all wording there): a small dig above the pad in Rounds 1–2 (`digChance`). Round 3: each phone's secret "wrong group, go wait in the middle of the room, don't tell anyone" comes at its own moment (`whisperStartSeconds` + seeded share of `whisperSpreadSeconds` after the R3 maze starts). It's a full-screen hold-to-read card, in a maze version or a circle version; maze receivers get a "now's a good time" reminder in the circle. One per group (`stayerOf`) never gets it and is told they fit in perfectly. Okay → players/{uid}/left → `scenes/alone.js` (waiting forever, rotating cheerful lines). Left dots fade out of the others' circles; the stayer ends on "Waiting for your group." Backstage step 4 "Send everyone's secret message now" writes /lobby/session/whisperNow.
- **Friend question + rejection ending (Dec 7 2026):** after the name, entry.js asks "What are you searching for in a friend?" (kept only in memory, S.wish). Round 3's secret messages are off (scheduleSecret no longer called). When the group of four has all linked, afterFound → goRejected(): each phone, 2–8 s apart (seeded), `scenes/rejected.js` rolls its dot in with "A message from The Maze™" quoting the wish (wording: REJECT_* in whispers.js). **No button (Dec 12 2026):** people hold there (RESULTS_LINES rotate) and are listed in /lobby/finished; the ending (backstage step 5) or Reset moves them on. The circle question is unused. Opening film's second line is now "We've built the most efficient team building activity."
- **Nobody stuck (Dec 12 2026):** last one left in Round 3 → goRejected; no Leave button after Round 1; `recheck()` re-runs onRoom after Ready; backstage "Choose for them" (admin.chooseColour writes the verdict; phones in `colour`/`found` follow it); "Put them in this group" also works for the odd one out in the pairing slot (/lobby/moves/{uid} = roomId, watchMove); groups of 5 allowed by hand (`maxGroupByHand`); long notes above the pad wrap and the pad makes way (input.js noticeLayout); step 4 counts finished · still playing · waiting; let-in spread `pairSpreadSeconds`. "Send everyone's secret message now" and the old "The end" step are gone from backstage.
- **Re-training film notes (now in the game):** 29 s: the original's heartbeat/light/birth → your dot is dropped into a chair and a doll's-house office (a small 3D projection, `cam`/`aim`) pops up → neighbours back away → camera rises while partitions and desks swing into maze walls → the dots roll through the corridors (planned paths) during "Otherwise, we'll have to let you go." → three join you, circle, logo, "Participation is mandatory." User: never cut the music out; no darkness; never go back to the office once it's the maze; office must look like a real office. `demo/opening.html?v=current|retraining` plays either film.
- **One voice (Dec 12 2026):** every line is The Maze™, a relentlessly cheerful HR department. It rejects in policy language ("has chosen to discontinue", "tested as average"), never playground insults, and it is on the nose from Round 1 (user: keep Round 1 as rejecting as it is).
- **How the ending is started:** backstage step 5 "Play the ending" (two clicks, admin.playEnding) writes /lobby/session/ending {id, at}; followEnding() in main.js (phase `ended`, leaves its room) and display.js (music `audio/ending.mp3`, projector only). More than `endingLateSeconds` late → straight to the last picture; pages opened after it ignore it. Only Reset ends it. User: short, one turn only.
- **Round 1 check-in (Dec 7 2026):** after the meeting scene's Continue, goCheckin() shows (same rejected.js scene, button Continue) "Hey, you took {time} to find your friend… increase that effort next time!!!" for everyone; time = this phone's own seconds from maze start to the touch (S.roundStart). Wording: CHECKIN_* in whispers.js.
- The question circle has no done button any more. The way back to the light and the "Night is coming" wait are no longer reached (code kept, unused). The opening film is being rewritten as a corporate ad with dot personalities (opening.js) and gets a music slot at `audio/opening.mp3` (`config.filmAudio`).


A multiplayer maze game for a digital storytelling class about belonging, moving from disembodiment to embodiment, from strangers to a group to group-vs-group. People in the same room, each on their own phone, roll a small ball through a shared maze.

- **Round 1 (pair):** anonymous, no talking. Find each other (touch). After `trailDelaySeconds` each phone draws a thin trail of the partner's path, lagging `trailLagSeconds`, `trailLengthSeconds` long, thinning to the old end (partner ball stays hidden). Built per phone from the already-synced positions (arrival-time buffer in main.js; no new DB writes); vanishes when the partner stops. The screen before it ("you're just this little dot", INTRO_TEXT in instructions.js) shows a black dot + the player's name; button "Let's find a friend". trailDelaySeconds is 10.
- **Round 2 (same pair):** names revealed, may call out loud (not look at screens).
- **After Round 2:** the pair chooses a color together (`src/screens/colour.js`; room.colour, then players/{uid}/{colour, pair, colourReady}); merging waits until both are ready. `carryPlayer` keeps colour + pair through merges.
- **Round 3:** pairs merge into groups of 4 (longest-waiting pair; 60 s wait, then carry on as a pair). Touching links; the round ends when everyone is linked. Your original partner (same `pair`) is always visible (solid, pair colour); others appear as rings once linked.
- **After Round 3:** the group discusses a question (`src/screens/question.js`, shown in the circle scene); each taps done (players/{uid}/discussed); when all present are done → leave the room → FINAL_WAIT "Night is coming. Stay with your group for now." (`src/screens/final.js`).
- **Big maze — REPLACED by the way back (scenes/light.js, see above); game.js opts.view/hole/dark remain but are unused.** Old notes: backstage "Open the big maze" writes /lobby/session/final {open, roomId, seed, grid}. Phones show an intro, then play a 35×35 maze zoomed to `finalViewCells` around their ball (game.js `opts.view`), writing only their own /rooms/{roomId}/players/{uid} at `finalWriteHz`; reaching the centre hole (black square) → done + ending screen (white on black: showMessage({dark: true}) → .screen-dark). index.html shows the whole maze with every dot (display.js `drawBig`). Reset clears it (second pass after 3 s for late writes).
- **Finale:** backstage "Show finale" sets /lobby/session/showFinale; index.html swaps the QR for one SVG tile per finished game in /lobby/finale (maze walls grey, paths coloured by team at that moment, ring at each switch, caption = result). Phones record their own path (4 Hz, tenths) during battles (chunks every 5 s) and Round 3 (written only on peaceful ending). `showPeacefulInFinale`.
- **Round 4: battle, 4 vs 4 (switched off, `battleEnabled: false`).** After R3, groups queue for any other team (60 s, else peaceful ending). Red (claimer) vs Blue, everyone visible in team colours, speed builds over `accelSeconds`. No knockouts: collision loser converts to the winner's team. Order: more teammates within `allyRadius` (incl. self) → else higher speed toward the other → within `tieMargin` both bounce `bounceCells` from the meeting point. `conversionImmunitySeconds` after a change (losing then = bounce). Ends when all present players share a team: "Everyone is Blue." / "You started on Red." 
- The maze grows with player count (`config.mazeSizes`: 2→12, 4→15, 8→18, 12→22). Ball size and speed are in cell units.

Many groups play at once on a rolling basis. Entry is through a QR code on a separate display screen.

**Cinematic story layer (Dec 2026, user-requested):** animated scenes carry the story between rounds; game logic is unchanged. Phone scenes live in `src/scenes/` (kit.js = shared stage on `#screen-scene`: canvas + fading words/buttons; one scene at a time; `currentScene()`), each called from main.js with a plain-screen fallback (`scene(play, fallback)`):
  - `arrive.js` rest(): name → dot born (heartbeat, light floods) → "This is you." → sleeps on the gate / holding / pairing screens (REST_* labels in main.js). wake(): Round 1 intro on the same dot ("Time to find a friend.", "Let's find a friend").
  - `meeting.js`: Round 1 found → same maze/positions as the game canvas; walls fall, orbit, "You found someone." → "Their name is X." → Continue (round2.js no longer re-reveals the name).
  - colour screen shows the two dots with names; both ready → `bloom.js` (colour seeps + blooms, "This is your color.") → Continue → afterFound. Phase `bloom`.
  - `four.js` pairWait() on merge-wait after R2; becomeFour() = Round 3 intro (other pair rolls in as rings, maze grows, lifted to corners, rules + Ready). Falls back to mountGroup if no partner or >2 others.
  - `circle.js`: the question; group sits in a circle; done → "Waiting for your group." → FINAL_WAIT (paper dims).
  - `light.js`: **the way back** (replaces the big maze; same /lobby/session/final {open, roomId} + /rooms/{roomId}/players/{uid}). Side-on night road (hold anywhere to roll; trampoline, seesaw), x in road units (LIGHT_START 60 … LIGHT_END 4000) written at 4 Hz; everyone else drawn as grey rings (phones read all players); light grows per arrival; arrive → done/doneAt. Backstage step 5 "Do it now" (or auto: everyone on the road home, nobody playing/waiting elsewhere for 5 s) sets final.home → everyone rises as stars → "Go back to your seat."
  **Start from the projector (Dec 7 2026):** the QR screen has a "Start the game" button under the code (index.html #start-game, display.js syncStart): shown while connected and the session isn't open; calls admin.startSession(), and the projector then runs admin.sweepGate itself (so backstage needn't be open). Late arrivals are still let in from backstage.
  Projector (index.html): `src/screens/display.js` controls a 1920×1080 canvas stage: title card (TITLE "The Maze", no subtitle, Begin) → opening film (`src/projector/opening.js`, FILM_END 36 s) → QR screen (`src/projector/lobby.js`: centred maze QR, trampoline + seesaw, everyone at the gate/holding/waiting rolls in and sleeps in a row with their name; let in → hops away) → way back (`src/projector/light.js`) whenever final.open. `index.html?qr` skips to the QR; no on-screen controls: backstage step 2 writes /lobby/projector/cmd {name: play|pause|back|forward|qr|title, id} (admin.projectorCommand) and the projector reports /lobby/projector/state {mode, t, paused, at} every 2 s (space/arrows on the projector laptop as backup); `?debug` → `window.__projector`. Finale tiles kept for battle mode only.

## Visual Rules (Kindle aesthetic)

- Black on off-white (`#f5f0e8`)
- Serif font only (Georgia)
- Thin lines, large type, lots of whitespace
- No color (exceptions: battle team colours `config.red` / `config.blue`; pair colours), no shadows
- Gameplay screens stay e-ink: no easing inside the mazes. Exception (user-approved, Dec 2026): the story scenes (src/scenes/, src/projector/) are cinematic — words fade, dots breathe/hop/roll, the way back is a night scene with a warm radial glow and stars
- Designed for phone in portrait first

## Stack

- **Frontend:** Plain JavaScript ES modules, **no build step** (no Vite/npm). External libs via `<script type="importmap">` in each HTML file: Firebase 13.4.0 from gstatic, `qrcode@1.5.4` from jsdelivr `+esm`. Claude commits and pushes to the GitHub repo; GitHub Pages serves it (no build).
- **Sync:** Firebase Realtime Database + anonymous auth
- **Hosting:** GitHub Pages — repo https://github.com/jakegriffith/Maze-Game (public), deploy from branch main /root, live at https://jakegriffith.github.io/Maze-Game/. **Workflow: after every change, bump the version in BOTH `version.txt` and `config.version` (e.g. 2026-11-30.6), then commit and `git push` (user's standing request); site updates in ~1 min.** GitHub Pages sends `cache-control: max-age=600`: open pages keep old code; the dashboard compares `version.txt` (no-store fetch) with `config.version` and shows a "hard-reload" banner when they differ. Push uses the saved macOS keychain login (no gh CLI installed). Moved off Netlify Nov 2026: Netlify's free-plan "Powered by Netlify" badge covered the D-pad. All paths must stay relative (site lives under /Maze-Game/ — path is case-sensitive).
- **Entry:** QR code on a separate display screen

## Current State

Rounds 1–3 (pairs → groups of 4) + Round 4 Red vs Blue battle (4 vs 4) are built, plus the backstage dashboard (start gate, Holding, live view, overrides, Reset), tested with 8 headless phones + backstage page against real Firebase (rig was puppeteer in the scratchpad; not in repo). Verified end to end with 8 headless-Chrome "phones" against real Firebase: groups 2→4, grids 12→15→18, battle formation, and the conversion battle (numbers beat speed, side hit converts, even head-on bounces, "Everyone is Blue."). Not yet played on real phones. `phone.html?debug` exposes `window.__maze` (game: `teleport`, `grid`, `maze`, set when a round starts) and `window.__room()` ({id, uid, room, phase, notice, bounced}, from page load) and `window.__trails()` (Round 1 trail polylines) for automated tests. Firebase throttles anonymous sign-ups per IP: heavy test runs eventually get "Could not connect."; wait it out.

## Pages (local: `python3 -m http.server 8000`)

- `index.html` — projector: title card → opening film → QR code (→ `phone.html` on same origin, `?url=...` overrides) with arrivals → the way back
- `phone.html` — multiplayer phone flow
- `backstage.html` — control dashboard on a second laptop (unlinked, no password)
- `phone.html?solo` — solo tuning demo (full tuning panel, no Firebase)
- `demo/` — the standalone cinematic demos the scenes were built from (no Firebase, not linked from the game): `demo/index.html` lists them. The opening film is now in the game (src/projector/opening.js); the Design canvas "Maze Opening" was its draft.

## File Structure

```
src/
  config.js           — single config object with all tunable values (DO NOT change without tuning)
                        ballSize (cell fraction), speed (cells/s), mazeSizes + gridFor(),
                        lastLinkRound 2, battleRound 3, maxGroup 4, mergeWaitSeconds 60, red/blue,
                        accelSeconds, accelerateAllRounds, allyRadius, tieMargin, bounceCells,
                        conversionImmunitySeconds, conversionNoticeSeconds
  maze.js             — seeded RNG (mulberry32) + recursive backtracker maze generator
  game.js             — canvas rendering, collision detection, game loop
                        createGame(canvas, onWin, 'solo' | [col,row]); start(seed, grid)
                        slotCell() (finding rounds), teamCell() (battle start spots)
                        setDirection(dx,dy), setAccelerate(on), getPosition(), getVelocity() (cells/s),
                        setOthers(), setScene({balls, lines, me}), setTrails([[{x,y,f}]]), touching(), push(dx,dy) (wall-safe),
                        teleport(), maze (debug)
  input.js            — D-pad drawn on pad canvas (touch by angle from centre, corners = diagonal,
                        multi-touch), mouse, arrow keys → getDirection(); draw(); setDisabled(text);
                        setNotice(text) (line above the pad, play continues)
  tuning.js           — hidden tuning panel (T key or top-right corner tap); solo only
  router.js           — showScreen(name) / hideAllScreens() — toggles fixed overlay divs
  firebase.js         — Firebase init, exports db, auth, signIn()
  firebase-config.js  — Firebase web config (public by design; rules protect data)
  backstage.js        — dashboard page: listens to /lobby + each indexed room, redraws every backstageRefreshSeconds
  admin.js            — dashboard operations: startSession, sweepGate, letIn, pairNow, moveInto, mergeNow,
                        battleNow, sendOn, endRound, removePlayer, resetSession
  multiplayer.js      — joinLobby(), joinQueue/leaveQueue ('groups' | 'battles'), createMergedRoom,
                        createBattleRoom, advanceStage (room transaction, sets grid), endPeacefully, convertPlayer, writeBounce, serverNow,
                        presence (onDisconnect marks player `gone`), writePosition/Ready/Link/Found, leaveRoom,
                        createRoom (also writes the /lobby/rooms index), watchSession/joinPeople/watchPerson
  main.js             — phone.html entry: ?solo → runSolo(), else → runMultiplayer()
                        runMultiplayer is a phase state machine (S.phase)
  screens/
    display.js        — projector controller (title, film, QR + arrivals, way back; finale tiles for battles)
    entry.js          — name input screen
    waiting.js        — mountWaiting(container, label, onCancel?)
    instructions.js   — Round 1 brief instructions
    round2.js         — "Call out Sam's name" + I found my partner (after Round 1)
    group.js          — Round 3 intro: group names + rules + Ready
    battle.js         — Round 4 intro: team (coloured), teammates, opponent count, rules
    message.js        — generic label/body/button screen (met, ending, partner left, errors)
database.rules.json   — Firebase rules to paste into the console
```

## Database Structure

```
/lobby/waiting            ← Round 1 slot; A writes {uid, name, roomId}, B claims it
/lobby/groups/{roomId}    ← growth queue: {size, stage, since}
/lobby/battles/{roomId}   ← battle queue: {size, stage, since}
/lobby/session            ← {open, startedAt, epoch}; missing = closed; epoch change = Reset
/lobby/people/{uid}       ← gate/holding/alone: {name, since, alone?, let?, room?}
/lobby/rooms/{roomId}     ← room index (rules can't list /rooms), written by createRoom
/lobby/finale/{gameId}    ← finale recording {kind, seed, grid, at, result, players/{uid}/{name, startTeam, path/{cNNNN}, switches}}
                            (not under /lobby/session: phones watch that node)
/rooms/{roomId}
  stage, grid, stageAt    ← current round + maze size + start time (advanceStage sets all)
  winner                  ← backstage ended battle: red | blue | tie
  removed/{uid}           ← backstage removed player (blocks rejoin)
  mode                    ← 'battle' for the R4 room
  next                    ← merged-into roomId; phones follow it
  ended                   ← 'peace' when no opponent came
  players/{uid}           ← name, slot, x, y, vx, vy, stage, ready (+ team, startTeam, teamSize, convertedAt)
  links/{stage}/{a__b}    ← finding rounds: touched pair
  found/{stage}           ← finding rounds: link graph connects all present players
  changes/{pushId}        ← battle: team change log {uid, from, to, by, at}
  bounces/{uid}           ← battle: tie bounce landing spot {x, y, id}
```

Maze seed = `${roomId}-${stage}`. Positions and velocities are in cells, tagged with stage. Present players = nodes with a `name` and no `gone`.

All backstage data lives under /lobby so the existing rules (lobby + rooms/$roomId) cover it — user chose "no console step"; rules file unchanged.

## Matchmaking Design

Start gate: after the name, phones write /lobby/people and wait. Start → backstage lets in (`let`) everyone with since ≤ startedAt; later arrivals sit in Holding. `let` → joinLobby as before; `room` → enterRoom directly. Begin again → name → Holding. Left alone → listed with `alone` so backstage can Move them.

Round 1: Player B always creates the room (no double-creation race).

Between rounds the group leader (lowest present uid) runs one transaction on a queue under /lobby:
- After R2, `groups` queue: claim the oldest entry where one side is a pair and the total is ≤ maxGroup, then createMergedRoom. Else wait mergeWaitSeconds, then advanceStage in place.
- After R3 (lastLinkRound), `battles` queue: claim any other team, then createBattleRoom (claimer = red). Else wait, then endPeacefully.

If the leader was claimed at the last second, it waits 15 s for `next`, then carries on anyway. A new leader takes over if the leader leaves.

Battle collisions: the lower uid of a touching red/blue pair judges (own live pos/vel vs the other's last-written), once per contact (re-judged after they separate). Conversion = transaction on players/{uid}/team only if still `from` (+ convertedAt server time, changes log). Immunity compares server time (`serverNow()`). Tie bounce = absolute landing spots from the meeting point (robust to lag/pass-through); judge moves itself immediately. Each phone ends the battle when all present players share a team.

## Notes

- Collision uses per-axis resolution so ball slides along walls
- Ball must never tunnel through walls at any frame rate (sub-step physics)
- Visible radius slider = fog-of-war, default unlimited
- Firebase is lazily imported so the solo path never loads it
- `onDisconnect` marks only that player `gone`; group continues. A pair partner marked `gone` (connection drop) gets `reconnectGraceSeconds` (25) before the other phone gives up (main.js partnerMissing; "Waiting for X to reconnect…" above the pad); a removed record (left on purpose) ends it at once. Pairing retries joinLobby up to 6× with jitter, and let-in phones wait 0–1.5 s before pairing (class test Dec 7: whole room hitting /lobby/waiting at once → "Could not connect.").
- Wake lock: `src/wakelock.js` keepScreenOn() (first tap, re-request on visibilitychange), used by solo and multiplayer.
- Wording constants: NAME_HINT (entry.js), KEEP_OPEN (waiting.js, all waiting screens), ENDING_* (battle.js: Everyone is X / Mostly X / Half Red, half Blue / You started on X).
- Game loop guards trail + recording in try/catch so they can't stop play; finale draw falls back to the QR screen on error.
- Testing: Firebase throttles anonymous sign-ups per IP (~100/h). Test rig keeps saved browser profiles (scratchpad rig/profiles) so accounts are reused; only 2 existed at the time (backstage, laptop). Last one out deletes the room. Alone → "…left."
- A phone whose node vanished (connection blip) re-adds itself via `rejoin()`
- Testing two players on one machine needs a normal + private window (same-browser tabs share an anonymous uid)
