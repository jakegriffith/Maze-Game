export const config = {
  // Must match version.txt (both bumped on every push). The dashboard compares
  // them to tell you when it's running an old copy and needs a hard reload.
  version: '2026-12-14.1',

  // Maze
  gridSize: 12,        // cells per side in solo mode (multiplayer: see mazeSizes)
  wallThickness: 2,    // px (drawn line width)
  seed: 'hello',       // any string

  // Ball — sized and paced relative to a maze cell, so it fits any maze size
  ballSize: 0.31,      // ball radius as a fraction of a cell (0.31 ≈ 10px on a 12×12 phone maze)
  speed: 6.8,          // cells per second while holding a direction
  friction: 0.92,      // velocity multiplier per frame (higher = less friction)
  accelSeconds: 1.0,   // battle: seconds of holding a direction to reach top speed
  accelerateAllRounds: false,  // true = Rounds 1–3 speed up gradually too

  // Fog of war (0 = no fog / unlimited)
  visibleRadius: 0,

  // Round 1: after a while you start to sense your partner — a short thin
  // trail of where they just were (their ball stays invisible)
  trailDelaySeconds: 10,   // from the start of Round 1 until trails appear
  trailLagSeconds: 1.5,    // the trail's newest point is where they were this long ago
  trailLengthSeconds: 2.5, // …and it reaches back this much further

  // Laptop page background: a maze with balls rolling through it
  // (the one place things move smoothly — user-requested)
  displayBalls: 6,         // how many balls
  displayBallSpeed: 2,     // cells per second
  displayCellPx: 56,       // rough size of a maze cell on screen, in pixels

  // Finale (laptop page, shown from backstage): one tile per recorded game
  showPeacefulInFinale: true,  // include groups that ended peacefully (drawn in black)

  // Multiplayer: the maze grows as more people share it.
  // [up to this many players, cells per side]
  mazeSizes: [
    [2, 12],   // a pair
    [4, 15],   // a group of 4
    [8, 18],   // a battle, 4 vs 4
    [12, 22],  // bigger battles (if teams ever arrive larger)
  ],

  // After Round 1 each pair chooses a colour (user-requested colours)
  pairColours: ['#b3261e', '#1f4e9c', '#2e7d4f', '#b8860b', '#6a3d9a', '#111111'],
  colourTakenChance: 1,    // chance both picks are rejected and the pair is given a colour neither chose
                           // (1 = always; lower = sometimes one partner's pick wins)

  // Private messages ("whispers", src/whispers.js). The secret "wrong group"
  // message comes this long after the last round starts, plus a random part of the spread
  whisperStartSeconds: 20,
  whisperSpreadSeconds: 150,
  digChance: 0.7,          // chance of a small dig during Round 1

  // The opening film's music (index.html); missing file = silent film
  filmAudio: 'audio/opening.mp3',

  // The big maze at the end: everyone in one maze, find the hole in the centre
  finalGrid: 35,         // cells per side (odd, so there's a true centre cell)
  finalViewCells: 9,     // how many cells across a phone shows (it follows your ball)
  finalHoleRadius: 0.4,  // reach within this many cells of the centre to get out
  finalWriteHz: 8,       // how often each phone sends its position to the projector
  duskSeconds: 6,        // how long the big maze's intro takes to fade from light to dark
                         // (phone and projector; the one place things fade, user-requested)

  battleEnabled: false,  // the old Round 4 battle (off: groups discuss, then the big maze)

  // Multiplayer rounds
  //   1: pair · 2: group of 4 (find each other)
  //   3: battle (switched off) — your group of 4 vs another group, Red vs Blue
  // In finding rounds you only see people once you've bumped into them.
  // In the battle everyone can see everyone, and no one is knocked out:
  // whoever wins a collision brings the other player onto their team.
  lastLinkRound: 2,      // last "find each other" round
  battleRound: 3,        // the battle
  maxGroup: 4,           // groups grow by a pair, up to this size
  endingLateSeconds: 20, // a phone that hears about the ending later than this goes straight to the last picture
  maxGroupByHand: 5,     // one more can join (by itself, or from backstage), so an odd one out is never left over
  moonReturnMinutes: 30, // a reloaded projector holds the red moon again if the ending played this recently
  gameReturnMinutes: 90, // …and goes back to the QR code if the game started this recently
  oddOneOutSeconds: 45,  // someone with no partner for this long joins a waiting pair, or a group in Round 2
  autoReadySeconds: 45,  // someone who never taps Ready goes ahead by themselves after this long
  replacementSeconds: 10, // your partner's gone: the new one is requested for you after this long
  lostSeconds: 4,        // a phone with no connection for this long says so
  reconnectGraceSeconds: 25,  // a partner whose phone dropped (screen locked, wifi blip) has this long to come back
  pairSpreadSeconds: 5,  // when people are let in, they reach for a partner spread over this long (a full room at once is too much)
  mergeWaitSeconds: 60,  // how long to wait for another group / team before carrying on

  // Battle collisions, decided in this order:
  //   1. more teammates within allyRadius (counting yourself) wins
  //   2. equal: whoever is moving harder toward the other wins
  //   3. within tieMargin: no one changes team; both bounce apart
  allyRadius: 3,                 // cells
  tieMargin: 0.5,                // cells/s
  bounceCells: 1.5,              // how far apart a tie pushes the two players
  conversionImmunitySeconds: 1.0, // after changing team, can't be changed again for this long
  conversionNoticeSeconds: 3,    // how long "You're on Blue now." shows by the pad

  // Backstage (backstage.html)
  backstageRefreshSeconds: 1,  // how often the dashboard redraws
  confirmSeconds: 5,           // how long "Confirm reset" stays up before going back

  // Colors (not meant to be tuned live, just centralised)
  bg: '#f5f0e8',
  ink: '#111111',
  red: '#b3261e',
  blue: '#1f4e9c',
}

// Maze size for a number of players
export function gridFor(players) {
  for (const [upTo, grid] of config.mazeSizes) {
    if (players <= upTo) return grid
  }
  return config.mazeSizes[config.mazeSizes.length - 1][1]
}
