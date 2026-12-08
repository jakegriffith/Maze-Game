// The opening film on the projector (index.html), drawn on a 1920×1080 stage.
//
// Title card: a maze drifting slowly, dots rolling through it (Begin is a
// button over it, in index.html). Then the film: a cheery, slightly too
// cheery ad for The Maze™ (~36 s; music: audio/opening.mp3, run by display.js).
//   0–3 s    darkness, a quick double heartbeat of light, the light floods in
//   3–6.5 s  a dot is born, blinks, does an eager little hop — "Hi there!…"
//   6.5–10 s picked up, dropped into the maze, bouncy landing — "…A fun one!"
//   10–14 s  the camera pulls back, the letterbox opens — "lots of other dots";
//            a pair hopping in sync, a trio in a conga line, a show-off spinning
//   14–19 s  "Most dots find friends!": hard cut to a snapshot montage — friend
//            groups in hats pose, jump, flash, and freeze into photos with a
//            testimonial on each
//   19–22 s  one dot alone under its own little rain cloud (the music drops
//            out) — "Some don't."; hard cut back
//   22–28 s  our dot rolls off; three friends join, hopping identically, in step
//   28–31 s  the maze fades; the four circle — "a few friends, or alone forever"
//   31–36 s  product card: The Maze™, tagline, fine print; fade to the QR screen
// All wording is in WORDS, all timings in B (seconds of film time).
// After FILM_END the QR screen takes over (lobby.js).

import { clamp, seg, io, inC, outBack, hump } from './util.js'

// ── Words ─────────────────────────────────────────────────────────────

const WORDS = {
  hi: 'Hi there! Right now, you’re just this little dot.',
  maze: 'We’re excited to introduce you to our innovative, interactive connection-building environment.',
  others: 'You’ll be immersed in a dynamic ecosystem of like-minded individuals.',
  most: 'The majority of our participants achieve successful social integration.',
  some: 'Some participants do not.',
  good: 'Let’s position you for a successful outcome!',
  choice: 'Level up your friendship.',
  product: 'The Maze',
  mark: '™',
  tagline: 'Friendship, delivered at scale.',
  fine: 'Being alone is also an option.',
  // the snapshot testimonials (written on each photo) and who said them
  snap1: '“We found each other in under a minute!”',
  who1: '— Dot & Dot',
  snap2: '“Our synergy has never been higher.”',
  who2: '— Dot, Dot & Dot',
  snap3: '“We exceeded our connection targets.”',
  who3: '— Dot, Dot, Dot & Dot',
}

// ── Beats (film seconds: [start, end]) ────────────────────────────────

const B = {
  glow:       [0.2, 0.7],    // a pinpoint of light appears in the dark
  beats:      [0.8, 1.4],    // two quick heartbeats (each a lub-dub)
  flood:      [1.8, 2.8],    // the light floods the screen
  born:       [3.0, 3.8],    // the dot pops into being
  capHi:      [3.3, 7.2],
  blink:      [4.3, 4.5],
  hop1:       [4.8, 5.5],    // eager little hops
  hop2:       [5.6, 6.05],
  lift:       [6.6, 7.3],    // picked up…
  capMaze:    [7.0, 10.4],
  drop:       [7.4, 7.75],   // …and dropped
  bounce1:    [7.75, 8.3],   // bouncy landing
  bounce2:    [8.3, 8.65],
  mazeIn:     [7.7, 8.9],
  pullBack:   [10, 13],      // the camera pulls back to the whole maze
  letterbox:  [10, 12.8],    // the black bars open out
  capOthers:  [10.2, 13.6],
  crowd:      [10.8, 12.6],  // the other dots fade in (staggered)
  capMost:    [13.4, 19.4],  // runs across the end of the maze and the snapshots
  snap1:      [14, 15.8],    // hard cut out of the maze: a pair in party hats poses — flash
  snap2:      [15.8, 17.6],  // a trio (top hat, bow, sunglasses) — flash
  snap3:      [17.6, 19.4],  // four in identical crowns — flash
  rain:       [19.4, 22.4],  // hard cut: one dot alone under its own rain cloud
  capSome:    [19.6, 22.4],
  duck:       [19.4, 22.4],  // the music drops almost to nothing (display.js)
  follow:     [22.4, 24],    // hard cut back to the maze; the camera moves in and follows our dot
  friendsIn:  [22.8, 23.6],
  roll:       [23.6, 27.6],  // our dot rolls off, gathering three friends
  capGood:    [23.2, 27.8],
  mazeOut:    [28, 29.2],
  toCircle:   [28, 29.6],    // the four glide into a circle
  capChoice:  [28.4, 31.6],
  toLogo:     [31.2, 32.6],  // the circle shrinks into a logo
  title:      [32.2, 33],
  tagline:    [33.1, 33.8],
  fine:       [33.9, 34.6],
  fadeOut:    [34.8, 36],
}

export const FILM_END = 36

const CAPTIONS = [
  ['hi', 'capHi', 46], ['maze', 'capMaze', 46], ['others', 'capOthers', 46],
  ['most', 'capMost', 52], ['some', 'capSome', 52], ['good', 'capGood', 58],
  ['choice', 'capChoice', 52],
]

// ── Stage ─────────────────────────────────────────────────────────────

const N = 21
const AX = 960, AY = 470
const S0 = 200, S1 = 820 / N, S2 = 88, TS = 96
const DOT = 0.6                      // dot diameter, in cells
const GAP = 0.72                     // spacing in the line of friends, in path steps
const FRIENDS_AT = [4, 7, 10]       // where the friends wait along our route
const win = (t, a, b) => Math.min(io(seg(t, a, a + 1.2)), 1 - io(seg(t, b - 1, b)))
const sg = (t, k) => seg(t, B[k][0], B[k][1])
const lerp = (a, b, k) => a + (b - a) * k
const logLerp = (a, b, k) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * k)
const at = (p, k) => {
  k = clamp(k, 0, p.length - 1)
  const i0 = Math.floor(k), i1 = Math.min(i0 + 1, p.length - 1), f = k - i0
  return [p[i0][0] + (p[i1][0] - p[i0][0]) * f, p[i0][1] + (p[i1][1] - p[i0][1]) * f]
}
// back and forth along a path, easing at each end
const swing = (p, t, period, phase = 0) => (p.length - 1) * (1 - Math.cos(2 * Math.PI * (t + phase) / period)) / 2

// One hop from a to b: crouch, up, land. h = height 0..1, sq = squash (+) / stretch (−)
function hopKey(t, a, b) {
  const p = (t - a) / (b - a)
  if (p <= 0 || p >= 1) return { h: 0, sq: 0 }
  if (p < 0.22) return { h: 0, sq: Math.sin(Math.PI * p / 0.22) }
  if (p < 0.72) { const q = (p - 0.22) / 0.5; return { h: Math.sin(Math.PI * q), sq: -0.35 * Math.sin(Math.PI * q) } }
  return { h: 0, sq: 0.8 * Math.sin(Math.PI * (p - 0.72) / 0.28) }
}
const hopEvery = (t, period, dur, phase = 0) => hopKey(((t + phase) % period + period) % period, 0, dur)

function buildMaze() {
  let s = 20261204
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const id = (c, r) => r * N + c
  const right = new Array(N * N).fill(true), bottom = new Array(N * N).fill(true)
  const adj = Array.from({ length: N * N }, () => [])
  const seen = new Array(N * N).fill(false)
  const start = id(10, 10)
  const stack = [start]; seen[start] = true
  while (stack.length) {
    const cur = stack[stack.length - 1], c = cur % N, r = (cur / N) | 0
    const opts = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N && !seen[id(x, y)])
    if (!opts.length) { stack.pop(); continue }
    const [x, y] = opts[Math.floor(rnd() * opts.length)], nx = id(x, y)
    if (x > c) right[cur] = false; else if (x < c) right[nx] = false; else if (y > r) bottom[cur] = false; else bottom[nx] = false
    adj[cur].push(nx); adj[nx].push(cur); seen[nx] = true; stack.push(nx)
  }
  const walls = [[0, 0, N, 0], [N, 0, N, N], [N, N, 0, N], [0, N, 0, 0]]
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (right[id(c, r)] && c < N - 1) walls.push([c + 1, r, c + 1, r + 1])
    if (bottom[id(c, r)] && r < N - 1) walls.push([c, r + 1, c + 1, r + 1])
  }
  const centre = (v) => [(v % N) + 0.5, ((v / N) | 0) + 0.5]
  const route = (from, want) => {
    const prev = new Array(N * N).fill(-1), dist = new Array(N * N).fill(-1)
    const q = [from]; dist[from] = 0
    while (q.length) { const u = q.shift(); for (const v of adj[u]) if (dist[v] < 0) { dist[v] = dist[u] + 1; prev[v] = u; q.push(v) } }
    let goal = from
    for (let i = 0; i < N * N; i++) {
      if (want < 0 ? dist[i] > dist[goal] : Math.abs(dist[i] - want) < Math.abs(dist[goal] - want)) goal = i
    }
    const ids = []
    for (let v = goal; v >= 0; v = prev[v]) ids.unshift(v)
    return { path: ids.map(centre), ids, goal }
  }

  // our dot's route, and the room the other dots keep from it (and each other)
  const ours = route(start, 13)
  const taken = new Set()
  const claim = (ids) => ids.forEach((i) => { taken.add(i); for (const v of adj[i]) taken.add(v) })
  claim(ours.ids)
  const fromCentre = (v) => Math.abs((v % N) - 10) + Math.abs(((v / N) | 0) - 10)
  const ends = []
  for (let i = 0; i < N * N; i++) if (adj[i].length === 1) ends.push(i)
  ends.sort(() => rnd() - 0.5)
  const pickEnd = (lo, hi) => {
    const e = ends.find((v) => !taken.has(v) && fromCentre(v) >= lo && fromCentre(v) <= hi) ?? ends.find((v) => !taken.has(v))
    claim([e]); return e
  }
  const walk = (want) => {
    for (let k = 0; k < 600; k++) {
      const st = Math.floor(rnd() * N * N)
      if (taken.has(st)) continue
      const r = route(st, want)
      if (r.ids.length >= want - 1 && r.ids.every((v) => !taken.has(v))) { claim(r.ids); return r.path }
    }
    return route(Math.floor(rnd() * N * N), want).path
  }
  const showoff = pickEnd(4, 14)
  const crowd = {
    showoff: centre(showoff),
    pair: walk(7), trio: walk(9), duos: [walk(6), walk(5)],
  }

  const rollers = []
  for (let i = 0; i < 9; i++) rollers.push({ path: route(Math.floor(rnd() * N * N), -1).path, phase: rnd() * 40, speed: 0.9 + rnd() * 0.5 })
  return { walls, together: ours.path, crowd, rollers }
}

let M = null
const maze = () => (M || (M = buildMaze()))

function walls(ctx, toX, toY, alpha = 1) {
  if (alpha <= 0) return
  ctx.globalAlpha = alpha
  ctx.strokeStyle = '#111'
  ctx.lineWidth = 2
  ctx.lineCap = 'square'
  ctx.beginPath()
  for (const w of maze().walls) { ctx.moveTo(toX(w[0]), toY(w[1])); ctx.lineTo(toX(w[2]), toY(w[3])) }
  ctx.stroke()
  ctx.globalAlpha = 1
}

function disc(ctx, cx, cy, r, fill, alpha = 1) {
  if (alpha <= 0 || r <= 0) return
  ctx.globalAlpha = alpha
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill()
  ctx.globalAlpha = 1
}

// A dot resting on the floor at (x, y) (its centre when unsquashed), squashed
// from its bottom; lift = pixels above the floor. rot ≠ null: squash about its
// centre along that angle instead (for spinning).
function blob(ctx, x, y, d, sx, sy, alpha = 1, lift = 0, rot = null) {
  if (alpha <= 0 || d <= 0 || sx <= 0 || sy <= 0) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#111'
  if (rot === null) {
    ctx.translate(x, y + d / 2 - lift)
    ctx.scale(sx, sy)
    ctx.beginPath(); ctx.arc(0, -d / 2, d / 2, 0, Math.PI * 2); ctx.fill()
  } else {
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(sx, sy)
    ctx.beginPath(); ctx.arc(0, 0, d / 2, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

// Title card background: the maze drifting slowly, dots rolling through it
export function drawTitle(ctx, tt) {
  const m = maze()
  ctx.fillStyle = '#f5f0e8'
  ctx.fillRect(-2000, -2000, 6000, 6000)
  const cx = 10.5 + 0.4 * Math.sin(tt * 0.05), cy = 10.5 + 4.2 * Math.sin(tt * 0.03)
  const tX = (x) => 960 + (x - cx) * TS, tY = (y) => 540 + (y - cy) * TS
  walls(ctx, tX, tY)
  for (const r of m.rollers) {
    const L = r.path.length - 1, u = (tt * r.speed + r.phase) % (2 * L)
    const [x, y] = at(r.path, u < L ? u : 2 * L - u)
    disc(ctx, tX(x), tY(y), 0.3 * TS, '#111')
  }
}

// A caption at the bottom; long ones wrap onto more lines, stacking upward
// (the last line stays at y)
const CAPTION_MAX = 1400
function wrapLines(ctx, text, max) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    const tryLine = line ? line + ' ' + word : word
    if (line && ctx.measureText(tryLine).width > max) { lines.push(line); line = word }
    else line = tryLine
  }
  if (line) lines.push(line)
  return lines
}
function caption(ctx, text, y, px, alpha, bg = '#f5f0e8') {
  if (alpha <= 0) return
  ctx.font = `${px}px Georgia, serif`
  // balanced: the narrowest width that still needs no more lines (no lonely last word)
  let lines = wrapLines(ctx, text, CAPTION_MAX)
  if (lines.length > 1) {
    let lo = CAPTION_MAX / lines.length, hi = CAPTION_MAX
    while (hi - lo > 8) {
      const mid = (lo + hi) / 2
      if (wrapLines(ctx, text, mid).length > lines.length) lo = mid; else hi = mid
    }
    lines = wrapLines(ctx, text, hi)
  }
  const w = Math.max(...lines.map(l => ctx.measureText(l).width))
  const lh = px * 1.25
  const top = y - (lines.length - 1) * lh
  ctx.globalAlpha = alpha
  ctx.fillStyle = bg
  ctx.fillRect(960 - w / 2 - 32, top - px * 0.95, w + 64, (lines.length - 1) * lh + px * 1.25 + 20)
  ctx.fillStyle = '#111'
  ctx.textAlign = 'center'
  lines.forEach((l, i) => ctx.fillText(l, 960, top + i * lh + px * 0.05))
  ctx.globalAlpha = 1
}

// where our dot's line has got to along its route, and where the camera looks
const leadAt = (t, L) => io(sg(t, 'roll')) * (L - GAP * 3)
function followPoint(t, tog) {
  const L = tog.length - 1
  let x = 0, y = 0, n = 0
  for (let d = -0.8; d <= 0.81; d += 0.2) {
    const [px, py] = at(tog, leadAt(t + d, L) + GAP * 1.5)
    x += px; y += py; n++
  }
  return [x / n, y / n]
}

// the circle's angle: quick and smooth, then settling as it becomes the logo
function circleAngle(t) {
  const W = 2.6, a = B.toLogo[0], tau = 0.7
  if (t < a) return W * t
  return W * a + 0.8 * (t - a) + (W - 0.8) * tau * (1 - Math.exp(-(t - a) / tau))
}

// ── Cut-aways: little "stock footage" shots outside the maze ─────────

function stroke(ctx, w, colour, draw) {
  ctx.lineWidth = w; ctx.strokeStyle = colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); draw(); ctx.stroke()
}

// ── Snapshots: friend groups in hats pose, jump, flash, freeze into photos ─
// Each snapshot (time τ from its start): the group slides together and jumps
// (live, full screen); at FREEZE the camera flashes and the frame appears;
// the photo then settles onto the pile, with its testimonial underneath.
const FREEZE = 0.7
const PHOTO_X = 960, PHOTO_Y = 430
const SNAPS = [
  { beat: 'snap1', words: ['snap1', 'who1'], props: ['party', 'party'],
    at: [-85, 85], pile: [-170, 20, -0.1, 0.78] },
  { beat: 'snap2', words: ['snap2', 'who2'], props: ['tophat', 'bow', 'shades'],
    at: [-150, 0, 150], pile: [170, -6, 0.08, 0.78] },
  { beat: 'snap3', words: ['snap3', 'who3'], props: ['crown', 'crown', 'crown', 'crown'],
    at: [-190, -63, 63, 190], pile: [0, 8, -0.03, 0.84] },
]

const PAPER = '#f5f0e8', INK = '#111'
function prop(ctx, kind, x, y, d, tilt) {
  ctx.save()
  ctx.translate(x, y); ctx.rotate(tilt)
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  const top = -d * 0.42
  if (kind === 'party') {
    ctx.beginPath(); ctx.moveTo(-d * 0.27, top + 6); ctx.lineTo(0, top - d * 0.62); ctx.lineTo(d * 0.27, top + 6); ctx.closePath()
    ctx.fillStyle = PAPER; ctx.fill(); ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-d * 0.18, top - d * 0.12); ctx.lineTo(d * 0.08, top - d * 0.28)
    ctx.moveTo(-d * 0.08, top - d * 0.36); ctx.lineTo(d * 0.06, top - d * 0.45)
    ctx.stroke()
    ctx.beginPath(); ctx.arc(0, top - d * 0.64, d * 0.07, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill()
  } else if (kind === 'tophat') {
    ctx.fillStyle = INK
    ctx.fillRect(-d * 0.42, top - d * 0.02, d * 0.84, d * 0.08)
    ctx.fillRect(-d * 0.26, top - d * 0.56, d * 0.52, d * 0.56)
    ctx.fillStyle = PAPER; ctx.fillRect(-d * 0.26, top - d * 0.14, d * 0.52, d * 0.06)
  } else if (kind === 'bow') {
    ctx.fillStyle = PAPER
    ctx.beginPath()
    ctx.moveTo(0, top); ctx.lineTo(-d * 0.3, top - d * 0.2); ctx.lineTo(-d * 0.3, top + d * 0.14); ctx.closePath()
    ctx.moveTo(0, top); ctx.lineTo(d * 0.3, top - d * 0.2); ctx.lineTo(d * 0.3, top + d * 0.14); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.arc(0, top - d * 0.03, d * 0.07, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); ctx.stroke()
  } else if (kind === 'shades') {
    ctx.strokeStyle = PAPER; ctx.lineWidth = 4
    ctx.beginPath()
    ctx.rect(-d * 0.36, -d * 0.12, d * 0.3, d * 0.18); ctx.rect(d * 0.06, -d * 0.12, d * 0.3, d * 0.18)
    ctx.moveTo(-d * 0.06, -d * 0.08); ctx.lineTo(d * 0.06, -d * 0.08)
    ctx.stroke()
  } else if (kind === 'crown') {
    const w = d * 0.3, h = d * 0.32
    ctx.beginPath()
    ctx.moveTo(-w, top + 4); ctx.lineTo(-w, top - h); ctx.lineTo(-w / 2, top - h * 0.45); ctx.lineTo(0, top - h * 1.1)
    ctx.lineTo(w / 2, top - h * 0.45); ctx.lineTo(w, top - h); ctx.lineTo(w, top + 4); ctx.closePath()
    ctx.fillStyle = PAPER; ctx.fill(); ctx.stroke()
  }
  ctx.restore()
}

// one snapshot's picture, centred on (0, 0); tf = its time (frozen after FREEZE)
function snapScene(ctx, snap, tf) {
  const d = 110, n = snap.at.length
  const come = io(seg(tf, 0.05, 0.35))                 // slide together
  const jump = Math.sin(Math.PI * seg(tf, 0.35, 1.05))  // jump: the photo catches them at the top
  const crouch = hump(tf, 0.25, 0.38)
  snap.at.forEach((x0, j) => {
    const x = x0 * (1.5 - 0.5 * come)
    const lift = 46 * jump
    const sx = 1 + 0.18 * crouch - 0.06 * jump, sy = 1 - 0.2 * crouch + 0.08 * jump
    const tilt = (n === 4 ? 0 : (j - (n - 1) / 2) * 0.14) * jump   // the four are identical. exactly.
    blob(ctx, x, 70, d, sx, sy, 1, lift)
    prop(ctx, snap.props[j], x, 70 - lift - d * (sy - 1), d, tilt)
  })
}

function polaroid(ctx, snap, tf, x, y, rot, s, textA) {
  ctx.save()
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s)
  ctx.fillStyle = '#fdfbf6'; ctx.fillRect(-330, -235, 660, 580)
  ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.strokeRect(-330, -235, 660, 580)
  ctx.fillStyle = '#ebe5da'; ctx.fillRect(-300, -205, 600, 410)
  ctx.save(); ctx.beginPath(); ctx.rect(-300, -205, 600, 410); ctx.clip()
  snapScene(ctx, snap, tf)
  ctx.restore()
  if (textA > 0) {
    ctx.globalAlpha = textA; ctx.textAlign = 'center'; ctx.fillStyle = INK
    ctx.font = 'italic 32px Georgia, serif'; ctx.fillText(WORDS[snap.words[0]], 0, 262)
    ctx.fillStyle = '#555'; ctx.font = '24px Georgia, serif'; ctx.fillText(WORDS[snap.words[1]], 0, 310)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

function snapshotShot(ctx, local) {
  const t = B.snap1[0] + local
  snapFlash = 0
  ctx.fillStyle = PAPER
  ctx.fillRect(-2000, -2000, 6000, 6000)
  let flash = 0
  SNAPS.forEach((snap) => {
    const [a] = B[snap.beat], tau = t - a
    if (tau < 0) return
    if (tau < FREEZE) {                                 // live: full screen, no frame; the pile is hidden
      ctx.fillStyle = PAPER; ctx.fillRect(-2000, -2000, 6000, 6000)
      ctx.save(); ctx.translate(PHOTO_X, PHOTO_Y); snapScene(ctx, snap, tau); ctx.restore()
      return
    }
    const k = io(seg(tau, FREEZE + 0.15, FREEZE + 0.7))
    const [px, py, pr, ps] = snap.pile
    polaroid(ctx, snap, FREEZE, PHOTO_X + px * k, PHOTO_Y + py * k, pr * k, 1 + (ps - 1) * k, io(seg(tau, FREEZE + 0.1, FREEZE + 0.5)))
    flash = Math.max(flash, 1 - io(seg(tau, FREEZE, FREEZE + 0.35)))
  })
  snapFlash = flash          // drawn over everything, captions included (drawFilm)
}
let snapFlash = 0

const RAIN_PAPER = '#f5f0e8'   // the same paper: a nice day everywhere else

// one dot by itself, with its own little rain cloud. A nice day everywhere
// else; nothing moves but the rain (and the cloud, just slightly).
function rainShot(ctx, t, k) {
  const G = 700, d = 96, X = 960
  ctx.fillStyle = RAIN_PAPER
  ctx.fillRect(-2000, -2000, 6000, 6000)
  stroke(ctx, 2, '#111', () => { ctx.moveTo(360, G); ctx.lineTo(1560, G) })
  blob(ctx, X, G - d / 2, d, 1.1, 0.86)
  // the cloud: a lumpy grey puff, bobbing a little, right over the dot
  const CY = 330 + 6 * Math.sin(t * 2.2), CX = X + 4 * Math.sin(t * 1.3)
  const W = 120                                  // half the rain's width
  const hash = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x) }
  // rain: short slanted lines, only under the cloud
  ctx.save()
  ctx.beginPath(); ctx.rect(CX - W - 40, CY, 2 * W + 60, G - CY); ctx.clip()
  ctx.lineWidth = 2; ctx.strokeStyle = '#6f6a63'; ctx.lineCap = 'round'
  ctx.beginPath()
  const SLANT = 0.12, SPEED = 1500, LEN = 46, SPAN = G - CY + 60
  for (let i = 0; i < 46; i++) {
    const x0 = CX - W + hash(i) * 2 * W
    const y = CY + ((t * SPEED * (0.85 + 0.3 * hash(i + 500)) + hash(i + 900) * SPAN) % SPAN)
    const x = x0 - (y - CY) * SLANT
    ctx.moveTo(x, y); ctx.lineTo(x + LEN * SLANT, y - LEN)
  }
  ctx.stroke()
  ctx.restore()
  // splashes: tiny rings on the ground beside the dot and on its back
  ctx.lineWidth = 1.4; ctx.strokeStyle = '#6f6a63'
  for (let i = 0; i < 12; i++) {
    const period = 0.45 + hash(i + 40) * 0.4, u = ((t + hash(i + 70) * period) % period) / period
    const onDot = i < 4
    const x = onDot ? X + (hash(i + 11) - 0.5) * 60 : CX - W + 10 + hash(i + 11) * (2 * W - 20)
    if (!onDot && Math.abs(x - X) < 56) continue
    const y = onDot ? G - d * 0.86 + 4 : G
    ctx.globalAlpha = 1 - u
    ctx.beginPath(); ctx.ellipse(x, y, 3 + 16 * u, 1.2 + 4 * u, 0, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#8a857e'
  ctx.beginPath()
  for (const [dx, dy, r] of [[-95, 18, 50], [-45, -22, 64], [25, -38, 72], [92, 10, 52], [45, 26, 52], [-30, 30, 52], [0, 22, 60]]) {
    ctx.moveTo(CX + dx + r, CY + dy); ctx.arc(CX + dx, CY + dy, r, 0, Math.PI * 2)
  }
  ctx.fill()
}

// Draws a cut-away if one is on at time t; returns its paper colour, or null
function cutaway(ctx, t) {
  const shots = [[B.snap1[0], B.snap3[1], snapshotShot, PAPER], [B.rain[0], B.rain[1], rainShot, RAIN_PAPER]]
  for (const [a, b, draw, paper] of shots) {
    if (t >= a && t < b) { draw(ctx, t - a, (t - a) / (b - a)); return paper }
  }
  return null
}

// How loud the music should be at film time t (0–1): it drops out in the rain
export function musicLevel(t) {
  return t >= B.duck[0] && t < B.duck[1] ? 0.12 : 1
}

// The film at time t (seconds)
export function drawFilm(ctx, t) {
  const m = maze(), C = m.crowd, tog = m.together, L = tog.length - 1
  ctx.fillStyle = '#f5f0e8'
  ctx.fillRect(-2000, -2000, 6000, 6000)

  // the cut-aways (hard cuts, no maze); the captions still run over them
  const paper = cutaway(ctx, t)
  if (paper) {
    for (const [w, k, px] of CAPTIONS) caption(ctx, WORDS[w], 950, px, win(t, B[k][0], B[k][1]), paper)
    if (snapFlash > 0 && t < B.snap3[1]) { ctx.globalAlpha = snapFlash; ctx.fillStyle = '#fff'; ctx.fillRect(-2000, -2000, 6000, 6000); ctx.globalAlpha = 1 }
    return
  }

  // ── camera: close on the dot, pull back, lean toward the lone dot, then follow
  let S = logLerp(S0, S1, io(sg(t, 'pullBack')))
  let cx = 10.5, cy = 10.5
  const fk = io(sg(t, 'follow'))
  if (fk > 0) {
    const [fx, fy] = followPoint(t, tog)
    cx = lerp(cx, fx, fk); cy = lerp(cy, fy, fk); S = logLerp(S, S2, fk)
  }
  const toX = (wx) => AX + (wx - cx) * S, toY = (wy) => AY + (wy - cy) * S
  const D = DOT * S

  // ── the four in a circle (later shrinking into the logo)
  const circ = io(sg(t, 'toCircle')), logo = io(sg(t, 'toLogo'))
  const cardFade = 1 - io(sg(t, 'fadeOut'))
  const ccy = lerp(510, 300, logo), R = lerp(175, 54, logo), cd = lerp(46, 28, logo)
  const place = (x, y, d, j) => {
    const a = circleAngle(t) - j * Math.PI / 2
    return { x: lerp(x, 960 + R * Math.cos(a), circ), y: lerp(y, ccy + R * Math.sin(a), circ), d: lerp(d, cd, circ) }
  }

  // ── maze walls
  const mazeOp = io(sg(t, 'mazeIn')) * (1 - io(sg(t, 'mazeOut')))
  walls(ctx, toX, toY, mazeOp)

  // ── the other dots
  if (t > B.crowd[0] && t < B.mazeOut[1]) {
    const fadeIn = (i) => io(seg(t, B.crowd[0] + i * 0.15, B.crowd[0] + i * 0.15 + 0.8))
    const out = 1 - io(sg(t, 'mazeOut'))
    // a pair, hopping in perfect sync
    {
      const u = swing(C.pair, t, 9), h = hopEvery(t, 0.55, 0.5)
      for (const k of [u, u - 0.8]) {
        const [x, y] = at(C.pair, k)
        blob(ctx, toX(x), toY(y), D, 1 + 0.22 * h.sq, 1 - 0.22 * h.sq, fadeIn(0) * out, h.h * 0.3 * S)
      }
    }
    // a trio, rolling in a tight conga line, swaying in turn
    {
      const u = swing(C.trio, t, 10, 2)
      for (let j = 0; j < 3; j++) {
        const k = u - j * 0.58
        const [x, y] = at(C.trio, k), [x2, y2] = at(C.trio, k + 0.05), [x1, y1] = at(C.trio, k - 0.05)
        const dl = Math.hypot(x2 - x1, y2 - y1) || 1, sway = 0.08 * Math.sin(t * 7 + j * Math.PI)
        blob(ctx, toX(x - (y2 - y1) / dl * sway), toY(y + (x2 - x1) / dl * sway), D, 1, 1, fadeIn(1) * out)
      }
    }
    // two ordinary pairs, rolling along together
    C.duos.forEach((p, i) => {
      const u = swing(p, t, 7 + i * 1.7, i * 3)
      for (const k of [u, u - 0.72]) { const [x, y] = at(p, k); blob(ctx, toX(x), toY(y), D, 1, 1, fadeIn(2 + i) * out) }
    })
    // a show-off, spinning fast circles at the end of a corridor
    {
      const a = t * 8.5
      const x = C.showoff[0] + 0.2 * Math.cos(a), y = C.showoff[1] + 0.2 * Math.sin(a)
      blob(ctx, toX(x), toY(y), D, 1.28, 0.8, fadeIn(4) * out, 0, a + Math.PI / 2)
    }
  }

  // ── our dot's position: in the middle, then rolling off along its route
  const lead = leadAt(t, L)
  let [wx, wy] = t < B.roll[0] ? [10.5, 10.5] : at(tog, lead)

  // ── three friends: waiting along the route, hopping identically, in step;
  //    once joined, they roll in front of our dot (still hopping as one)
  if (t > B.friendsIn[0] && t < FILM_END) {
    const h = hopEvery(t, 0.62, 0.55), hop = 1 - circ
    FRIENDS_AT.forEach((p, j) => {
      const k = Math.max(p, lead + GAP * (j + 1))
      const [fx, fy] = at(tog, k)
      const pl = place(toX(fx), toY(fy), D, j + 1)
      const sq = h.sq * hop
      blob(ctx, pl.x, pl.y, pl.d, 1 + 0.22 * sq, 1 - 0.22 * sq, io(sg(t, 'friendsIn')) * cardFade, h.h * 0.26 * S * hop)
    })
  }

  // ── darkness, then the light opening up
  if (t < B.flood[1] + 0.2) {
    ctx.fillStyle = '#000'
    ctx.fillRect(-2000, -2000, 6000, 6000)
    const [b1, b2] = B.beats
    const beat = [b1, b1 + 0.32, b2, b2 + 0.32].reduce((a, c) => a + Math.max(0, 1 - Math.abs(t - c) / 0.2), 0)
    const ld = t < B.flood[0] ? 6 + 10 * beat : 6 + 2594 * inC(sg(t, 'flood'))
    disc(ctx, AX, AY, ld / 2, '#f5f0e8', io(sg(t, 'glow')))
  }

  // ── our dot: born, blinks, hops; picked up, dropped, bounces
  let sx = 1, sy = 1, lift = 0
  const born = t < B.born[0] ? 0 : outBack(sg(t, 'born'))
  if (t > B.born[1] && t < B.roll[0]) { const b = 1 + 0.045 * Math.sin(2 * Math.PI * (t - B.born[1]) / 2.6); sx *= b; sy *= b }
  sy *= 1 - 0.85 * hump(t, B.blink[0], B.blink[1])
  for (const [k, hgt] of [['hop1', 0.55], ['hop2', 0.3], ['bounce1', 0.32], ['bounce2', 0.12]]) {
    const h = hopKey(t, B[k][0], B[k][1])
    sx *= 1 + 0.24 * h.sq; sy *= 1 - 0.24 * h.sq; lift += h.h * hgt * S
  }
  const up = io(sg(t, 'lift')) - inC(sg(t, 'drop'))
  wy -= 0.5 * up; sx *= 1 + 0.12 * up; sy *= 1 + 0.12 * up
  sx *= born; sy *= born
  const dp = place(toX(wx), toY(wy), D, 0)
  if (born > 0) blob(ctx, dp.x, dp.y, dp.d, sx, sy, cardFade, lift * (1 - circ))

  // ── captions
  for (const [w, k, px] of CAPTIONS) caption(ctx, WORDS[w], 950, px, win(t, B[k][0], B[k][1]))

  // ── product card
  if (t > B.title[0]) {
    ctx.textAlign = 'center'
    ctx.fillStyle = '#111'
    const ta = io(sg(t, 'title')) * cardFade
    if (ta > 0) {
      const pop = outBack(sg(t, 'title'))
      ctx.save()
      ctx.globalAlpha = ta
      ctx.translate(960, 540)
      ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop)
      ctx.font = '150px Georgia, serif'
      const w = ctx.measureText(WORDS.product).width
      ctx.fillText(WORDS.product, 0, 0)
      ctx.font = '54px Georgia, serif'
      ctx.textAlign = 'left'
      ctx.fillText(WORDS.mark, w / 2 + 6, -70)
      ctx.restore()
    }
    ctx.textAlign = 'center'
    const ga = io(sg(t, 'tagline')) * cardFade
    if (ga > 0) { ctx.globalAlpha = ga; ctx.font = 'italic 52px Georgia, serif'; ctx.fillText(WORDS.tagline, 960, 660) }
    const fa = io(sg(t, 'fine')) * cardFade
    if (fa > 0) { ctx.globalAlpha = fa; ctx.fillStyle = '#8a8580'; ctx.font = '22px Georgia, serif'; ctx.fillText(WORDS.fine, 960, 1020) }
    ctx.globalAlpha = 1
  }

  // ── letterbox bars at the start, opening out as the camera pulls back
  const bar = 96 * (1 - io(sg(t, 'letterbox')))
  if (bar > 0.5) {
    ctx.fillStyle = '#000'
    ctx.fillRect(-2000, -2000, 6000, 2000 + bar)
    ctx.fillRect(-2000, 1080 - bar, 6000, 2000 + bar)
  }
}
