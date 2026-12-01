# Maze

A phone game about belonging, made for a digital storytelling class. It moves from disembodiment to embodiment, from two strangers to a group, and finally to a group facing another group.

People in the same room scan a QR code on a shared screen. Each gets a maze on their own phone and rolls a small ball through it.

- **Round 1 (2 people):** Find your partner. You don't know who they are, you can't see them, and you can't talk. At first you drift alone; after 30 seconds you begin to sense them: a faint trail of where they just were.
- **Round 2 (same 2):** You learn their name and may call out loud (but not look at each other's screens).
- **Round 3 (4):** Your pair joins another pair. Touching someone **links** you; the round ends when everyone is linked into one group, like a chain of hands. You only see people you've linked with.
- **Round 4: the battle.** Your group of 4 becomes a team, **Red** or **Blue**, facing another group of 4 in one maze. Everyone can see everyone. No one is knocked out: when Red and Blue collide, the winner brings the other player onto their team. Being near your team matters more than reflexes. It ends when everyone is on one team.

The maze grows as more people share it: 12×12 for 2, 15×15 for 4, 18×18 for the 4-vs-4 battle. A battle needs 8 people; bigger audiences simply run several games side by side. Many groups play at once, on a rolling basis.

---

## The Pages

| File | Address | Who sees it |
|---|---|---|
| `index.html` | `jakegriffith.github.io/Maze-Game/` | The laptop or projector: "You are stuck in a maze, and you need to find others to make your way out.", a line that changes every 20 seconds, and a QR code drawn as a maze, all over a full-screen maze with a few black balls rolling through it. Leave it up all session. At the end, **Show finale** on the dashboard switches it to the finale (see below). |
| `phone.html` | `jakegriffith.github.io/Maze-Game/phone.html` | Players' phones. The QR code sends people here. |
| `backstage.html` | `jakegriffith.github.io/Maze-Game/backstage.html` | You, on a second laptop: the control dashboard for running a live session (see **Running a Session**). Nothing links to it. |
| `phone.html?solo` | `jakegriffith.github.io/Maze-Game/phone.html?solo` | You, while tuning: one player alone with a goal and a hidden tuning panel (press `T` or tap the top-right corner). |

The QR code always points at `phone.html` on whatever site the laptop page is open on, so it never needs updating.

**Editing the laptop page** (all at the top of `src/screens/display.js`):
- `TITLE`: the big heading ("You are stuck in a maze, and you need to find others to make your way out.").
- `LINES`: the sentences that take turns under it, in order. Add, remove or reword them freely.
- `ROTATE_SECONDS`: how long each line stays up. It changes instantly, with no fade.
- `LIVE_NONE`, `LIVE_ONE`, `LIVE_MANY`: the small live line under the rotating one, showing how many people are waiting to play ("Someone is waiting for a partner." / "3 people are waiting."). Empty when nobody is waiting.
- The background maze and its rolling balls: `displayBalls` (6), `displayBallSpeed` (2 cells a second) and `displayCellPx` (56, the size of a maze cell on screen) in `src/config.js`. A new maze is drawn each time the page loads. The balls pass behind the words and the QR code, which sit on solid panels so the code always scans. This page is the one place where things move smoothly.
- `CORRIDOR`: how thick the maze-QR walls are. Every width from 0.38 to 0.72 was tested to scan at laptop, projector and "back of the room" sizes; 0.45 looks most like a maze. Thinner than 0.38 is untested, so check it with a phone first.

The maze QR keeps the three big corner squares and the small alignment square solid (scanners lock onto those) and uses the strongest error correction, so the stylised walls still scan.

---

## The Experience, Start to Finish

1. **The laptop shows "You are stuck in a maze, and you need to find others to make your way out."** next to a QR code, over a maze with balls rolling through it.
2. **"Hello Players!"** *"Welcome to the game of life. Try your best to find one other person in the maze."* A welcome screen with a Continue button, shown once, right after scanning (not again after "Begin again"). Then **"What should we call you?"**, with a smaller line under it: *"Someone will call out for you by this name."* The player types a name. From this first tap on, the phone's screen stays on (see **Screen stays on** below).
3. **"Waiting for the game to begin."** Every waiting screen also says, in small type, *"Keep this screen open."* Nobody is paired until you press **Start** backstage. Anyone who arrives after Start sees **"Waiting to be let in."** until you let them in.
4. **"Waiting for someone."** They're paired with the next person let in (with an odd number, one person waits here).
5. **"Round 1."** Someone else is in this maze, starting from the far corner. You won't be able to see them, so try to find them anyway. *After a while, you may sense them.* You'll know when you bump into each other. Both tap Begin.
6. **The maze.** A cross-shaped direction pad sits underneath. Hold a direction to roll; let go to coast to a stop. Pressing between two arms moves diagonally. For the first 30 seconds you're alone. After that, whenever your partner moves you see a short thin black line where they *just were*, never the partner themselves. It starts 1.5 seconds behind them, reaches back about 2.5 seconds, and thins away at its old end. When they stop, it catches up and disappears, so it only ever shows movement.
7. **"You found someone."** Continue.
8. **"Their name is Sam."** Round 2 instructions: you may call out to each other, but don't look at each other's screens. Ready → **"Waiting for Sam."**
9. **Round 2**, then **"You found Sam."** Continue.
10. **"Waiting for others to join you."** The pair waits for another pair.
11. **"Round 3. Your group: Sam, Ana, Ben and you."** Everyone starts apart in a new, bigger maze. You can only see someone once you've bumped into them. Call out. Ready → **"Waiting for everyone."**
12. **The maze.** Your ball is solid. People you've linked with appear as thin hollow rings, joined by thin lines. The round ends when everyone is linked: **"You found each other."**
13. **"Waiting for another team."** Your 4 wait for another group that has finished Round 3.
14. **"Round 4. The battle. You are on Red."** It lists your team and how many are on the other side, then the rules: *"No one is out. Win a hit and they join your team. Stay close to your team. Hit from the side."* Ready.
15. **The battle.** Red starts down the left edge, Blue down the right. Everyone is visible in their team colour, and your own ball has a thin black ring so you can find it. Holding a direction builds speed over about a second; letting go coasts to a stop. When you collide with someone from the other team (see **Battle Rules** below), the loser joins the winner's team straight away: their ball changes colour on every phone and they play on for their new team, with a short line above their pad: **"You're on Blue now."**
16. **"Everyone is Blue."** (or Red) when every player still connected is on one team, with **"You started on Red."** (or Blue) underneath. Begin again returns to the name screen, and from there to Holding.
17. **The finale** (at the end of the session, when you press **Show finale**): the projector shows a map of how everyone moved, one tile per game.

**How groups grow:** after Round 2, a pair joins the longest-waiting other pair to make a group of 4. If nobody is ready within **60 seconds**, the pair carries on to Round 3 as a pair.

**How battles form:** after Round 3, a group waits for any other group that has also finished Round 3. Teams don't have to be the same size; a lone pair can battle a 4. The team that arrives second is Red. If no other team arrives within **60 seconds**, the game ends peacefully: **"You found each other. All 4 of you."**

**If someone leaves:** the rest of the group keeps playing, and the round ends when everyone still there is linked. If you're the last one left, you see **"The other person left."**, **"Sam left."** or **"Everyone else left."** and a button to find someone new. Every waiting screen also has a small **Leave** link.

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
- `KEEP_OPEN` in `src/screens/waiting.js` (on every waiting screen)
- `ENDING_ALL`, `ENDING_MOSTLY`, `ENDING_EVEN`, `ENDING_STARTED` in `src/screens/battle.js` (battle endings and finale captions)
- `TITLE`, `LINES`, `LIVE_*`, `FINALE_EMPTY` in `src/screens/display.js` (laptop page)

Every tunable number is in `src/config.js`:
- `mazeSizes`, `maxGroup`, `mergeWaitSeconds`: maze sizes, group size, waiting time
- `ballSize`, `speed`: ball size and top speed (in maze cells)
- `showPeacefulInFinale` (true): include peaceful groups in the finale
- `trailDelaySeconds` (30), `trailLagSeconds` (1.5), `trailLengthSeconds` (2.5): the Round 1 trail: when it starts, how far behind the partner it runs, and how long it is
- `accelSeconds` (1.0): how long holding a direction takes to reach top speed in the battle
- `accelerateAllRounds` (false): set to true to make Rounds 1–3 speed up gradually too
- `allyRadius` (3), `tieMargin` (0.5), `bounceCells` (1.5), `conversionImmunitySeconds` (1.0): the battle rules above
- `conversionNoticeSeconds` (3): how long "You're on Blue now." stays above the pad
- `red`, `blue`: team colours

---

## Running a Session (backstage.html)

Open `backstage.html` on a second laptop. Rounds still run by themselves inside each group; the dashboard is for starting, watching and fixing. It redraws once a second. There's no password, so just don't share the address.

1. **Before the class:** press **Reset session** (it asks you to click **Confirm reset**). This clears every room and puts the gate back up.
2. **People scan in** and wait at the gate. They're listed under *At the gate*.
3. **Press Start.** Everyone at the gate is paired.
4. **Late arrivals** appear under *Holding*. Press **Let in** next to a name, or **Let everyone in**.

5. **At the end**, press **Show finale**. The laptop page switches straight from the QR code to the finale. **Hide finale** switches it back.

**What you can see:**
- **Header**: whether the session is open, and how many games have been recorded for the finale (and how many are still being played).
- **Lobby**: Holding, the person waiting for a partner, people left *alone* when their partner left, pairs waiting to merge and teams waiting for a battle (each with its 60-second countdown).
- **Rooms**: one row per group: names (● connected, ○ dropped out; battle dots in each player's current team colour, with "(was Red)" after anyone who changed team), the round, what they're doing (getting ready 2/4, playing, found, waiting), and how long they've been in this round.

**Fixing things** (tick the boxes, then press a button at the top):

| Button | Tick | What happens |
|---|---|---|
| **Pair now** | two people (gate, Holding, alone, or waiting for a partner) | They start Round 1 together. |
| **Merge now** | two pairs in Round 2 or 3 | They become a group of 4 in Round 3. |
| **Battle now** | two groups (or pairs) in Round 2 or 3 | Red vs Blue. The first one you ticked is Red. |
| **Move here** | someone alone + a pair or group | They join it. If the group is waiting between rounds, they wait with them. |

Buttons on each row:
- **Send on now** (lobby): a pair waiting to merge carries on to Round 3, or a team waiting for a battle gets the peaceful ending, without waiting out the 60 seconds.
- **End round** (room): a finding round counts as found; a battle ends as it stands ("Mostly Blue." / "Mostly Red.", or "Half Red, half Blue." if even).
- **Remove** (next to a ○): takes someone who dropped out out of their room for good.

### The Finale

Every battle is recorded as it's played: each player's path (about 4 points a second), their name, the team they started on, and where and when they changed team. Groups that end peacefully (no other team came) are recorded from their Round 3. Recordings belong to the session, not the room, so they survive after rooms are deleted. **Reset session** clears them.

**Show finale** turns the laptop page into one tile per finished game, arranged to fill the screen, whether there's 1 or 8:
- the maze in thin grey lines;
- each player's path in the colour of the team they were on *at that moment*, so a path turns from red to blue where they were brought over;
- a small ring at each team change;
- one line underneath: **"Everyone is Blue."**, **"Everyone is Red."** or **"Found each other."** (peaceful groups, whose paths are black).

If more games finish while it's showing, their tiles appear straight away. Nothing moves or animates. To leave peaceful groups out, set `showPeacefulInFinale` to `false` in `src/config.js`. The line shown before any game has finished ("No games yet.") is `FINALE_EMPTY` at the top of `src/screens/display.js`.

**Firebase rules:** nothing to paste. Everything new lives under `/lobby`, which the existing rules already allow.

---

## Visual Language

Like a Kindle: black on off-white (`#f5f0e8`), Georgia serif only, thin lines, large type, lots of whitespace. No color (except the Red and Blue team colours in the battle), gradients, shadows or animation (except the balls rolling through the laptop page's background maze). Changes happen instantly, like an e-ink refresh. Designed for a phone in portrait first.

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
/lobby/battles/{roomId}     teams waiting for an opponent after Round 3: size, stage, since
/lobby/session              open, startedAt, epoch (set by backstage; missing = not started)
/lobby/people/{uid}         people not in a room: name, since (+ alone, or let / room from backstage)
/lobby/rooms/{roomId}       list of rooms, so backstage can find them
/lobby/session/showFinale   true while the laptop page shows the finale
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
    group.js            Round 3: who's in your group + instructions + Ready
    battle.js           Round 4: your team, the rules + Ready
    message.js          "You found someone.", the ending, "…left.", errors
```

---

## Status

**Built and checked**
- Laptop QR page, phone game and solo demo, all running with no build step
- Rounds 1–3 with pairs merging into groups of 4, mazes growing 12 → 15
- Round 4 battle (team changes, no knockouts), 4 vs 4 on an 18×18 maze: tested end to end with 8 simulated phones against the real Firebase.
  - A lone Red charging at 6.3 cells/s into a still Blue with 2 Blues nearby joined Blue (numbers beat speed), saw "You're on Blue now." and kept playing in blue on every phone.
  - With equal numbers, a moving Red hitting a still Blue brought them onto Red.
  - An even head-on hit at top speed bounced both 3 cells apart with no change.
  - Bringing everyone onto one team showed "Everyone is Blue." on all 8 phones, each with the right "You started on …".
- A player leaving mid-round (the rest carry on), and the 60-second carry-on when no group arrives
- Round 1 trail: tested with two phones (separate browser profiles) against the real Firebase. Nothing appeared for the first 30 seconds while the partner moved. After that, a trail about 7 cells long appeared, its newest end about 4 cells behind the partner, thinning toward its old end. When the partner stopped, it caught up and was gone within about 4 seconds.
- Finale: a real game recorded from two phones (a pair that ended peacefully: about 4 points a second per player, "Found each other."), plus sample battles written in exactly the phones' format (several team changes, one ended from backstage as "Mostly Red."). Checked at 1, 2, 3, 4 and 5 games on a 1440×900 screen: tiles fit (1, 2, 3, 2 and 3 columns), every team-change ring sits where a path turns from one colour to the other, new games appear while it's showing, Hide brings back the QR code, and Reset clears it all. **Not tested end to end:** a live 8-phone battle being recorded (Firebase was refusing new test accounts at the time). That code works the same way as the peaceful recording, and it can't stop the game if something goes wrong.
- Screen-on (wake lock): asked for after the first tap, asked again when the page comes back into view, and no errors on a browser without it.
- Phone screens checked at iPhone 14 and iPhone SE sizes: name screen with its hint, Round 1 brief, battle rules and a waiting screen all fit.
- Backstage dashboard: tested with 8 simulated phones against the real Firebase. The gate held everyone until Start, Start paired them (odd one out waited), late arrivals sat in Holding until let in, and Let everyone in, Pair now, End round (finding and battle), Merge now, Remove, Move here, Send on now, Battle now and Reset all worked. Begin again leads to Holding, and the laptop's live line counted correctly. A separate run without the dashboard (two pairs merging by themselves, then the peaceful ending) still worked as before.

### What's Left

1. **Play it with real phones:** 2, then 4, then 8 for a battle.
2. **Artistic decisions:**
   - Wording of every screen, especially the battle rules and its ending.
   - Round 1 trail timing: `trailDelaySeconds`, `trailLagSeconds`, `trailLengthSeconds`.
   - Battle feel: `accelSeconds`, `allyRadius`, `tieMargin`, `bounceCells`.
   - Maze sizes (`mazeSizes` in `src/config.js`).
   - Is 60 seconds the right wait for another group or team (`mergeWaitSeconds`)?
   - Team colours (`red`, `blue` in `src/config.js`).
3. **Try the dashboard once with real phones** before the class, including Reset and Show finale.

### Things to Know on the Day
- Press **Reset session** backstage before people arrive, then **Start** when you're ready.
- If a phone locks or switches apps mid-game, its connection may drop. The group carries on without them, and the phone rejoins if it reconnects in time. Ask players to keep the game open.
- With an odd number of players, one person waits until someone new scans.
- Many groups can play at once, each in its own private maze. Firebase's free plan allows 100 phones connected at once.
- Battles line up by themselves now: with the start gate, everyone begins together, so groups tend to finish Round 3 around the same time and are matched automatically. If one group finishes much later, start their battle yourself with **Battle now** (or send a waiting team on with **Send on now**). No need to start people in waves.
- Firebase limits how many new anonymous sign-ins can come from one internet address in a short time. A class is nowhere near it, but heavy automated testing can hit it (phones then show "Could not connect."); it clears on its own.
- After publishing an update, wait about 10 minutes (or refresh each phone) before playing. Phones can hold on to old files for a few minutes.
