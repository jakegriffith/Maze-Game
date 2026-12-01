// Laptop / projector screen (index.html).
// A QR code drawn as a maze, sending phones to phone.html, and a line of
// text that turns over every ROTATE_SECONDS like an e-ink page.
//
// Where the QR points:
//   1. index.html?url=https://example.com/phone.html → that exact address (override)
//   2. Otherwise → phone.html on this same site

import QRCode from 'qrcode'
import { config } from '../config.js'
import { generateMaze } from '../maze.js'

// ── Words ─────────────────────────────────────────────────────────────

const TITLE = 'You are stuck in a maze, and you need to find others to make your way out.'

// Shown one at a time under the title, in order, looping
const LINES = [
  'Somewhere in this room, someone is looking for you.',
  'At first, you won’t know who.',
  'Then you’ll learn their name.',
  'Then there will be four of you.',
  'Then you’ll find out which side you’re on.',
]
const ROTATE_SECONDS = 20

// Live line under the rotating one: how many people are waiting to play
// (at the gate, in Holding, waiting for a partner, or alone)
const LIVE_NONE = ''
const LIVE_ONE  = 'Someone is waiting for a partner.'
const LIVE_MANY = (n) => `${n} people are waiting.`

// Finale (switched on from backstage): shown when no game has finished yet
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

function mountDisplay(container) {
  const url = getPlayUrl()
  const isLocal = ['localhost', '127.0.0.1'].includes(new URL(url).hostname)

  container.innerHTML = `
    <div class="display-inner">
      <div class="display-text">
        <p class="display-title"></p>
        <p class="display-line"></p>
        <p class="display-live"></p>
        <p class="display-body">Scan with your phone.</p>
        ${isLocal ? `<p class="display-url">This is a local test address. Phones can't open it. Use the live site for phones.</p>` : ''}
      </div>
      <div class="display-qr">${mazeQrSvg(url)}</div>
    </div>
  `
  container.querySelector('.display-title').textContent = TITLE

  // Turn the line over every ROTATE_SECONDS — instantly, no fade
  // (?rotate=2 speeds this up for testing)
  const line = container.querySelector('.display-line')
  const seconds = Number(new URLSearchParams(window.location.search).get('rotate')) || ROTATE_SECONDS
  let i = 0
  line.textContent = LINES[0]
  setInterval(() => {
    i = (i + 1) % LINES.length
    line.textContent = LINES[i]
  }, seconds * 1000)
}

// Count waiting people live from Firebase. Loaded lazily, so the QR code
// still shows if Firebase can't be reached.
// Also follows the finale switch and the recorded games.
async function watchLive(el) {
  try {
    const { db, signIn } = await import('../firebase.js')
    const { ref, onValue } = await import('firebase/database')
    await signIn()

    let waiting = null
    let people = null
    const count = () => {
      let n = waiting?.uid ? 1 : 0
      for (const p of Object.values(people || {})) {
        if (p && p.name && !p.room && !p.let) n++
      }
      el.textContent = n === 0 ? LIVE_NONE : n === 1 ? LIVE_ONE : LIVE_MANY(n)
    }
    onValue(ref(db, 'lobby/waiting'), (snap) => { waiting = snap.val(); count() })
    onValue(ref(db, 'lobby/people'), (snap) => { people = snap.val(); count() })

    onValue(ref(db, 'lobby/session/showFinale'), (snap) => { finale.show = !!snap.val(); drawFinale() })

    // The big maze: when backstage opens it, show everyone in it
    let unsubPlayers = null
    onValue(ref(db, 'lobby/session/final'), (snap) => {
      const f = snap.val()
      if (f?.roomId !== big.final?.roomId) {
        if (unsubPlayers) { unsubPlayers(); unsubPlayers = null }
        big.players = {}
        if (f?.roomId) {
          unsubPlayers = onValue(ref(db, `rooms/${f.roomId}/players`), (s) => { big.players = s.val() || {}; drawBigSoon() })
        }
      }
      const wasOpen = !!big.final?.open
      big.final = f
      duskOnOpen(wasOpen, !!f?.open)
      drawFinale()
    })
    onValue(ref(db, 'lobby/finale'), (snap) => { finale.games = snap.val() || {}; drawFinale() })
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
const display = document.getElementById('display')
const finaleEl = document.getElementById('finale')

function drawFinale() {
  // The big maze takes over the whole screen while it's open
  const bigOpen = !!big.final?.open
  bigCanvas.style.display = bigOpen ? '' : 'none'
  if (bigOpen) {
    bg.paused = true
    if (bgCanvas) bgCanvas.style.display = 'none'
    display.style.display = 'none'
    finaleEl.style.display = 'none'
    drawBigSoon()
    return
  }
  bg.paused = finale.show
  if (bgCanvas) bgCanvas.style.display = finale.show ? 'none' : ''
  try { drawFinaleTiles() } catch (err) {
    console.error(err)              // never leave the projector blank
    display.style.display = ''
    finaleEl.style.display = 'none'
  }
}

function drawFinaleTiles() {
  display.style.display = finale.show ? 'none' : ''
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

window.addEventListener('resize', drawFinale)

// ── The big maze ──────────────────────────────────────────────────────
//
// Everyone in one huge maze, opened from backstage. Thin walls, the hole in
// the centre, and every connected player's dot in their pair colour;
// anyone who has reached the hole is drawn in it.

const big = { final: null, players: {}, wallsKey: '', pending: false }
const bigCanvas = document.getElementById('final-view')
const bigWalls = document.createElement('canvas')

function drawBigSoon() {
  if (big.pending) return
  big.pending = true
  requestAnimationFrame(() => {
    big.pending = false
    try { drawBig() } catch (err) { console.error(err) }
  })
}

function drawBig() {
  const f = big.final
  if (!f?.open || !f.seed || !f.grid) return
  const W = window.innerWidth
  const H = window.innerHeight
  const dpr = window.devicePixelRatio || 1
  const n = f.grid
  const side = Math.floor(Math.min(W, H) * 0.94)
  const cell = side / n
  const ox = Math.round((W - side) / 2)
  const oy = Math.round((H - side) / 2)

  // Walls, drawn once per maze and screen size
  const key = `${f.seed}|${W}x${H}|${dpr}`
  if (big.wallsKey !== key) {
    big.wallsKey = key
    for (const c of [bigCanvas, bigWalls]) { c.width = W * dpr; c.height = H * dpr }
    bigCanvas.style.width = W + 'px'
    bigCanvas.style.height = H + 'px'
    const maze = generateMaze(f.seed, n, n)
    const w = bigWalls.getContext('2d')
    w.setTransform(dpr, 0, 0, dpr, 0, 0)
    // Night colours: black ground, off-white lines
    w.fillStyle = config.ink
    w.fillRect(0, 0, W, H)
    w.strokeStyle = config.bg
    w.lineWidth = 1
    w.lineCap = 'square'
    w.beginPath()
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const [top, right, bottom, left] = maze[r][c].walls
        const x0 = ox + c * cell, y0 = oy + r * cell, x1 = x0 + cell, y1 = y0 + cell
        if (top) { w.moveTo(x0, y0); w.lineTo(x1, y0) }
        if (left) { w.moveTo(x0, y0); w.lineTo(x0, y1) }
        if (c === n - 1 && right) { w.moveTo(x1, y0); w.lineTo(x1, y1) }
        if (r === n - 1 && bottom) { w.moveTo(x0, y1); w.lineTo(x1, y1) }
      }
    }
    w.stroke()
    // The safe centre: a solid off-white square, like a light left on
    const hc = Math.floor(n / 2) + 0.5
    const h = config.finalHoleRadius * cell
    w.fillStyle = config.bg
    w.fillRect(ox + hc * cell - h, oy + hc * cell - h, 2 * h, 2 * h)
  }

  const ctx = bigCanvas.getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(bigWalls, 0, 0)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const hc = Math.floor(n / 2) + 0.5
  const out = []
  for (const p of Object.values(big.players)) {
    if (!p || !p.name) continue
    if (p.done) { out.push(p); continue }
    if (p.gone) continue
    ctx.beginPath()
    ctx.arc(ox + p.x * cell, oy + p.y * cell, Math.max(2, cell * 0.3), 0, Math.PI * 2)
    ctx.fillStyle = config.bg          // everyone is a white dot in the dark
    ctx.fill()
  }
  // Those who made it out: small black dots gathered inside the white square
  out.forEach((p, i) => {
    const a = (i / Math.max(1, out.length)) * Math.PI * 2
    const rr = out.length > 1 ? config.finalHoleRadius * 0.55 * cell : 0
    ctx.beginPath()
    ctx.arc(ox + hc * cell + Math.cos(a) * rr, oy + hc * cell + Math.sin(a) * rr, Math.max(1.5, cell * 0.12), 0, Math.PI * 2)
    ctx.fillStyle = config.ink
    ctx.fill()
  })
}

// When the big maze opens while this page is up, it gets dark slowly: an
// off-white layer over it fades away over config.duskSeconds
const fadeEl = document.getElementById('final-fade')
let sawClosed = false
function duskOnOpen(wasOpen, isOpen) {
  if (!fadeEl) return
  if (!isOpen) { sawClosed = true; fadeEl.style.display = 'none'; return }
  if (wasOpen || !sawClosed) return            // already open when the page loaded: no fade
  fadeEl.style.transition = 'none'
  fadeEl.style.opacity = '1'
  fadeEl.style.display = ''
  requestAnimationFrame(() => requestAnimationFrame(() => {
    fadeEl.style.transition = `opacity ${config.duskSeconds}s linear`
    fadeEl.style.opacity = '0'
  }))
  setTimeout(() => { fadeEl.style.display = 'none' }, config.duskSeconds * 1000 + 200)
}

window.addEventListener('resize', () => { big.wallsKey = ''; if (big.final?.open) drawBigSoon() })

// ── Background maze ───────────────────────────────────────────────────
//
// A maze filling the screen behind the words and QR code, in thin light
// lines, with a few black balls rolling smoothly through its corridors.
// Balls only ever move from a cell's centre to a neighbour's centre through
// an open wall, so they never cross a wall.

const bg = { paused: false }
const bgCanvas = document.getElementById('maze-bg')

function startBackgroundMaze() {
  if (!bgCanvas) return
  const ctx = bgCanvas.getContext('2d')
  const walls = document.createElement('canvas')
  let cols, rows, cell, maze, balls

  function build() {
    const W = window.innerWidth
    const H = window.innerHeight
    const dpr = window.devicePixelRatio || 1
    cols = Math.max(4, Math.round(W / config.displayCellPx))
    cell = W / cols
    rows = Math.max(4, Math.ceil(H / cell))
    maze = generateMaze(String(Math.random()), cols, rows)
    for (const c of [bgCanvas, walls]) { c.width = W * dpr; c.height = H * dpr }
    bgCanvas.style.width = W + 'px'
    bgCanvas.style.height = H + 'px'

    // Walls, drawn once
    const w = walls.getContext('2d')
    w.setTransform(dpr, 0, 0, dpr, 0, 0)
    w.fillStyle = config.bg
    w.fillRect(0, 0, W, H)
    w.strokeStyle = '#c8c1b5'
    w.lineWidth = 1
    w.lineCap = 'square'
    w.beginPath()
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const [top, , , left] = maze[r][c].walls
        const x = Math.round(c * cell) + 0.5
        const y = Math.round(r * cell) + 0.5
        if (top)  { w.moveTo(x, y); w.lineTo(Math.round((c + 1) * cell) + 0.5, y) }
        if (left) { w.moveTo(x, y); w.lineTo(x, Math.round((r + 1) * cell) + 0.5) }
      }
    }
    w.stroke()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    balls = Array.from({ length: config.displayBalls }, () => {
      const r = Math.floor(Math.random() * rows)
      const c = Math.floor(Math.random() * cols)
      return { from: [r, c], to: nextCell([r, c], null), t: Math.random() }
    })
  }

  // A random open neighbour, not going back unless it's a dead end
  const STEPS = [[-1, 0, 0], [0, 1, 1], [1, 0, 2], [0, -1, 3]]
  function nextCell([r, c], back) {
    const open = STEPS
      .filter(([dr, dc, w]) => !maze[r][c].walls[w] && r + dr >= 0 && c + dc >= 0 && r + dr < rows && c + dc < cols)
      .map(([dr, dc]) => [r + dr, c + dc])
    const forward = open.filter(([nr, nc]) => !back || nr !== back[0] || nc !== back[1])
    const pick = forward.length ? forward : open
    return pick[Math.floor(Math.random() * pick.length)]
  }

  let last = null
  function frame(ts) {
    requestAnimationFrame(frame)
    const dt = last === null ? 0 : Math.min(0.1, (ts - last) / 1000)
    last = ts
    if (bg.paused) return
    ctx.drawImage(walls, 0, 0, walls.width, walls.height, 0, 0, walls.width / (window.devicePixelRatio || 1), walls.height / (window.devicePixelRatio || 1))
    ctx.fillStyle = config.ink
    for (const b of balls) {
      b.t += dt * config.displayBallSpeed
      while (b.t >= 1) {
        b.t -= 1
        const back = b.from
        b.from = b.to
        b.to = nextCell(b.from, back)
      }
      const x = (b.from[1] + (b.to[1] - b.from[1]) * b.t + 0.5) * cell
      const y = (b.from[0] + (b.to[0] - b.from[0]) * b.t + 0.5) * cell
      ctx.beginPath()
      ctx.arc(x, y, cell * 0.3, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  build()
  window.addEventListener('resize', build)
  requestAnimationFrame(frame)
  if (new URLSearchParams(location.search).has('debug')) window.__bg = () => ({ cols, rows, cell, maze, balls })
}

try { startBackgroundMaze() } catch (err) { console.error(err) }   // never stop the QR screen

mountDisplay(display)
watchLive(document.querySelector('.display-live'))

// Testing aid (index.html?debug): the big maze's state, to check it without Firebase
if (new URLSearchParams(location.search).has('debug')) window.__big = { big, drawFinale, duskOnOpen }
