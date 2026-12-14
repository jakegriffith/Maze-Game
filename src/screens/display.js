// Laptop / projector screen (index.html), drawn on a 1920×1080 stage that
// scales to fit the window.
//
//   Title card  → Begin → the opening film (src/projector/opening-retraining.js)
//   → the QR screen: scan to join; everyone who has typed their name rolls in
//     and sleeps along the bottom (src/projector/lobby.js)
//   → when backstage opens the way back: the night landscape with everyone's
//     dot heading for the light, and the stars at the end (src/projector/light.js)
//
// The film's music: audio/opening.mp3 (optional; if it's missing the film
// just plays silently). The picture follows the music (see filmStep).
//
// The game's music: audio/game.mp3 (optional too), from Start the game until the
// ending. All the sound goes through the volume slider (src/volume.js), bottom
// right: it appears when the mouse moves, and the dashboard has the same one.
//
// index.html?qr skips straight to the QR screen. The film is started, paused,
// skipped and replayed from the dashboard (backstage.html); this page stays clean.
//
// Where the QR points:
//   1. index.html?url=https://example.com/phone.html → that exact address (override)
//   2. Otherwise → phone.html on this same site

import QRCode from 'qrcode'
import { config } from '../config.js'
import { generateMaze } from '../maze.js'
import { drawTitle } from '../projector/opening.js'
import { drawFilm, FILM_END, musicLevel } from '../projector/opening-retraining.js'
import { createLobby } from '../projector/lobby.js'
import { createLight } from '../projector/light.js'
import { playEnding } from '../ending.js'
import { createVolume } from '../volume.js'
import { keepScreenOn } from '../wakelock.js'

// ── Words ─────────────────────────────────────────────────────────────

const TITLE = 'The Maze™'
const SUBTITLE = ''          // a smaller line under the title (empty = none)
const BEGIN = 'Begin'

// Finale (switched on from backstage, battle only): shown when no game has finished yet
const FINALE_EMPTY = 'No games yet.'

// ── Maze QR look ──────────────────────────────────────────────────────

// Width of the maze corridors, as a fraction of one QR square.
// Higher = bolder and easier to scan; lower = more delicate and maze-like.
// (0.38–0.72 all tested to scan; 0.45 reads most like maze walls.)
const CORRIDOR = 0.45

// ──────────────────────────────────────────────────────────────────────

function getPlayUrl() {
  const override = new URLSearchParams(window.location.search).get('url')
  if (override) return override
  const url = new URL('phone.html', window.location.href)
  url.search = ''
  url.hash = ''
  return url.href
}

// Draw the QR code as a maze:
//  • the shapes scanners lock onto (the three big corner squares and the
//    small alignment square) stay solid, exactly as scanners expect;
//  • every other dark square becomes a piece of corridor wall, joined to
//    its dark neighbours, so the code reads as a maze.
// Each square's centre keeps its colour, which is what scanners read.
// Uses the highest error correction (H, 30%) for extra safety.
export function mazeQrSvg(text) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'H' })
  const n = modules.size
  const quiet = 2
  const total = n + quiet * 2
  const w = CORRIDOR
  const inset = (1 - w) / 2
  const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && modules.get(r, c)

  // Solid shapes: the corner finder squares, plus any other reserved block
  // that isn't the dotted timing lines (row/col 6) or the format strips
  // (row/col 8 next to the corners) — i.e. the alignment square(s).
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
  const timing = (r, c) => r === 6 || c === 6
  const format = (r, c) => (r === 8 && (c < 9 || c >= n - 8)) || (c === 8 && (r < 9 || r >= n - 8))
  const solid = (r, c) => finder(r, c) ||
    (modules.isReserved(r, c) && !timing(r, c) && !format(r, c))

  const rects = []
  const rect = (x, y, rw, rh) =>
    rects.push(`<rect x="${(x + quiet).toFixed(3)}" y="${(y + quiet).toFixed(3)}" width="${rw.toFixed(3)}" height="${rh.toFixed(3)}"/>`)

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!dark(r, c)) continue

      if (solid(r, c)) {
        rect(c, r, 1, 1)
        continue
      }

      // Corridor piece, plus bridges to dark neighbours (right, below)
      rect(c + inset, r + inset, w, w)
      if (dark(r, c + 1) && !solid(r, c + 1)) rect(c + inset + w, r + inset, 1 - w, w)
      if (dark(r + 1, c) && !solid(r + 1, c)) rect(c + inset, r + inset + w, w, 1 - w)
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">` +
    `<rect width="${total}" height="${total}" fill="${config.bg}"/>` +
    `<g fill="${config.ink}">${rects.join('')}</g></svg>`
}

// ── The stage ─────────────────────────────────────────────────────────

const params = new URLSearchParams(window.location.search)
keepScreenOn()   // after the first click, the laptop doesn't dim (the last image has to hold)
const cv = document.getElementById('stage')
const ctx = cv.getContext('2d')
function size() {
  const dpr = window.devicePixelRatio || 1
  cv.width = window.innerWidth * dpr
  cv.height = window.innerHeight * dpr
  cv.style.width = window.innerWidth + 'px'
  cv.style.height = window.innerHeight + 'px'
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
  const ox = (window.innerWidth - 1920 * scale) / 2, oy = (window.innerHeight - 1080 * scale) / 2
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy)
}
window.addEventListener('resize', size)
size()

const playUrl = getPlayUrl()
const qrImage = new Image()
qrImage.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mazeQrSvg(playUrl))
const isLocal = ['localhost', '127.0.0.1'].includes(new URL(playUrl).hostname)
const lobby = createLobby(qrImage, isLocal)
const lightView = createLight()

// mode: 'title' | 'film' | 'qr'  (the way back and the finale take over when on)
const V = {
  mode: params.has('qr') ? 'qr' : 'title',
  filmT: 0,
  paused: false,
  qrSince: -1e9,
  final: null,          // /lobby/session/final
  sawClosed: false,     // this page saw the way back closed (so it can watch night fall)
  players: {},          // the way back: everyone's place on the road
}

// Title card (a panel over the drifting maze)
let autoQr = false            // went to the QR code by itself, because the game was already running
const card = document.getElementById('title-card')
card.querySelector('.title').textContent = TITLE
card.querySelector('.subtitle').textContent = SUBTITLE
card.querySelector('.subtitle').hidden = !SUBTITLE
const beginBtn = card.querySelector('button')
beginBtn.textContent = BEGIN
beginBtn.addEventListener('click', () => { autoQr = false; setMode('film'); syncAudio(true) })

// Every sound goes through the slider. Moving it is heard at once.
let sendVolume = () => {}        // set once connected
const volume = createVolume({
  autoHide: true,
  onChange: () => { try { syncAudio(); setGameVolume() } catch { /* still starting up */ } },
  send: (v) => sendVolume(v),
})
// Browsers refuse to play sound until the page has been clicked once: say so
function soundRefused(err) { if (err?.name === 'NotAllowedError') volume.needClick(true) }
window.addEventListener('pointerup', () => {
  volume.needClick(false)
  audioTried = gameTried = -1e9    // try again straight away
  syncAudio(true)
  syncGameMusic(0)
})

// The film's music: plays while the film plays, pauses with it, stops at the
// end of the film or when the QR screen takes over. It plays straight through:
// it's only ever moved when the film is started or skipped (filmJumped), and
// the picture follows it (filmStep), so a slow laptop can't make it skip.
// A missing or broken file is ignored, silently.
const AUDIO_SRC = 'audio/opening.mp3'
const audio = new Audio()
audio.preload = 'auto'
let audioBroken = false
let audioPending = false
let audioTried = -1e9
let filmJumped = false
audio.addEventListener('error', () => { audioBroken = true })
// Fetched whole, so skipping always works and the wifi can't interrupt it
fetch(AUDIO_SRC).then(r => (r.ok ? r.blob() : Promise.reject(r.status)))
  .then(b => URL.createObjectURL(b), () => AUDIO_SRC)
  .then(src => { audio.src = src; loadGameMusic() })
function syncAudio(gesture = false) {
  if (audioBroken) return
  try {
    const want = V.mode === 'film' && !V.paused && !lightOpen() && !(finale.show && config.battleEnabled) && V.filmT < FILM_END
    if (!want) {
      if (!audio.paused) audio.pause()
      if (V.mode !== 'film' && audio.currentTime > 0 && audio.readyState >= 1) audio.currentTime = 0
      return
    }
    const end = audio.duration
    if (end && V.filmT >= end - 0.05) { if (!audio.paused) audio.pause(); return }   // the music is shorter than the film
    audio.volume = musicLevel(V.filmT) * volume.gain()
    if (filmJumped && audio.readyState >= 1) { audio.currentTime = V.filmT; filmJumped = false }
    // start it (at most once a second if the browser refuses, e.g. no click on this page yet)
    if (audio.paused && !audioPending && (gesture || performance.now() - audioTried > 1000)) {
      audioPending = true
      audioTried = performance.now()
      // (the browser may have refused at first: join in where the picture has got to)
      if (audio.readyState >= 1 && Math.abs(audio.currentTime - V.filmT) > 0.3) audio.currentTime = V.filmT
      const p = audio.play()
      if (p && p.then) p.then(() => { audioPending = false; volume.needClick(false) }, (err) => { audioPending = false; soundRefused(err) })
      else audioPending = false
    }
  } catch { /* never let the music stop the film */ }
}

// The game's music: from Start the game (here or on the dashboard) until the
// ending, round and round. Fetched whole, once the film's music is in; if it
// isn't here by Start, it's played straight from the site instead.
const GAME_SRC = 'audio/game.mp3'
const GAME_IN = 2, GAME_OUT = 3, GAME_CUT = 0.8    // fades (s): at Start, under the ending, at Reset or for the film
const gameMusic = new Audio()
gameMusic.loop = true
gameMusic.preload = 'auto'
let gameFile = null              // the whole file, once it's here
let gameMissing = false
let gameFade = 0
let gamePending = false
let gameTried = -1e9
gameMusic.addEventListener('error', () => { gameMusic.removeAttribute('src') })    // (tried again in syncGameMusic)
async function loadGameMusic() {
  while (!gameFile && !gameMissing) {
    try {
      const r = await fetch(GAME_SRC)
      if (r.status === 404) { gameMissing = true; return }
      if (r.ok) { gameFile = URL.createObjectURL(await r.blob()); return }
    } catch { /* no connection: again in a moment */ }
    await new Promise(done => setTimeout(done, 5000))
  }
}
function setGameVolume() { gameMusic.volume = Math.max(0, Math.min(1, gameFade * volume.gain())) }
function syncGameMusic(dt) {
  if (gameMissing) return
  try {
    const want = START.open && !START.ended && !ending && V.mode === 'qr' && !lightOpen()
    if (!want) {
      gameFade = Math.max(0, gameFade - dt / (ending ? GAME_OUT : GAME_CUT))
      setGameVolume()
      if (gameFade === 0) {
        if (!gameMusic.paused) gameMusic.pause()
        if (!START.open && gameMusic.currentTime > 0) gameMusic.currentTime = 0    // the next game starts it from the top
      }
      return
    }
    if (!gameMusic.paused) gameFade = Math.min(1, gameFade + dt / GAME_IN)
    setGameVolume()
    if (gameMusic.paused && !gamePending && performance.now() - gameTried > 1000) {
      gameTried = performance.now()
      if (!gameMusic.getAttribute('src')) gameMusic.src = gameFile || GAME_SRC
      gamePending = true
      gameMusic.play().then(() => { gamePending = false; volume.needClick(false) }, (err) => { gamePending = false; soundRefused(err) })
    }
  } catch { /* never let the music stop the game */ }
}

// Move the film on by dt, nudged toward wherever the music has got to
function filmStep(dt) {
  let step = dt
  if (!audioBroken && !audio.paused && !audio.seeking && !filmJumped && audio.readyState > 2) {
    const ahead = audio.currentTime - V.filmT
    step = Math.abs(ahead) > 0.5 ? ahead : dt + Math.max(-dt * 0.5, ahead * 0.1)
  }
  V.filmT = Math.max(0, V.filmT + step)
}
function jumpFilm(t) {
  V.filmT = Math.max(0, Math.min(FILM_END, t))
  filmJumped = true
}

function setMode(mode) {
  V.mode = mode
  if (mode === 'film') { jumpFilm(0); V.paused = false }
  if (mode === 'qr') V.qrSince = performance.now()
  card.style.display = mode === 'title' && !lightOpen() ? '' : 'none'
  syncStart()
  reportState()
}

// Start the game (on the QR screen, under the code). Shown once this page is
// connected, while the game hasn't started; a backstage Reset brings it back.
// Late arrivals after Start are let in from backstage.
const startEl = document.getElementById('start-game')
const startBtn = startEl.querySelector('button')
const startNote = startEl.querySelector('p')
const START = { live: false, open: false, ended: false, run: null }
function syncStart() {
  startEl.hidden = !(START.live && !START.open && V.mode === 'qr' && !lightOpen())
}
startBtn.addEventListener('click', async () => {
  if (!START.run || startBtn.disabled) return
  startBtn.disabled = true
  startNote.textContent = ''
  try { await START.run() } catch (err) {
    console.error(err)
    startNote.textContent = 'Couldn’t start. Try again.'
  }
  startBtn.disabled = false
})

// The film is run from the dashboard (backstage.html): it writes a command
// to /lobby/projector/cmd and this page follows it, then reports what it's
// showing to /lobby/projector/state. The keyboard works here too, as a backup:
// space = pause, arrows = back / forward 10 seconds.
const COMMANDS = {
  play:    () => setMode('film'),
  pause:   () => { if (V.mode === 'film') V.paused = !V.paused },
  back:    () => { if (V.mode === 'film') jumpFilm(V.filmT - 10) },
  forward: () => { if (V.mode === 'film') jumpFilm(V.filmT + 10) },
  qr:      () => setMode('qr'),
  title:   () => setMode('title'),
}
window.addEventListener('keydown', (e) => {
  if (V.mode !== 'film' || ending) return
  if (e.key === ' ') { COMMANDS.pause(); e.preventDefault() }
  if (e.key === 'ArrowRight') COMMANDS.forward()
  if (e.key === 'ArrowLeft') COMMANDS.back()
})
let reportState = () => {}

// The ending (backstage, step 5): the projector walks out into the stone maze
// with the phones, with the music, and holds on the red moon until Reset.
const endingMusic = new Audio('audio/ending.mp3')
endingMusic.preload = 'auto'
let ending = null
let endingId
function followEnding(e, now) {
  const first = endingId === undefined
  const isNew = !!e?.id && e.id !== endingId
  endingId = e?.id || null
  if (!e && ending) { ending.stop(); ending = null; reportState() }
  if (!isNew || ending) return
  const late = now - (e.at || 0) > config.endingLateSeconds * 1000
  // just opened: hold the red moon again if it was played lately (this page was
  // reloaded), but not if it's left over from an old rehearsal
  if (first && now - (e.at || 0) > config.moonReturnMinutes * 60000) return
  if (V.mode === 'film') setMode('qr')     // so the film and its music don't carry on underneath
  ending = playEnding(document.body, { big: true, music: endingMusic, volume: volume.gain, late })
  reportState()
}

const lightOpen = () => !!V.final?.open

let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  syncAudio()
  syncGameMusic(dt)
  try {
    if (finale.show && config.battleEnabled) return
    if (lightOpen()) {
      lightView.draw(ctx, now, dt, V.players, !!V.final.home)
      return
    }
    if (V.mode === 'title') return drawTitle(ctx, now / 1000)
    if (V.mode === 'film') {
      if (!V.paused) filmStep(dt)
      if (V.filmT >= FILM_END) setMode('qr')
      else return drawFilm(ctx, V.filmT)
    }
    lobby.draw(ctx, now, Math.min(1, Math.max(0, (now - V.qrSince) / 1500)))
  } catch (err) {
    console.error(err)
  }
}

// ── Firebase: who's waiting, the way back, the finale ─────────────────
// Loaded lazily, so the title, film and QR code still work without it.
async function watchLive() {
  try {
    const { db, signIn } = await import('../firebase.js')
    const { ref, onValue, set, serverTimestamp } = await import('firebase/database')
    await signIn()

    // Everyone who has typed their name and isn't playing yet
    let waiting = null
    let people = null
    // Start the game from here: once started, let in everyone who scanned
    // before Start (backstage does the same; doing it twice is harmless)
    const admin = await import('../admin.js')
    const { serverNow } = await import('../multiplayer.js')
    let session = null
    const sweep = () => { if (session?.open) admin.sweepGate(session, people) }
    const update = () => {
      const list = []
      if (waiting?.uid && waiting.name) list.push({ uid: waiting.uid, name: waiting.name })
      for (const [uid, p] of Object.entries(people || {})) {
        if (p && p.name && !p.room && !p.let && uid !== waiting?.uid) list.push({ uid, name: p.name, since: p.since || 0 })
      }
      list.sort((a, b) => (a.since || 0) - (b.since || 0))
      lobby.setWaiting(list, performance.now())
    }
    onValue(ref(db, 'lobby/waiting'), (snap) => { waiting = snap.val(); update() })
    onValue(ref(db, 'lobby/people'), (snap) => { people = snap.val(); update(); sweep() })

    START.run = () => admin.startSession()
    START.live = true
    let epoch
    onValue(ref(db, 'lobby/session'), (snap) => {
      session = snap.val()
      // Reloaded in the middle of the game: back to the QR code by itself
      if (epoch === undefined && V.mode === 'title' && session?.open && !session.ending &&
          serverNow() - (session.startedAt || 0) < config.gameReturnMinutes * 60000) { setMode('qr'); autoQr = true }
      if (epoch !== undefined && epoch !== (session?.epoch ?? null) && autoQr && V.mode === 'qr') { autoQr = false; setMode('title') }
      epoch = session?.epoch ?? null
      followEnding(session?.ending || null, serverNow())
      START.open = !!session?.open
      START.ended = !!session?.ending
      syncStart()
      sweep()
    })

    // Film commands from the dashboard (ignore the one already there on load)
    let lastCmd
    onValue(ref(db, 'lobby/projector/cmd'), (snap) => {
      const c = snap.val()
      const id = c?.id ?? null
      if (lastCmd === undefined) { lastCmd = id; return }
      if (id === lastCmd) return
      lastCmd = id
      COMMANDS[c?.name]?.()
      reportState()
    })
    // The volume slider, here and on the dashboard
    sendVolume = (v) => admin.setVolume(v).catch(() => {})
    if (volume.touched) sendVolume(volume.level)      // moved before this page was connected
    onValue(ref(db, 'lobby/projector/volume'), (snap) => volume.follow(snap.val()))

    // Tell the dashboard what's showing (every 2 s, and at once on a change)
    let lastReport = 0
    reportState = () => {
      lastReport = performance.now()
      set(ref(db, 'lobby/projector/state'), {
        mode: ending ? 'ending' : lightOpen() ? 'light' : V.mode,
        t: Math.floor(V.filmT),
        paused: V.paused,
        at: serverTimestamp(),
      }).catch(() => {})
    }
    setInterval(() => { if (performance.now() - lastReport > 1900) reportState() }, 1000)
    reportState()

    onValue(ref(db, 'lobby/session/showFinale'), (snap) => { finale.show = !!snap.val(); showFinale() })
    onValue(ref(db, 'lobby/finale'), (snap) => { finale.games = snap.val() || {}; showFinale() })

    // The way back: when backstage opens it, follow everyone on the road
    let unsubPlayers = null
    onValue(ref(db, 'lobby/session/final'), (snap) => {
      const f = snap.val()
      if (f?.roomId !== V.final?.roomId) {
        if (unsubPlayers) { unsubPlayers(); unsubPlayers = null }
        V.players = {}
        if (f?.roomId) unsubPlayers = onValue(ref(db, `rooms/${f.roomId}/players`), (s) => { V.players = s.val() || {} })
      }
      const wasOpen = !!V.final?.open
      V.final = f
      if (!f?.open) V.sawClosed = true
      if (f?.open && !wasOpen) lightView.opened(performance.now(), V.sawClosed)
      card.style.display = V.mode === 'title' && !lightOpen() ? '' : 'none'
      syncStart()
    })
  } catch (err) {
    console.error(err)
  }
}

// ── Finale ────────────────────────────────────────────────────────────
//
// A map of how everyone moved: one tile per finished game, arranged to fit
// the screen. Each path is drawn in the colour of the team that player was
// on at that moment, so it changes colour where they were brought over; a
// small ring marks each change. Peaceful groups are drawn in black.

const finale = { show: false, games: {} }
const finaleEl = document.getElementById('finale')

function drawFinale() {
  try { drawFinaleTiles() } catch (err) {
    console.error(err)              // never leave the projector blank
    finale.show = false
    finaleEl.style.display = 'none'
  }
}

function drawFinaleTiles() {
  finaleEl.style.display = finale.show ? '' : 'none'
  if (!finale.show) return

  const games = Object.values(finale.games)
    .filter(g => g && g.result && g.seed && g.grid && g.players)
    .filter(g => g.kind !== 'peace' || config.showPeacefulInFinale)
    .sort((a, b) => (a.at || 0) - (b.at || 0))

  if (!games.length) {
    finaleEl.innerHTML = '<p class="finale-empty"></p>'
    finaleEl.firstChild.textContent = FINALE_EMPTY
    return
  }

  // Pick the column count that makes the tiles biggest
  const W = window.innerWidth
  const H = window.innerHeight
  const pad = Math.min(W, H) * 0.05
  const gap = Math.min(W, H) * 0.04
  const n = games.length
  let best = { tile: 0, cols: 1 }
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols)
    const byWidth = (W - 2 * pad - (cols - 1) * gap) / cols
    // each row also needs room for its caption (about a fifth of the tile, capped)
    const byHeight = (H - 2 * pad - (rows - 1) * gap) / rows
    const tile = Math.min(byWidth, byHeight / 1.12, byHeight - 56)
    if (tile > best.tile) best = { tile, cols }
  }
  const tile = Math.floor(best.tile)
  const font = Math.max(14, Math.min(30, tile * 0.065))

  finaleEl.innerHTML = `<div class="finale-grid" style="grid-template-columns: repeat(${best.cols}, ${tile}px); gap: ${gap}px"></div>`
  const grid = finaleEl.firstChild
  for (const g of games) {
    const cell = document.createElement('div')
    cell.className = 'finale-tile'
    cell.innerHTML = gameSvg(g, tile) + `<p class="finale-caption" style="font-size:${font}px"></p>`
    cell.lastChild.textContent = g.result
    grid.appendChild(cell)
  }
}

function gameSvg(g, size) {
  const n = g.grid
  const maze = generateMaze(g.seed, n, n)

  // Walls: every cell's top and left, plus the right and bottom edges
  const d = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const w = maze[r][c].walls
      if (w[0]) d.push(`M${c} ${r}h1`)
      if (w[3]) d.push(`M${c} ${r}v1`)
      if (c === n - 1 && w[1]) d.push(`M${c + 1} ${r}v1`)
      if (r === n - 1 && w[2]) d.push(`M${c} ${r + 1}h1`)
    }
  }

  const peace = g.kind === 'peace'
  const lines = []
  const marks = []
  for (const p of Object.values(g.players)) {
    // Path: chunks in order → [[t, x, y], …] in cells
    const nums = Object.keys(p.path || {}).sort().flatMap(k => Object.values(p.path[k]))
    const pts = []
    for (let i = 0; i + 2 < nums.length; i += 3) pts.push([nums[i], nums[i + 1] / 10, nums[i + 2] / 10])
    const sw = []
    const s = Object.values(p.switches || {})
    for (let i = 0; i + 3 < s.length; i += 4) sw.push([s[i], s[i + 1] / 10, s[i + 2] / 10, s[i + 3]])

    // Split into runs by team: a new run starts at each switch point
    let team = p.startTeam
    let run = []
    let k = 0
    const colour = () => (peace ? config.ink : config[team] || config.ink)
    const endRun = () => { if (run.length > 1) lines.push({ colour: colour(), pts: run }) }
    for (const [t, x, y] of pts) {
      while (k < sw.length && sw[k][0] <= t) {
        const [, sx, sy, to] = sw[k]
        run.push([sx, sy])
        endRun()
        team = to
        run = [[sx, sy]]
        k++
      }
      run.push([x, y])
    }
    endRun()
    for (const [, sx, sy] of sw) marks.push([sx, sy])
  }

  // (vector-effect must be on each shape: it isn't inherited from the group)
  const thin = 'vector-effect="non-scaling-stroke"'
  const poly = (l) => `<polyline ${thin} points="${l.pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" stroke="${l.colour}"/>`
  return `<svg width="${size}" height="${size}" viewBox="-0.2 -0.2 ${n + 0.4} ${n + 0.4}" xmlns="http://www.w3.org/2000/svg">` +
    `<path d="${d.join('')}" fill="none" stroke="#aaa" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="square"/>` +
    `<g fill="none" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${lines.map(poly).join('')}</g>` +
    `<g fill="${config.bg}" stroke="${config.ink}" stroke-width="1">` +
    marks.map(([x, y]) => `<circle ${thin} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="0.28"/>`).join('') + `</g></svg>`
}

function showFinale() {
  if (!config.battleEnabled) return
  cv.style.display = finale.show ? 'none' : ''
  drawFinale()
}
window.addEventListener('resize', () => { if (finale.show) drawFinale() })

setMode(V.mode)
requestAnimationFrame(frame)
watchLive()

// Testing aid (index.html?debug)
if (params.has('debug')) window.__projector = { V, lobby, setMode, audio, gameMusic, endingMusic, volume }
