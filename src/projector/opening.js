// The opening film on the projector (index.html), drawn on a 1920×1080 stage.
//
// Title card: a maze drifting slowly, dots rolling through it (Begin is a
// button over it, in index.html). Then the film: a cheery, slightly too
// cheery ad for The Maze™ (~68 s; music: audio/opening.mp3, run by display.js).
//   0–5 s    darkness, a quick double heartbeat of light, the light floods in
//   5–12 s   a dot is born, blinks, does an eager little hop — "Hi there!…"
//   12–19 s  picked up, dropped into the maze, bouncy landing — "…A fun one!"
//   19–25 s  the camera pulls back, the letterbox opens — "lots of other dots"
//   25–37 s  the other dots: a pair hopping in perfect sync, a trio in a conga
//            line, a show-off spinning circles, and a lone dot in a dead end
//            hopping hopefully, then shrinking away — "Most dots find friends!"
//            → "Some don't."
//   37–47 s  our dot rolls off; three friends join, hopping identically, in step
//   47–58 s  the maze fades; the four circle, too smooth, too fast
//   58–68 s  product card: The Maze™, tagline, fine print; fade to the QR screen
// All wording is in WORDS, all timings in B (seconds of film time).
// After FILM_END the QR screen takes over (lobby.js).

import { clamp, seg, io, inC, outBack, hump } from './util.js'

// ── Words ─────────────────────────────────────────────────────────────

const WORDS = {
  hi: 'Hi there! Right now, you’re just this little dot.',
  maze: 'We’re going to put you in a maze. A fun one!',
  others: 'There are lots of other dots in here.',
  most: 'Most dots find friends!',
  some: 'Some don’t.',
  good: 'Let’s make sure you’re one of the good ones!',
  scared: 'There’s nothing to be scared of.',
  choice: 'It’s a simple choice: a few friends, or alone forever.',
  product: 'The Maze',
  mark: '™',
  tagline: 'The only way you’ll ever find friends.',
  fine: 'Being alone is also an option.',
}

// ── Beats (film seconds: [start, end]) ────────────────────────────────

const B = {
  glow:       [0.4, 1.3],    // a pinpoint of light appears in the dark
  beats:      [1.5, 2.6],    // two quick heartbeats (each a lub-dub)
  flood:      [3.3, 5.0],    // the light floods the screen
  born:       [5.3, 6.6],    // the dot pops into being
  capHi:      [6.4, 11.8],
  blink:      [7.5, 7.8],
  hop1:       [8.5, 9.4],    // eager little hops
  hop2:       [9.6, 10.25],
  lift:       [12.2, 13.2],  // picked up…
  capMaze:    [12.6, 18.6],
  drop:       [13.35, 13.75],// …and dropped
  bounce1:    [13.75, 14.45],// bouncy landing
  bounce2:    [14.45, 14.9],
  mazeIn:     [13.7, 15.4],
  pullBack:   [19, 24.5],    // the camera pulls back to the whole maze
  letterbox:  [19, 24],      // the black bars open out
  capOthers:  [19.4, 24.8],
  crowd:      [21, 24],      // the other dots fade in (staggered)
  capMost:    [25.2, 33.4],
  lonelyPush: [28.6, 30.8],  // the camera leans toward the lone dot
  lonelyFade: [30.8, 33.4],  // …which shrinks and fades
  capSome:    [33.6, 37.2],
  pushBack:   [34.8, 37.2],
  follow:     [37, 39.6],    // the camera moves in and follows our dot
  friendsIn:  [37.6, 38.8],
  roll:       [38.6, 46.4],  // our dot rolls off, gathering three friends
  capGood:    [38.4, 46.6],
  mazeOut:    [47, 49],
  toCircle:   [47, 50],      // the four glide into a circle
  capScared:  [48.4, 52.8],
  capChoice:  [53.1, 57.6],
  toLogo:     [57.4, 59.8],  // the circle shrinks into a logo
  title:      [59, 60.4],
  tagline:    [60.8, 62],
  fine:       [63.6, 65.2],
  fadeOut:    [66.4, 68],
}

export const FILM_END = 68

const CAPTIONS = [
  ['hi', 'capHi', 46], ['maze', 'capMaze', 46], ['others', 'capOthers', 46],
  ['most', 'capMost', 52], ['some', 'capSome', 52], ['good', 'capGood', 58],
  ['scared', 'capScared', 52], ['choice', 'capChoice', 52],
]

// ── Stage ─────────────────────────────────────────────────────────────

const N = 21
const AX = 960, AY = 470
const S0 = 200, S1 = 820 / N, S2 = 88, TS = 96
const DOT = 0.6                      // dot diameter, in cells
const GAP = 0.72                     // spacing in the line of friends, in path steps
const FRIENDS_AT = [6, 11, 16]       // where the friends wait along our route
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
  const ours = route(start, 22)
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
  const lone = pickEnd(5, 8)
  const showoff = pickEnd(4, 14)
  const crowd = {
    lone: centre(lone), loneDoor: centre(adj[lone][0]),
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

function caption(ctx, text, y, px, alpha) {
  if (alpha <= 0) return
  ctx.font = `${px}px Georgia, serif`
  const w = ctx.measureText(text).width
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#f5f0e8'
  ctx.fillRect(960 - w / 2 - 32, y - px * 0.95, w + 64, px * 1.25 + 20)
  ctx.fillStyle = '#111'
  ctx.textAlign = 'center'
  ctx.fillText(text, 960, y + px * 0.05)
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

// The film at time t (seconds)
export function drawFilm(ctx, t) {
  const m = maze(), C = m.crowd, tog = m.together, L = tog.length - 1
  ctx.fillStyle = '#f5f0e8'
  ctx.fillRect(-2000, -2000, 6000, 6000)

  // ── camera: close on the dot, pull back, lean toward the lone dot, then follow
  let S = logLerp(S0, S1, io(sg(t, 'pullBack')))
  let cx = 10.5, cy = 10.5
  const lean = io(sg(t, 'lonelyPush')) - io(sg(t, 'pushBack'))
  cx = lerp(cx, C.lone[0], 0.85 * lean); cy = lerp(cy, C.lone[1] - 1.2, 0.85 * lean); S *= 1 + 1.3 * lean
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
    const fadeIn = (i) => io(seg(t, B.crowd[0] + i * 0.3, B.crowd[0] + i * 0.3 + 1))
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
    // the lone dot in a dead end: small hopeful hops toward the opening, then it shrinks away
    {
      const gone = io(sg(t, 'lonelyFade'))
      const h = t < B.lonelyFade[0] + 0.6 ? hopEvery(t, 1.6, 0.6, 0.3) : { h: 0, sq: 0 }
      const lean = 0.12 * h.h
      const x = lerp(C.lone[0], C.loneDoor[0], lean), y = lerp(C.lone[1], C.loneDoor[1], lean)
      const k = 1 - gone
      blob(ctx, toX(x), toY(y), D * k, 1 + 0.2 * h.sq, 1 - 0.2 * h.sq, fadeIn(5) * k, h.h * 0.18 * S)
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
