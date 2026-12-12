// DEMO ONLY: a second opening film, waiting for the team's approval. The real
// game still plays src/projector/opening.js. Watch both in demo/opening.html.
//
// The audience works for the company, and this is their mandatory re-training.
// Drawn on a 1920×1080 stage, 27 seconds:
//   0–3 s        training-video title card
//   3–7 s        the office: rows of dots in cubicles, hopping in time. The
//                one in the middle (you) is half a beat late.
//   7–11 s       the hopping stops; everyone shuffles a little away from you
//   11–17 s      the whole office becomes the maze: the cubicle walls swing
//                and lock into place, rippling out from yours, everyone still
//                inside. They fade from sight until you only see yourself.
//   17–20.4 s    silence. The office again, everyone hopping in time. Your
//                cubicle is empty; its light clicks off.
//   20.4–27 s    the end card
//
// The office and the maze share one grid: one cubicle = one maze cell = one
// dot. Same exports as src/projector/opening.js (drawFilm, FILM_END,
// musicLevel), plus musicTime, so it can be swapped in later.

import { clamp, seg, io, outBack, hump } from '../src/projector/util.js'

// ── Words ─────────────────────────────────────────────────────────────

const WORDS = {
  title: 'Mandatory Re-training',
  internal: 'For internal use only.',
  hello: 'Hello, valued employee!',
  review: 'Your recent review raised some concerns.',
  enrolled: 'You’ve been enrolled in The Maze™.',
  task: 'Find your friends to complete your training.',
  threat: 'Otherwise, we’ll have to let you go.',
  product: 'The Maze',
  mark: '™',
  tagline: 'Find your friends. Keep your job.',
  fine: 'Attendance is mandatory.',
}

// ── Beats (film seconds: [start, end]) ────────────────────────────────

const B = {
  card:       [0.2, 3],
  office:     [3, 11],
  capHello:   [3.5, 6.8],
  widen:      [3.6, 5.8],      // from you, out to the whole office
  hopStops:   7,
  capReview:  [7.4, 10.9],
  lean:       [7, 9.6],        // the camera moves in on you
  shuffle1:   [8.2, 8.6],      // everyone edges away…
  shuffle2:   [9.3, 9.7],      // …and a little more
  widen2:     [10.3, 11.5],
  swing:      [11, 13.2],      // the office becomes the maze
  capEnrolled:[11.2, 13.9],
  vanish:     [13.1, 14.1],    // most of the dots fade from sight
  roll:       [13.5, 16.6],    // the rest roll off down the corridors…
  vanishLast: [14.7, 15.9],    // …and fade too
  capTask:    [14.1, 16.9],
  threat:     [17, 20.4],      // hard cut, silence
  capThreat:  [17.5, 20.2],
  lightOff:   18.9,
  title:      [20.5, 21.2],
  tagline:    [21.7, 22.4],
  fine:       [23.3, 24],
  fadeOut:    [26, 27],
}
export const FILM_END = 27

// The music drops out completely for the threat, and fades at the very end
export function musicLevel(t) {
  if (t >= B.threat[0] && t < B.threat[1]) return 0
  return 1 - seg(t, FILM_END - 0.6, FILM_END)
}
// Where in audio/opening.mp3 (made for the 36 s film) to be at film time t:
// during the silence it skips ahead, so the track's own ending lands on ours
const TRACK_END = 36
export const musicTime = (t) => (t < B.threat[1] ? t : t + TRACK_END - FILM_END)

// ── The grid: office and maze ─────────────────────────────────────────

const COLS = 13, ROWS = 7, ME = [6, 3]     // you're in the middle
const CX = 960, CY = 452                   // the middle of the grid on the stage
const WIDE = 112                           // px per cell with everything in view
const DOT = 0.42                           // dot size, in cells
const DESK = 0.62                          // how far a cubicle's side walls reach
const BEAT = 0.6                           // seconds per hop
const PAPER = '#f5f0e8', INK = '#111', LIT = '#fffdf8', UNLIT = '#35322e'

const lerp = (a, b, k) => a + (b - a) * k
const id = (c, r) => r * COLS + c
const me = id(...ME)

function build() {
  let s = 20261214
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }

  // the maze (recursive backtracker, like the game's)
  const n = COLS * ROWS
  const adj = Array.from({ length: n }, () => [])
  const seen = new Set([me]), stack = [me]
  while (stack.length) {
    const cur = stack[stack.length - 1], c = cur % COLS, r = (cur / COLS) | 0
    const opts = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !seen.has(id(x, y)))
    if (!opts.length) { stack.pop(); continue }
    const v = id(...opts[Math.floor(rnd() * opts.length)])
    adj[cur].push(v); adj[v].push(cur); seen.add(v); stack.push(v)
  }

  // Walls by name: 'h,x,y' runs right from (x, y); 'v,x,y' runs down from it
  const office = [], need = []
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) office.push(`h,${x},${y}`)          // each cubicle's back
    for (let x = 0; x <= COLS; x++) office.push(`v,${x},${y}`)         // and its sides
  }
  for (let x = 0; x < COLS; x++) for (let y = 0; y <= ROWS; y++)
    if (y === 0 || y === ROWS || !adj[id(x, y)].includes(id(x, y - 1))) need.push(`h,${x},${y}`)
  for (let x = 0; x <= COLS; x++) for (let y = 0; y < ROWS; y++)
    if (x === 0 || x === COLS || !adj[id(x, y)].includes(id(x - 1, y))) need.push(`v,${x},${y}`)

  // Which cubicle wall makes which maze wall: a quarter turn about a shared
  // corner if there's one to spare, otherwise a wall that's already there
  const parse = (w) => { const [k, x, y] = w.split(','); return [k, +x, +y] }
  const ends = (w) => { const [k, x, y] = parse(w); return k === 'h' ? [[x, y], [x + 1, y]] : [[x, y], [x, y + 1]] }
  const touching = {}
  for (const w of office) for (const e of ends(w)) (touching[e] ||= []).push(w)
  const options = {}
  for (const w of need) {
    const turns = ends(w).flatMap(e => touching[e] || []).filter(o => o[0] !== w[0]).sort(() => rnd() - 0.5)
    options[w] = office.includes(w) ? [...turns, w] : turns
  }
  const usedBy = {}
  const place = (w, tried) => {
    for (const o of options[w]) {
      if (tried.has(o)) continue
      tried.add(o)
      if (!usedBy[o] || place(usedBy[o], tried)) { usedBy[o] = w; return true }
    }
    return false
  }
  const late = need.filter(w => !place(w, new Set()))   // any left over simply draw in
  const same = (a, b) => a[0] === b[0] && a[1] === b[1]
  const delayAt = (x, y) => Math.hypot(x - 6.5, y - 3.5) / 7.4        // 0 at you … 1 in the corners
  const walls = office.map((o) => {
    const [a, b] = ends(o), side = o[0] === 'v', to = usedBy[o]
    const w = { a, b, side, delay: delayAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }
    if (to === o) return { ...w, kind: 'stay' }
    if (!to) return { ...w, kind: 'fold' }
    const t = ends(to)
    const hinge = [a, b].find(p => t.some(q => same(p, q)))
    const free = same(hinge, a) ? b : a, goal = t.find(q => !same(hinge, q))
    const a0 = Math.atan2(free[1] - hinge[1], free[0] - hinge[0])
    let turn = Math.atan2(goal[1] - hinge[1], goal[0] - hinge[0]) - a0
    if (turn > Math.PI) turn -= 2 * Math.PI
    if (turn < -Math.PI) turn += 2 * Math.PI
    return { ...w, kind: 'swing', hinge, a0, turn }
  })
  for (const w of late) { const [a, b] = ends(w); walls.push({ a, b, kind: 'draw', delay: delayAt(a[0], a[1]) }) }

  // Who rolls off down a corridor: you, and a few others with room to move
  // (nobody's path touches anyone else's)
  const taken = new Set(), paths = {}
  const wander = (from, want) => {
    const path = [from], been = new Set(path)
    while (path.length <= want) {
      const next = adj[path[path.length - 1]].filter(v => !been.has(v) && !taken.has(v))
      if (!next.length) break
      const v = next[Math.floor(rnd() * next.length)]
      been.add(v); path.push(v)
    }
    if (path.length < 4) return false
    path.forEach(v => taken.add(v))
    paths[from] = path.map(v => [(v % COLS) + 0.5, ((v / COLS) | 0) + 0.5])
    return true
  }
  wander(me, 5)
  for (let k = 0; k < 400 && Object.keys(paths).length < 14; k++) {
    const v = Math.floor(rnd() * n)
    if (!taken.has(v)) wander(v, 4)
  }

  const dots = []
  for (let v = 0; v < n; v++) {
    const c = v % COLS, r = (v / COLS) | 0
    const dx = c - ME[0], dy = r - ME[1], d = Math.hypot(dx, dy)
    dots.push({ v, x: c + 0.5, y: r + 0.5, mine: v === me, path: paths[v], luck: rnd(),
      away: d ? [dx / d, dy / d] : [0, 0], far: d, delay: delayAt(c + 0.5, r + 0.5) })
  }
  return { walls, dots }
}
let G = null
const grid = () => (G || (G = build()))

// ── Drawing ───────────────────────────────────────────────────────────

const clear = (ctx) => { ctx.globalAlpha = 1; ctx.fillStyle = PAPER; ctx.fillRect(-2000, -2000, 6000, 6000) }

// A dot resting on the floor, squashed from its bottom; yours has a thin ring
function dot(ctx, x, y, d, sx, sy, alpha, lift, mine) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y + d / 2 - lift)
  ctx.scale(sx, sy)
  ctx.fillStyle = INK
  ctx.beginPath(); ctx.arc(0, -d / 2, d / 2, 0, Math.PI * 2); ctx.fill()
  if (mine) {
    ctx.lineWidth = d * 0.05; ctx.strokeStyle = INK
    ctx.beginPath(); ctx.arc(0, -d / 2, d * 0.64, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.restore()
}

// One hop: crouch, up, land (h = height 0–1, sq = squash + / stretch −)
function hop(p) {
  if (p <= 0 || p >= 1) return { h: 0, sq: 0 }
  if (p < 0.22) return { h: 0, sq: Math.sin(Math.PI * p / 0.22) }
  if (p < 0.72) { const q = Math.sin(Math.PI * (p - 0.22) / 0.5); return { h: q, sq: -0.35 * q } }
  return { h: 0, sq: 0.8 * Math.sin(Math.PI * (p - 0.72) / 0.28) }
}
// everyone hops on the beat; you're half a beat late. Stops after `until`.
function beatHop(t, from, until, late) {
  const u = t - from - (late ? BEAT / 2 : 0), n = Math.floor(u / BEAT)
  if (u < 0 || from + (n + 1) * BEAT > until + 0.01) return { h: 0, sq: 0 }
  return hop((u - n * BEAT) / (BEAT * 0.92))
}

// how far each wall, or dot, is through the change (0 office … 1 maze)
const changed = (t, delay) => seg(t, B.swing[0] + delay * 1.1, B.swing[0] + delay * 1.1 + 1.1)

function drawWalls(ctx, t, X, Y, S) {
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5 * Math.pow(S / WIDE, 0.5); ctx.lineCap = 'square'
  ctx.beginPath()
  const line = (x0, y0, x1, y1) => { ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x1), Y(y1)) }
  for (const w of grid().walls) {
    const k = changed(t, w.delay), { a, b } = w
    const reach = w.side ? lerp(DESK, 1, io(seg(k, 0, 0.25))) : 1
    const tip = [lerp(a[0], b[0], reach), lerp(a[1], b[1], reach)]
    if (w.kind === 'stay') line(...a, ...tip)
    else if (w.kind === 'fold') {                       // slides back into its corner
      const f = io(seg(k, 0.15, 0.8)), l = (w.side ? DESK : 1) * (1 - f)
      if (l > 0.01) line(...a, lerp(a[0], b[0], l), lerp(a[1], b[1], l))
    } else if (w.kind === 'draw') {
      const l = io(seg(k, 0.3, 1))
      if (l > 0.01) line(...a, lerp(a[0], b[0], l), lerp(a[1], b[1], l))
    } else if (k < 0.25) line(...a, ...tip)
    else {                                              // a quarter turn, locking with a tiny overshoot
      const ang = w.a0 + w.turn * lerp(io(seg(k, 0.25, 0.9)), outBack(seg(k, 0.25, 0.95)), 0.3)
      line(...w.hinge, w.hinge[0] + Math.cos(ang), w.hinge[1] + Math.sin(ang))
    }
  }
  ctx.stroke()
}

function along(path, k) {
  k = clamp(k, 0, path.length - 1)
  const i = Math.min(Math.floor(k), path.length - 2), f = k - i
  return [lerp(path[i][0], path[i + 1][0], f), lerp(path[i][1], path[i + 1][1], f)]
}

// The office, and the maze it turns into (3–17 s): one unbroken shot
function shotOffice(ctx, t) {
  let S = lerp(330, WIDE, io(seg(t, ...B.widen)))
  S = lerp(S, 172, io(seg(t, ...B.lean)))
  S = lerp(S, WIDE, io(seg(t, ...B.widen2)))
  const X = (x) => CX + (x - 6.5) * S, Y = (y) => CY + (y - 3.5) * S

  // every cubicle has its light on; the lights go as the walls move
  for (const d of grid().dots) {
    const a = 1 - io(seg(changed(t, d.delay), 0, 0.6))
    if (a <= 0) continue
    ctx.globalAlpha = a; ctx.fillStyle = LIT
    ctx.fillRect(X(d.x - 0.5), Y(d.y - 0.5), S + 0.5, S * DESK)
  }
  ctx.globalAlpha = 1
  drawWalls(ctx, t, X, Y, S)

  const rollK = io(seg(t, ...B.roll))
  for (const d of grid().dots) {
    // hop in time; then startled into one hop as the walls sweep past
    const k = changed(t, d.delay)
    const h = t < B.hopStops + BEAT ? beatHop(t, B.office[0], B.hopStops, d.mine) : hop(seg(k, 0.15, 0.8))
    // edging away from you, in two quick shuffles (back to the middle as the walls move)
    const step = (io(seg(t, B.shuffle1[0] + d.luck * 0.15, B.shuffle1[1] + d.luck * 0.15)) +
                  io(seg(t, B.shuffle2[0] + d.luck * 0.15, B.shuffle2[1] + d.luck * 0.15))) / 2
    const shove = d.mine ? 0 : 0.25 * step * Math.max(0.35, 1 - d.far / 9) * (1 - io(seg(k, 0.15, 0.8)))
    let x = d.x + d.away[0] * shove, y = d.y + d.away[1] * shove
    if (d.path) [x, y] = along(d.path, rollK * (d.path.length - 1))
    const [va, vb] = d.path ? B.vanishLast : B.vanish
    const start = lerp(va, vb - 0.4, d.luck)
    const alpha = d.mine ? 1 : 1 - io(seg(t, start, start + 0.4))
    const blink = d.mine ? 0.85 * (hump(t, 10, 10.2) + hump(t, 16.65, 16.85)) : 0
    dot(ctx, X(x), Y(y), DOT * S, 1 + 0.2 * h.sq, (1 - 0.2 * h.sq) * (1 - blink), alpha, h.h * 0.24 * S, d.mine)
  }
}

// The office without you (17–20.4 s). Nobody reacts.
function shotEmpty(ctx, t) {
  const S = lerp(176, 188, seg(t, ...B.threat))
  const X = (x) => CX + (x - 6.5) * S, Y = (y) => CY + (y - 3.5) * S
  for (const d of grid().dots) {
    ctx.fillStyle = d.mine && t >= B.lightOff ? UNLIT : LIT
    ctx.fillRect(X(d.x - 0.5), Y(d.y - 0.5), S + 0.5, S * DESK)
  }
  drawWalls(ctx, 0, X, Y, S)
  const h = beatHop(t, B.threat[0], 99, false)
  for (const d of grid().dots) if (!d.mine) dot(ctx, X(d.x), Y(d.y), DOT * S, 1 + 0.2 * h.sq, 1 - 0.2 * h.sq, 1, h.h * 0.24 * S, false)
}

function centred(ctx, text, y, font, alpha, colour = INK) {
  if (alpha <= 0) return
  ctx.globalAlpha = alpha; ctx.fillStyle = colour; ctx.textAlign = 'center'; ctx.font = font
  ctx.fillText(text, 960, y)
  ctx.globalAlpha = 1
}

function shotCard(ctx, t) {
  const a = io(seg(t, B.card[0], B.card[0] + 0.6))
  ctx.globalAlpha = a; ctx.strokeStyle = INK; ctx.lineWidth = 2
  ctx.strokeRect(120, 90, 1680, 900); ctx.strokeRect(134, 104, 1652, 872)
  centred(ctx, WORDS.title, 565, '128px Georgia, serif', a)
  centred(ctx, WORDS.internal, 920, 'italic 34px Georgia, serif', io(seg(t, 0.9, 1.5)), '#555')
}

function shotEnd(ctx, t) {
  const out = 1 - io(seg(t, ...B.fadeOut))
  const k = seg(t, ...B.title), pop = 0.85 + 0.15 * outBack(k)
  ctx.save()
  ctx.translate(960, 500); ctx.scale(pop, pop)
  ctx.globalAlpha = io(k) * out; ctx.fillStyle = INK; ctx.textAlign = 'center'
  ctx.font = '170px Georgia, serif'
  const w = ctx.measureText(WORDS.product).width
  ctx.fillText(WORDS.product, 0, 0)
  ctx.font = '60px Georgia, serif'; ctx.textAlign = 'left'
  ctx.fillText(WORDS.mark, w / 2 + 6, -80)
  ctx.restore()
  centred(ctx, WORDS.tagline, 645, 'italic 60px Georgia, serif', io(seg(t, ...B.tagline)) * out)
  centred(ctx, WORDS.fine, 990, '30px Georgia, serif', io(seg(t, ...B.fine)) * out, '#6b655c')
}

const CAPTIONS = [['hello', 'capHello'], ['review', 'capReview'], ['enrolled', 'capEnrolled'], ['task', 'capTask'], ['threat', 'capThreat']]
function captions(ctx, t) {
  for (const [w, k] of CAPTIONS) {
    const [a, b] = B[k], alpha = Math.min(io(seg(t, a, a + 0.5)), 1 - io(seg(t, b - 0.4, b)))
    if (alpha <= 0) continue
    ctx.font = '60px Georgia, serif'
    const width = ctx.measureText(WORDS[w]).width
    ctx.globalAlpha = alpha; ctx.fillStyle = PAPER
    ctx.fillRect(960 - width / 2 - 44, 885, width + 88, 106)
    centred(ctx, WORDS[w], 958, '60px Georgia, serif', alpha)
  }
}

// The film at time t (seconds)
export function drawFilm(ctx, t) {
  clear(ctx)
  if (t < B.office[0]) shotCard(ctx, t)
  else if (t < B.threat[0]) shotOffice(ctx, t)
  else if (t < B.threat[1]) shotEmpty(ctx, t)
  else shotEnd(ctx, t)
  captions(ctx, t)
  ctx.globalAlpha = 1
}
