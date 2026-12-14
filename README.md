# Maze

A phone game about belonging, made for a digital storytelling class. The Maze™ is a relentlessly cheerful company selling friendship at scale. It introduces strangers, pairs them, groups them in fours, and then lets every one of them go.

People in the same room scan a QR code on a shared screen. Each gets a maze on their own phone and rolls a small ball through it.

- **Round 1 (2 people):** Find your partner. You don't know who they are, you can't see them, and you can't talk. At first you drift alone; after 10 seconds you begin to sense them: a faint trail of where they just were.
- **Find them in the room:** you learn their name, hear that you were too slow, then call out for them and sit together. You both press **I found my partner**.
- **Then each picks a color**, on their own phone. Both are always rejected, and the pair is given another.
- **Round 2 (4):** Your pair joins another pair. You can always see your original partner; the new pair appears only once you've bumped into them. Touching someone **links** you; the round ends when everyone is linked into one group, like a chain of hands.
- **The review:** each person is told what share of their group's work they did (real: how far their dot rolled), and that it was unsatisfactory.
- **Let go:** each person is asked to leave the company, then to return to their seat.
- **The maze of life:** when you press it on the dashboard, every phone and the projector walk out into a stone maze under a red moon, and hold there. The next group starts from that picture.

The mazes grow as more people share them: 12×12 for 2, 15×15 for 4. Many groups play at once, on a rolling basis. (The old battle is switched off; see **The Battle (switched off)** below.)

---

## The Pages

| File | Address | Who sees it |
|---|---|---|
| `index.html` | `jakegriffith.github.io/Maze-Game/` | The laptop or projector: "You are stuck in a maze, and you need to find others to make your way out.", a line that changes every 20 seconds, and a QR code drawn as a maze, all over a full-screen maze with a few black balls rolling through it. Leave it up all session. At the end, **Show finale** on the dashboard switches it to the finale (see below). |
| `phone.html` | `jakegriffith.github.io/Maze-Game/phone.html` | Players' phones. The QR code sends people here. |
| `backstage.html` | `jakegriffith.github.io/Maze-Game/backstage.html` | You, on a second laptop: the control dashboard for running a live session (see **Running a Session**). Nothing links to it. |
| `phone.html?solo` | `jakegriffith.github.io/Maze-Game/phone.html?solo` | You, while tuning: one player alone with a goal and a hidden tuning panel (press `T` or tap the top-right corner). |

The QR code always points at `phone.html` on whatever site the laptop page is open on, so it never needs updating.

**The demo page** (`jakegriffith.github.io/Maze-Game/demo/`) has quick links to the opening film (and the first one, no longer used), the beginning on a phone, and the ending. It never touches the real game.

**The laptop page** opens on a title card. Press **Begin** to play the opening film (29 seconds); it ends on the QR code. Add `?qr` to the address to go straight to the QR code. The laptop page has no buttons of its own: the film is controlled from the dashboard (play, pause, back/forward 10 seconds, skip to the QR code, back to the title card). Space and the arrow keys on the projector laptop still work as a backup. Everyone who has typed their name rolls in along the bottom with their name and sleeps until they're let in. When backstage opens **the way back**, the page switches to the night landscape on its own.

**Editing the laptop page:**
- `TITLE`, `SUBTITLE` at the top of `src/screens/display.js`: the title card (`SUBTITLE` is empty, so there's no smaller line; type one in to add it).
- The film's captions: `WORDS` (and their timing, `B`) at the top of `src/projector/opening-retraining.js`.
- "Scan with your phone.": `SCAN` in `src/projector/lobby.js`.
- `CORRIDOR`: how thick the maze-QR walls are. Every width from 0.38 to 0.72 was tested to scan at laptop, projector and "back of the room" sizes; 0.45 looks most like a maze. Thinner than 0.38 is untested, so check it with a phone first.

The maze QR keeps the three big corner squares and the small alignment square solid (scanners lock onto those) and uses the strongest error correction, so the stylised walls still scan.

---

## The Experience, Start to Finish

1. **The laptop opens on a title card**: *The Maze™*, over a slowly drifting maze with dots finding their way through it. It waits there until you press **Begin**. Then the re-training film plays: a dot is born, dropped into an office chair, and the whole office turns into a maze. *"Otherwise, we’ll have to let you go."* It ends on the QR code, with two corners of the same office on either side: one dot alone at its desk, three at the water cooler.
2. **"Hello Players!"** A welcome screen, then **"What should we call you?"** The player types a name. From this first tap on, the phone's screen stays on.
3. **Your dot is born.** The phone goes dark, a point of light beats (the phone buzzes with it), floods the screen, and a black dot appears with your name under it: *"This is you."* Then it falls asleep: *"Rest here until everyone arrives."* At the same moment, on the projector, your dot rolls in along the bottom of the QR screen with your name and goes to sleep there. Late arrivals (after Start) see *"Rest here. You'll be let in soon."*; once let in and waiting for a partner, *"Rest here. We're finding someone for you."*
4. **Start** (backstage): the sleeping dots on the projector hop away as people are let in and paired.
5. **Your dot wakes up**: blinks, stretches, looks around, hops. *"Time to find a friend."* *"You won't see anyone at first. Roll around until you bump into someone."* → **"Let's find a friend"** → *"Waiting for the other person."*
6. **The maze (Round 1).** Direction pad underneath. After 10 seconds a thin trail shows where your partner just was, never the partner themselves.
7. **You meet.** Everything holds still, your partner appears, a ring ripples out, the maze's walls fall away, and the two dots roll around each other. *"You found someone."* → *"Their name is Sam."* with both names under the dots → **Continue**.
8. **A message from The Maze™**: *"Hey, you took 1 minute and 12 seconds to find your partner. That is well below company expectations."* Continue.
9. **"Call out Sam’s name. Find them in the room and sit next to them."** Both partners press **I found my partner**; the first waits for the other.
10. **"Pick a color together!"** Each picks on their own phone. Neither is ever approved: both picks drain away and another color blooms across the screen. *"We’ve assigned you this one."* → Continue.
11. **"Waiting for another pair."** Your two colored dots side by side.
12. **Becoming four.** The other pair rolls in from the edge as rings, with their names. The four huddle, a maze grows up around them, and everyone is lifted to a different corner; the others vanish, your partner stays. Then Round 2's rules and Ready. (A pair nobody joined within 60 seconds just sees the maze grow around the two of them.)
13. **The maze (Round 2).** Your partner is always visible in your color; the other pair appears as rings once you bump into them. **"You found each other."**
14. **Your performance review**: *"You personally contributed 23.4% of your group’s work. We expect 100% from everyone."* The number is real: how far your dot rolled, out of everyone's in the group.
15. **Let go.** A few seconds apart, each phone gets: *"Hey Sam, you asked for “someone kind” in a friend. Unfortunately, you did not meet our benchmarks. We are asking you to leave the company, effective immediately."* Then the message fades and four small dots twirl like a loading sign: *"Please return to your seat. Please keep your phone on while we load our offboarding process."* There is no button. The dashboard counts them as **finished**, and they hold there until you play the ending.
16. **The maze of life.** When you press **Play the ending**, every phone and the projector play the same 20 seconds: *"Your time with the company has ended."* A button, *Exit the program*, presses itself. You walk in through a dark doorway and round one corner. Then the corridor opens out: its lines become the edges of a stone maze, a red moon comes up, and *"Welcome to the maze of life."* The words and the music go, and the picture (`images/red-moon.jpg`) holds until **Reset session**. Only the moon's glow breathes, very faintly. The words and timing are at the top of `src/ending.js`.

**How groups grow:** after Round 1 and the color, a pair joins the longest-waiting other pair to make a group of 4. If nobody is ready within **60 seconds**, the pair plays Round 2 as two.

**Sound:** everything comes from the projector laptop; the phones are silent. `audio/opening.mp3` plays with the film, `audio/game.mp3` from Start the game until the ending (round and round, 15 minutes long), and `audio/ending.mp3` with the ending. To change a track, replace the file and keep its name. The **volume slider** (bottom right of the dashboard, and of the projector when its mouse moves) controls all three while they play (`src/volume.js`).

**On the day:** see [RUNSHEET.md](RUNSHEET.md).

**When things go wrong, by themselves:**
- **A phone loses its connection:** after 4 seconds it says *"We seem to have lost you. Stay right there. We’re reconnecting you."* until it's back (`src/scenes/holding.js`). Its partner sees *"Sam has stepped away"* for up to 25 seconds, then gets a new partner.
- **A page is reloaded or closed:** it goes back to where it was, until the next Reset (`src/memory.js`).
- **No partner (an odd number):** the dot gets up and looks around. After 45 seconds it joins a waiting pair, or a group in Round 2 (up to 5).
- **Someone never taps Ready:** it goes ahead after 45 seconds.
- **Late arrivals** let themselves in once the game has started, even if the dashboard is closed.
- **The projector is reloaded:** it goes back to the QR code during the game, or to the red moon after the ending.
- **The dashboard** lists who **might need help**, and what to press.

**If someone leaves:** the rest of the group keeps playing, and the round ends when everyone still there is linked. A phone that drops its connection gets 25 seconds to come back. If you're the last one left before Round 2, you get a button to find someone else (and the dashboard can put you in a group). If you're the last one left in Round 2, you're let go straight away, like everyone else.

### The Battle (switched off)

The old battle is still in the code but switched off (`battleEnabled: false` in `src/config.js`). With it on, groups would queue for another team after Round 2, and the **Battle now** and finale buttons would come back. The rules below apply only then.

**How battles form:** after Round 2, a group waits for any other group that has also finished it. The team that arrives second is Red. If no other team arrives within 60 seconds, the game ends peacefully.

**Battle Rules.** When two players from different teams touch, it's decided in this order:
1. **Strength in numbers.** Each player counts their own teammates within `allyRadius` (3 cells), including themselves. More wins.
2. **If that's equal: whoever is moving harder into the other wins.** Only speed *toward* the other player counts, so hitting someone from the side or behind wins naturally: they aren't moving toward you.
3. **If that's within `tieMargin`: no one changes team.** Both bounce apart, each landing `bounceCells` (1.5 cells) from where they met (stopping at walls).

Someone who has just changed team can't be changed again for `conversionImmunitySeconds` (1 second), so collisions don't flip back and forth. If they lose a collision in that second, the two simply bounce apart. Every player's starting team and every team change are recorded, for the ending and a later finale.

**If you step in from backstage:** phones simply follow. A pair you merge or a battle you start moves straight to its intro screen. If you end a round, a finding round counts as found, and a battle ends with the current standings: **"Mostly Blue."** / **"Mostly Red."** for whichever team has more players right now, or **"Half Red, half Blue."** if it's even, with "You started on Red." (or Blue) underneath, as in the normal ending. The same line becomes that game's caption in the finale. Someone you remove whose phone reconnects sees "Your group carried on without you." After a Reset, every phone goes back to "Waiting for the game to begin." with its name kept.

**Screen stays on.** After the player's first tap (entering their name counts), the phone asks not to dim or lock while the game is open, waiting screens included, and asks again whenever the page comes back into view. Supported (as far as I know): Chrome, Edge and Samsung Internet on Android; Safari on iPhone from iOS 16.4 (and in a home-screen web app from iOS 18.4); Firefox from version 126. On anything older, phones just behave as before, so players should still keep the screen awake themselves.

All wording lives in `src/screens/` and `src/main.js` and can be changed freely. Lines you're most likely to change are constants at the top of their file:
- `WELCOME_TITLE`, `WELCOME_BODY` in `src/screens/entry.js` (the welcome screen right after scanning)
- `NAME_HINT` in `src/screens/entry.js` (under "What should we call you?")
- `INTRO_TEXT`, `INTRO_BUTTON` in `src/screens/instructions.js` (the "little dot" screen before the first maze)
- `COLOUR_TITLE`, `COLOUR_BODY` in `src/screens/colour.js` (choosing a color together)
- `QUESTION_TITLE`, `QUESTION_TEXT`, `QUESTION_DONE`, `WAIT_FOR_GROUP` in `src/screens/question.js` (the group question)
- `SEEK_TITLE`, `SEEK_BODY`, `SEEK_BUTTON` in `src/screens/round2.js` (finding your partner in the room)
- `CHECKIN_TEXT`, `WORK_TEXT`, `REJECT_TEXT`, `SEAT`, `OFFBOARDING` in `src/whispers.js` (too slow, your review, being let go, back to your seat)
- `FINAL_WAIT` in `src/screens/final.js` (waiting for the way back)
- The way back's words: `SAY`, `HINT`, `ARRIVE`, `ALL_HOME`, `SEAT`, `LOOK` at the top of `src/scenes/light.js`
- The other scenes' words sit at the top of each file in `src/scenes/` (arrive.js, meeting.js, bloom.js, four.js); the resting lines before Round 1 are `REST_*` in `src/main.js`
- `KEEP_OPEN` in `src/screens/waiting.js` (on every waiting screen)
- `ENDING_ALL`, `ENDING_MOSTLY`, `ENDING_EVEN`, `ENDING_STARTED` in `src/screens/battle.js` (battle endings and finale captions)
- `TITLE`, `SUBTITLE`, `FINALE_EMPTY` in `src/screens/display.js` (laptop page)

Every tunable number is in `src/config.js`:
- `mazeSizes`, `maxGroup`, `mergeWaitSeconds`: maze sizes, group size, waiting time
- `ballSize`, `speed`: ball size and top speed (in maze cells)
- `pairColours`: the six colors a pair can choose from
- The way back's feel (speed, trampoline bounce, how long night takes to fall) is at the top of `src/scenes/light.js`; each scene's timing is at the top of its own file in `src/scenes/`
- `duskSeconds`, `finalGrid`, `finalViewCells`, `finalHoleRadius`, `finalWriteHz`: left over from the old big maze, no longer used
- `battleEnabled` (false): switch the old battle (and finale) back on
- `showPeacefulInFinale` (true): include peaceful groups in the finale
- `trailDelaySeconds` (10), `trailLagSeconds` (1.5), `trailLengthSeconds` (2.5): the Round 1 trail: when it starts, how far behind the partner it runs, and how long it is
- `accelSeconds` (1.0): how long holding a direction takes to reach top speed in the battle
- `accelerateAllRounds` (false): set to true to make Rounds 1–2 speed up gradually too
- `colourTakenChance` (1): how often both color picks are rejected (1 = always)
- `allyRadius` (3), `tieMargin` (0.5), `bounceCells` (1.5), `conversionImmunitySeconds` (1.0): the battle rules above
- `conversionNoticeSeconds` (3): how long "You're on Blue now." stays above the pad
- `red`, `blue`: team colours

---

## Running a Session (backstage.html)

Open `backstage.html` on a second laptop. Rounds still run by themselves inside each group; the dashboard is for starting, watching and fixing. It redraws once a second. There's no password, so just don't share the address.

The top of the dashboard is **the show, in order**: five numbered steps, each with a line saying what's happening now and a plain explanation. The step you're on is highlighted.

1. **Reset session** (click twice to confirm). Clears everything from last time; every open phone goes back to the beginning.
2. **The opening film.** Buttons: *Play the opening from the start*, *Pause* / *Carry on playing*, *Back 10 s*, *Forward 10 s*, *Skip to the QR code*, *Back to the title card*. The status line says what the projector is showing ("Playing the film: 0:42 of 1:36"), or that the projector page isn't open.
3. **Start.** People who scan in wait at the gate (listed under *At the gate*). Press Start when most are in: everyone is paired and Round 1 begins. Later arrivals are let in by themselves.
4. **Is everyone finished?** A live count: *31 finished · 6 still playing · 2 waiting*. *Waiting* means they aren't in a group: pair them, or put them in one. If a pair is stuck finding each other in the room or picking a color, press **Move them on** on its row.
5. **The ending: out into the maze of life.** Press **Play the ending** twice, once people are back in their seats. It takes everyone at once, wherever they are, and can't be stopped. Afterwards the red moon holds on every phone and the projector until you press **Reset session**, so don't press that until the next group has taken over. The music comes from the projector laptop and fades out as the picture settles; phones are silent.

**What you can see:**
- **The steps**: what the projector shows, whether the game has started, and how many people have finished.
- **Lobby**: Holding, the person waiting for a partner, people left *alone* when their partner left, pairs waiting to merge and teams waiting for a battle (each with its 60-second countdown).
- **Rooms**: one row per group: names (● connected, ○ dropped out; battle dots in each player's current team colour, with "(was Red)" after anyone who changed team), the round, what they're doing (getting ready 2/4, playing, found, waiting), and how long they've been in this round.

**Fixing things** (tick the boxes, then press a button at the top):

| Button | Tick | What happens |
|---|---|---|
| **Pair these two people** | two people (gate, Holding, alone, or waiting for a partner) | They start Round 1 together. |
| **Join these two pairs** | two pairs that have found each other | They become a group of 4 in Round 2. |
| **Put them in this group** | one person (alone, late, or the odd one out) + a pair or group | They join it. If the group is waiting between rounds, they wait with them. |

Buttons on each row:
- **Stop waiting** (lobby): a pair waiting to merge carries on to Round 2, or a team waiting for a battle gets the peaceful ending, without waiting out the 60 seconds.
- **End this round** (room): a finding round counts as found; a battle ends as it stands ("Mostly Blue." / "Mostly Red.", or "Half Red, half Blue." if even).
- **Remove** (next to a ○): takes someone who dropped out out of their room for good.

### The Finale (switched off with the battle)

This only applies while the battle is switched on; otherwise its buttons are hidden and the way back takes its place on the projector.

Every battle is recorded as it's played: each player's path (about 4 points a second), their name, the team they started on, and where and when they changed team. Groups that end peacefully (no other team came) are recorded from their Round 2. Recordings belong to the session, not the room, so they survive after rooms are deleted. **Reset session** clears them.

**Show finale** turns the laptop page into one tile per finished game, arranged to fill the screen, whether there's 1 or 8:
- the maze in thin grey lines;
- each player's path in the colour of the team they were on *at that moment*, so a path turns from red to blue where they were brought over;
- a small ring at each team change;
- one line underneath: **"Everyone is Blue."**, **"Everyone is Red."** or **"Found each other."** (peaceful groups, whose paths are black).

If more games finish while it's showing, their tiles appear straight away. Nothing moves or animates. To leave peaceful groups out, set `showPeacefulInFinale` to `false` in `src/config.js`. The line shown before any game has finished ("No games yet.") is `FINALE_EMPTY` at the top of `src/screens/display.js`.

**Firebase rules:** nothing to paste. Everything new lives under `/lobby`, which the existing rules already allow.

---

## Visual Language

Like a Kindle: black on off-white (`#f5f0e8`), Georgia serif only, thin lines, large type, lots of whitespace. No color (except each pair's chosen color, and Red and Blue in the battle) and no shadows. Inside the mazes, changes happen instantly, like an e-ink refresh. The story moments between rounds are cinematic: words fade in and out, dots breathe, hop and roll, and the way back is a night scene with a soft glow and stars. Designed for a phone in portrait first.

---

## Putting It Online (GitHub Pages)

There's no build step. GitHub Pages serves the files exactly as they are, for free, with nothing added to the page. (Netlify started putting a "Powered by Netlify" badge on new free sites in August 2026, and it covered the direction pad, so we moved.)

Live at **https://jakegriffith.github.io/Maze-Game/** (repository: [github.com/jakegriffith/Maze-Game](https://github.com/jakegriffith/Maze-Game)).

Claude publishes changes automatically: after each change it saves a new version to GitHub (`git commit` + `git push`), and the site updates within a minute or two. Every past version is kept on GitHub.

To publish by hand from Terminal:
```
cd ~/Desktop/"Maze Game"
git add -A
git commit -m "What changed"
git push
```

---

## Testing on Your Laptop

The pages need to be served by a small web server. Double-clicking the HTML files won't work.

```
cd ~/Desktop/"Maze Game"
python3 -m http.server 8000
```

Then open:
- `http://localhost:8000/` for the laptop QR screen
- `http://localhost:8000/phone.html` for the game

To test two players on one laptop, open `phone.html` in a normal window **and** in a private/incognito window. Two normal tabs share one anonymous ID and can't be paired with each other. Move with the arrow keys or by clicking the direction pad.

Phones can't open `localhost`, so test real phones on the GitHub Pages site. Press `Ctrl + C` in Terminal to stop the server.

---

## Firebase

Firebase Realtime Database lets the two phones share positions live. It's already set up for project `maze-game-6afe4`:
- Keys are in `src/firebase-config.js`. They aren't secret; the database rules protect the data.
- **Anonymous** sign-in is enabled (Authentication → Sign-in method). Players never make accounts.
- The rules in `database.rules.json` are published (Realtime Database → Rules). Only people using the game can read or write.

Firebase and the QR library load straight from the internet (see the `importmap` at the top of each HTML file), which is why no install or build is needed.

To watch a session live, open the Firebase console → **Realtime Database → Data**.

### Database Layout

```
/lobby/waiting              one slot: the person waiting for a Round 1 partner
/lobby/groups/{roomId}      pairs waiting to merge after Round 2: size, stage, since
/lobby/battles/{roomId}     teams waiting for an opponent after Round 2: size, stage, since
/lobby/session              open, startedAt, epoch (set by backstage; missing = not started)
/lobby/people/{uid}         people not in a room: name, since (+ alone, or let / room from backstage)
/lobby/rooms/{roomId}       list of rooms, so backstage can find them
/lobby/session/showFinale   true while the laptop page shows the finale
/lobby/finished/{uid}        who has reached their results: name, at (Reset clears it)
/lobby/moves/{uid}           backstage put the odd one out in this room (Reset clears it)
/lobby/session/final        (unused) the way back: open, roomId, seed, grid, at, home (set by backstage)
/lobby/finale/{gameId}      one recorded game, kept all session (Reset clears it):
  kind                      "battle" or "peace"
  seed, grid                to redraw its maze
  at, result                when it started; its closing line ("Everyone is Blue.")
  players/{uid}             name, startTeam,
                            path/{c0000…}: chunks of [t, x, y, …] (t in tenths of a second,
                                           x and y in tenths of a cell), about 4 a second
                            switches: [t, x, y, team, …] for each team change

/rooms/{roomId}             one room per group or battle (a fresh id every merge)
  stage                     current round, 1–4
  stageAt                   when this round began
  grid                      maze size for this round
  mode                      "battle" in the Round 4 room
  next                      set when this group has moved into a new room
  ended                     "peace" if no other team arrived
  players/{uid}             name, slot, x, y, vx, vy, stage, ready
                            battle also: team (current), startTeam, teamSize, convertedAt
  links/{stage}/{a__b}      true once those two balls have touched (finding rounds)
  found/{stage}             true once everyone is linked into one group
  changes/{id}              battle: every team change: uid, from, to, by (the winner), at
  bounces/{uid}             battle: where that player lands after a head-on tie: x, y, id
  winner                    "red", "blue" or "tie" if backstage ended the battle
  colour                    the color a pair is choosing (after Round 2)
  players/{uid}/colour, pair, colourReady   the pair's chosen color, and which pair they came from
  players/{uid}/discussed   true once they've tapped "We're done discussing."

/rooms/{wayBackRoomId}/players/{uid}   the way back: name, colour, x (place on the road), done, doneAt, gone
                            (each phone writes only its own; phones and the projector read them all)
  removed/{uid}             true if backstage removed that player
```

Each round's maze is built from `{roomId}-{stage}` at the room's `grid` size, so every phone in a group gets the same maze. Positions and speeds are stored in maze cells, not pixels, so phones with different screen sizes agree. When a phone disconnects, its player is marked `gone` (shown as ○ backstage) and the rest of the group carries on without them. If it reconnects in time, it picks up where it was. The last one to leave deletes the room.

A Reset clears every room on the list. Rooms from before the dashboard existed aren't on the list; they're harmless, and you can delete them by hand in the Firebase console if you like.

---

## How the Code Is Organised

```
index.html              Laptop / projector page (QR code + live waiting line)
phone.html              Phone page (all game screens + styles)
backstage.html          Control dashboard (styles)
database.rules.json     Firebase security rules (copy into the console)
src/
  main.js               Phone: decides solo vs multiplayer, runs the whole Round 1–4 journey incl. the battle
  config.js             Every tunable number (maze size, ball speed, group sizes, wait time…)
  maze.js               Generates a maze from a seed, so both phones get the same one
  game.js               Draws the maze and balls (linked rings / team colours); walls and movement
  input.js              Game Boy-style direction pad under the maze (+ arrow keys)
  tuning.js             Hidden tuning panel (solo only)
  router.js             Shows one screen at a time
  firebase.js           Connects to Firebase
  firebase-config.js    Firebase keys
  multiplayer.js        Pairs players, merges groups, shares positions, records links, start gate
  backstage.js          The dashboard: draws the lobby and rooms, handles the buttons
  admin.js              What the dashboard's buttons do to the database
  screens/
    display.js          Laptop QR screen
    entry.js            "What should we call you?"
    waiting.js          "Waiting for someone." / "Waiting for Sam."
    instructions.js     Round 1 instructions
    round2.js           Partner's name + Round 2 instructions + Ready
    group.js            Round 2: who's in your group + instructions + Ready
    battle.js           Round 4: your team, the rules + Ready
    message.js          "You found someone.", the ending, "…left.", errors
```

---

## Status

**Built and checked**
- Laptop page (title, film, QR), phone game and solo demo, all running with no build step
- Rounds 1–3 with pairs merging into groups of 4, mazes growing 12 → 15
- Round 4 battle (team changes, no knockouts), 4 vs 4 on an 18×18 maze: tested end to end with 8 simulated phones against the real Firebase.
  - A lone Red charging at 6.3 cells/s into a still Blue with 2 Blues nearby joined Blue (numbers beat speed), saw "You're on Blue now." and kept playing in blue on every phone.
  - With equal numbers, a moving Red hitting a still Blue brought them onto Red.
  - An even head-on hit at top speed bounced both 3 cells apart with no change.
  - Bringing everyone onto one team showed "Everyone is Blue." on all 8 phones, each with the right "You started on …".
- A player leaving mid-round (the rest carry on), and the 60-second carry-on when no group arrives
- New ending (pair color, Round 3 partner, the question, the big maze): tested end to end with 8 simulated phones, the dashboard and the projector page against the real Firebase. A color tapped on one phone showed as chosen on the partner's phone, and both Ready taps led to a merge. In Round 3 every phone showed only its original partner (solid, in the pair color) until it touched someone from the other pair, who then appeared as a ring. After 3 of 4 tapped "We're done discussing." they waited; the 4th tap sent the whole group to "Waiting for the big maze." Open the big maze moved them in and switched the projector; a group finishing later went straight in. All 8 were in one 35×35 maze in their 4 pair colors; the phone view was 9 cells across and the ball never crossed a wall; three players walked to the hole and saw "You made your way out." (dashboard: "5 in, 3 out."). Reset brought every phone back to the gate and the projector back to the QR code. All the new screens fit iPhone 14 and iPhone SE sizes.
- Round 1 trail: tested with two phones (separate browser profiles) against the real Firebase. Nothing appeared for the first 30 seconds (the delay at the time; it's now 10) while the partner moved. After that, a trail about 7 cells long appeared, its newest end about 4 cells behind the partner, thinning toward its old end. When the partner stopped, it caught up and was gone within about 4 seconds.
- Finale: a real game recorded from two phones (a pair that ended peacefully: about 4 points a second per player, "Found each other."), plus sample battles written in exactly the phones' format (several team changes, one ended from backstage as "Mostly Red."). Checked at 1, 2, 3, 4 and 5 games on a 1440×900 screen: tiles fit (1, 2, 3, 2 and 3 columns), every team-change ring sits where a path turns from one colour to the other, new games appear while it's showing, Hide brings back the QR code, and Reset clears it all. **Not tested end to end:** a live 8-phone battle being recorded (Firebase was refusing new test accounts at the time). That code works the same way as the peaceful recording, and it can't stop the game if something goes wrong.
- Screen-on (wake lock): asked for after the first tap, asked again when the page comes back into view, and no errors on a browser without it.
- Phone screens checked at iPhone 14 and iPhone SE sizes: name screen with its hint, Round 1 brief, battle rules and a waiting screen all fit.
- Cinematic story (Dec 2026): the opening film, arrivals on the QR screen, the dot's birth and waking, the meeting, the color bloom, becoming four, the question circle and the way back to the light. Tested end to end with 4 simulated phones, the dashboard and the projector against the real Firebase: Reset, Start, pairing, both pairs meeting, choosing a color, merging into a group of 4, Round 3, the question, Open the way back, everyone rolling to the light, and the ending starting by itself with everyone rising as stars. No errors. Each scene was also checked at phone size. **Not yet tried on real phones or a real projector.**
- Backstage dashboard: tested with 8 simulated phones against the real Firebase. The gate held everyone until Start, Start paired them (odd one out waited), late arrivals sat in Holding until let in, and Let everyone in, Pair now, End round (finding and battle), Merge now, Remove, Move here, Send on now, Battle now and Reset all worked. Begin again leads to Holding, and the laptop's live line counted correctly. A separate run without the dashboard (two pairs merging by themselves, then the peaceful ending) still worked as before.

### What's Left

1. **Play it with real phones:** 2, then 4, then the way back with everyone, with the projector showing the film and the QR screen.
2. **Artistic decisions:**
   - Wording of every screen, especially the battle rules and its ending.
   - Round 1 trail timing: `trailDelaySeconds`, `trailLagSeconds`, `trailLengthSeconds`.
   - Battle feel: `accelSeconds`, `allyRadius`, `tieMargin`, `bounceCells`.
   - Maze sizes (`mazeSizes` in `src/config.js`).
   - Is 60 seconds the right wait for another group or team (`mergeWaitSeconds`)?
   - Team colours (`red`, `blue` in `src/config.js`).
3. **Try the dashboard once with real phones** before the class, including Reset, the film buttons and Play the ending.

### Things to Know on the Day
- Press **Reset session** backstage before people arrive, then **Start** when you're ready.
- If a phone locks or switches apps mid-game, its connection may drop. The group carries on without them, and the phone rejoins if it reconnects in time. Ask players to keep the game open.
- With an odd number of players, one person waits until someone new scans.
- Many groups can play at once, each in its own private maze. Firebase's free plan allows 100 phones connected at once.
- Groups finish at different times. Step 4 on the dashboard counts them, and says "Everyone is finished." when they are.
- Firebase limits how many new anonymous sign-ins can come from one internet address in a short time. A class is nowhere near it, but heavy automated testing can hit it (phones then show "Could not connect."); it clears on its own.
- **After any update, hard-reload the dashboard and the projector page** with Cmd+Shift+R (Ctrl+Shift+R on Windows). GitHub Pages lets browsers keep files for 10 minutes, so a page that was already open (or a normal reload) can keep running the old version. The dashboard shows its version in the header and, every 30 seconds, checks the live site: if a newer version is out, a banner says so. Phones: have people refresh or rescan.
