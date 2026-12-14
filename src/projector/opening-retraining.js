// The opening film (Dec 13 2026: it replaced the first one, which is kept in
// opening.js along with the title card). Watch both in demo/opening.html.
//
// The audience works for the company, and The Maze™ is their mandatory
// Belonging Improvement Plan (you begin by not quite belonging). Drawn on a 1920×1080 stage, 29 seconds. The shots marked * are
// taken from the original film:
//   0–3 s      * darkness, two heartbeats of light, the light floods in
//   3–6.5 s    * a dot is born, blinks, hops; is picked up…
//   6.5–11 s   * …and dropped into a chair. The black bars open, the camera
//                pulls back, and a whole office pops up around it
//   11–14 s      the office goes still; the neighbours roll their chairs away
//   14–18 s      the office becomes the maze: the camera rises to look
//                straight down while partitions and desks swing into place
//   17–21 s      everyone rolls around the maze, looking. The threat comes up
//                at 18 s; nothing reacts to it, and the music plays on
//   21–24.5 s  * three of them turn out to be your friends; the
//                four of you roll off, and circle
//   24.5–29 s  * the circle shrinks into the logo; the end card
//
// The office and the maze are one scene, seen through one camera (see cam):
// tilted like a doll's house at first, straight down at the end.
// Same exports as opening.js (drawFilm, FILM_END, musicLevel), so either can play.

import { clamp, seg, io, inC, outBack, hump } from './util.js'

// ── Words ─────────────────────────────────────────────────────────────

const WORDS = {
  hello: 'Hello, valued employee!',
  welcome: 'Welcome to The Maze™, your mandatory Belonging Improvement Plan.',
  review: 'Our records show that you don’t quite belong here yet.',
  task: 'Find your friends to complete your training.',
  threat: 'Otherwise, we’ll have to let you go.',
  product: 'The Maze',
  mark: '™',
  tagline: 'Participation is mandatory.',
  poster: 'SMILE',
  exit: 'EXIT',
}

// ── Beats (film seconds: [start, end]) ────────────────────────────────

const B = {
  glow:       [0.2, 0.7],     // a pinpoint of light in the dark
  beats:      [0.8, 1.4],     // two quick heartbeats (each a lub-dub)
  flood:      [1.8, 2.8],     // the light floods the screen
  born:       [3.0, 3.8],
  capHello:   [3.4, 6.5],
  blink:      [4.2, 4.4],
  hop1:       [4.6, 5.3],     // eager little hops
  hop2:       [5.35, 5.8],
  lift:       [5.9, 6.6],     // picked up…
  drop:       [6.65, 7.0],    // …and dropped into a chair
  bounce1:    [7.0, 7.5],
  bounce2:    [7.5, 7.85],
  popUp:      [6.55, 9.2],    // the office pops up, rippling out from you
  pullBack:   [7.1, 10.2],    // the camera pulls back
  letterbox:  [7.1, 8.7],     // the black bars open out
  capWelcome: [8, 11.1],
  still:      11,             // everyone stops
  capReview:  [11.2, 14.1],
  lean:       [11, 13],       // the camera moves in on you
  shuffle1:   [11.9, 12.35],  // the neighbours roll their chairs away…
  shuffle2:   [12.9, 13.35],  // …and a little more
  rise:       [14, 16.7],     // the camera rises to look straight down
  swing:      [14, 17],       // the office becomes the maze
  capTask:    [14.9, 18],
  search:     17,             // everyone starts rolling through the corridors
  threat:     [18, 21],       // the camera holds on the whole maze
  capThreat:  [18.2, 21],
  roll:       [21.5, 24.1],   // you roll off with three friends
  mazeOut:    [23.5, 24.6],
  toCircle:   [23.5, 25],     // the four circle each other
  toLogo:     [25.2, 26.4],   // the circle shrinks into the logo
  title:      [26, 26.7],
  tagline:    [26.7, 27.3],
  fadeOut:    [28.3, 29],
}
export const FILM_END = 29

// The music plays straight through at one level. (audio/opening.mp3 was made for
// the 36 s film, so it fades out with the picture at the end.)
export const musicLevel = (t) => 1 - seg(t, ...B.fadeOut)

// ── Camera ────────────────────────────────────────────────────────────
// World units are maze cells: x to the right, y towards us, z up.

const W = 15, D = 8                        // the floor, and the maze, in cells
const TILT = 46 * Math.PI / 180, TURN = 11 * Math.PI / 180
const AX = 960
const cam = { S: 100, x: 0, y: 0, ay: 470, sp: 1, cp: 0, s: 0, c: 1 }
function aim(S, x, y, ay, k) {             // k: 0 = doll's house … 1 = straight down
  const p = lerp(TILT, Math.PI / 2, k), q = TURN * (1 - k)
  Object.assign(cam, { S, x, y, ay, sp: Math.sin(p), cp: Math.cos(p), s: Math.sin(q), c: Math.cos(q) })
}
const lerp = (a, b, k) => a + (b - a) * k
const near = (x, y) => x * cam.s + y * cam.c            // bigger = closer to us
function at3(x, y, z = 0) {
  const dx = x - cam.x, dy = y - cam.y
  return [AX + (dx * cam.c - dy * cam.s) * cam.S, cam.ay + ((dx * cam.s + dy * cam.c) * cam.sp - z * cam.cp) * cam.S]
}
const sg = (t, k) => seg(t, B[k][0], B[k][1])

// ── Colours ───────────────────────────────────────────────────────────

const INK = [17, 17, 17], PAPER = [245, 240, 232]
const FLOOR = [232, 225, 212], PANEL = [250, 246, 238], WOOD = [240, 231, 214], WHITE = [255, 253, 248]
const STEEL = [219, 213, 203], DARK = [52, 49, 45], SEAT = [176, 169, 157], WALL = [251, 248, 241], LEAF = [96, 98, 88]
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
const dim = (c, f) => [c[0] * f, c[1] * f, c[2] * f]

// ── Solid shapes ──────────────────────────────────────────────────────

let ctx = null, Z = 1, LW = 1.7            // Z squashes heights (things popping up, sinking)

function poly(pts, fill, line = null, lw = LW) {
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
  ctx.closePath()
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke() }
}
const rect = (x, y, w, d, ang = 0) => {    // corners of a w × d footprint centred on (x, y)
  const c = Math.cos(ang), s = Math.sin(ang)
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c])
}
// An upright block on that footprint, from z0 to z1. Only the sides facing us are drawn.
function block(foot, z0, z1, colour, { a = 1, line = INK, lw = LW } = {}) {
  z0 *= Z; z1 *= Z
  const mx = foot.reduce((n, p) => n + p[0], 0) / foot.length, my = foot.reduce((n, p) => n + p[1], 0) / foot.length
  foot.forEach((p, i) => {
    const q = foot[(i + 1) % foot.length]
    let nx = q[1] - p[1], ny = p[0] - q[0]
    const l = Math.hypot(nx, ny) || 1
    nx /= l; ny /= l
    if (nx * ((p[0] + q[0]) / 2 - mx) + ny * ((p[1] + q[1]) / 2 - my) < 0) { nx = -nx; ny = -ny }
    if (nx * cam.s + ny * cam.c <= 0.02 || z1 - z0 < 0.004) return
    poly([at3(...p, z0), at3(...q, z0), at3(...q, z1), at3(...p, z1)], css(dim(colour, 0.84 + 0.09 * Math.abs(ny)), a), css(line, a), lw)
  })
  poly(foot.map(p => at3(...p, z1)), css(colour, a), css(line, a), lw)
}
// A flat patch standing on a wall or screen: along the x axis (at y) or the y axis (at x)
const flatX = (x0, x1, z0, z1, y, fill, line, lw) => poly([at3(x0, y, z0 * Z), at3(x1, y, z0 * Z), at3(x1, y, z1 * Z), at3(x0, y, z1 * Z)], fill, line, lw)
const flatY = (y0, y1, z0, z1, x, fill, line, lw) => poly([at3(x, y0, z0 * Z), at3(x, y1, z0 * Z), at3(x, y1, z1 * Z), at3(x, y0, z1 * Z)], fill, line, lw)
function tube(x, y, r, z0, z1, colour, { a = 1, line = INK, top = colour, r1 = r } = {}) {
  const [cx, b] = at3(x, y, z0 * Z), [, h] = at3(x, y, z1 * Z), S = cam.S
  ctx.beginPath()
  ctx.ellipse(cx, b, r * S, r * S * cam.sp, 0, 0, Math.PI)
  ctx.ellipse(cx, h, r1 * S, r1 * S * cam.sp, 0, Math.PI, 0)
  ctx.closePath()
  ctx.fillStyle = css(dim(colour, 0.92), a); ctx.fill()
  ctx.strokeStyle = css(line, a); ctx.lineWidth = LW; ctx.stroke()
  ctx.beginPath(); ctx.ellipse(cx, h, r1 * S, r1 * S * cam.sp, 0, 0, Math.PI * 2)
  ctx.fillStyle = css(top, a); ctx.fill(); ctx.stroke()
}
function shadow(foot, a = 0.1, dx = 0.12, dy = 0.1) {
  poly(foot.map(([x, y]) => at3(x + dx * Z, y + dy * Z)), css(INK, a * clamp(Z, 0, 1)))
}
// Words lying on a wall that runs along x
function wallText(text, x, z, y, size, colour = INK) {
  const [px, py] = at3(x, y, z * Z), u = cam.S / 100
  ctx.save()
  ctx.transform(cam.c * u, cam.s * cam.sp * u, 0, cam.cp * u * Z, px, py)
  ctx.fillStyle = css(colour); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = `${size * 100}px Georgia, serif`
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

// ── The office ────────────────────────────────────────────────────────

const PH = 0.6                             // how tall the partitions are
const office = { panels: [], things: [], people: [] }

// partitions, in pieces about one cell long (each piece becomes a maze wall)
function partition(x0, y0, x1, y1, glass = false) {
  const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l))
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n
    office.panels.push({
      x: lerp(x0, x1, (a + b) / 2), y: lerp(y0, y1, (a + b) / 2), w: l / n, d: glass ? 0.04 : 0.07,
      h: glass ? 1.0 : PH, ang: x0 === x1 ? Math.PI / 2 : 0, glass, colour: glass ? WHITE : PANEL,
    })
  }
}
const thing = (x, y, draw) => office.things.push({ x, y, draw })
const person = (x, y, o = {}) => { const p = { x, y, z: 0, ...o }; office.people.push(p); return p }

const up = (z) => z + 0.32                 // on top of a desk
// A desk against a wall. face: which side you sit on ('s', 'n', 'e'). Its top
// and body are one block that later turns into a maze wall; its clutter sinks.
function desk(x, y, w, face, seed) {
  const side = face === 'e', d = 0.52
  const toward = { s: [0, 1], n: [0, -1], e: [1, 0] }[face]
  office.panels.push({ x, y, w, d, h: 0.32, ang: side ? Math.PI / 2 : 0, colour: WOOD, desk: face })
  const r = (k) => { const v = Math.sin(seed * 91.7 + k * 37.3) * 4375.5; return v - Math.floor(v) }
  // u: along the desk, v: towards you
  const on = (u, v) => (side ? [x + toward[0] * v, y + u] : [x + u, y + toward[1] * v])
  const foot = (u, v, a, b, turn = 0) => rect(...on(u, v), side ? b : a, side ? a : b, turn)
  thing(x + toward[0] * 0.02, y + toward[1] * 0.02, () => {
    const scr = (r(1) - 0.5) * 0.3
    const parts = [
      [-0.12, () => {                                          // the computer
        block(foot(scr, -0.12, 0.2, 0.14), up(0), up(0.03), STEEL)
        block(foot(scr, -0.13, 0.05, 0.04), up(0.03), up(0.12), STEEL)
        block(foot(scr, -0.13, 0.5, 0.05), up(0.1), up(0.44), DARK)
        const [cx, cy] = on(scr, -0.1)
        if (face === 's') {
          flatX(cx - 0.215, cx + 0.215, up(0.14), up(0.41), cy, css(WHITE), null)
          for (let i = 0; i < 3; i++) flatX(cx - 0.17, cx - 0.17 + 0.16 + 0.16 * r(i + 5), up(0.34 - i * 0.07), up(0.355 - i * 0.07), cy, css(STEEL), null)
        }
        if (face === 'e') flatY(cy - 0.215, cy + 0.215, up(0.14), up(0.41), cx, css(WHITE), null)
      }],
      [0.1, () => {
        block(foot(scr, 0.12, 0.36, 0.12), up(0), up(0.02), WHITE)                // keyboard
        block(foot(scr + 0.26, 0.12, 0.06, 0.09), up(0), up(0.025), WHITE)        // mouse
      }],
      [0, () => {                                              // paper, a mug
        const px = scr > 0 ? -w * 0.34 : w * 0.34
        for (let i = 0; i < 1 + Math.floor(r(2) * 4); i++) block(foot(px, 0.02, 0.24, 0.3, (r(i + 9) - 0.5) * 0.5), up(i * 0.02), up(i * 0.02 + 0.02), WHITE, { lw: 1.1 })
        if (r(3) > 0.35) { const [mx, my] = on(px > 0 ? -w * 0.4 : w * 0.4, 0.1); tube(mx, my, 0.045, up(0), up(0.1), WHITE, { top: DARK }) }
      }],
    ]
    if (face === 'n') parts.reverse()
    for (const [, draw] of parts) draw()
  })
}
function chair(x, y, face, p = null) {     // face: the way you face when sitting in it
  const b = { n: [0, 0.22], s: [0, -0.22], w: [0.22, 0], e: [-0.22, 0] }[face]
  const it = { x, y, p, draw: () => {
    const cx = x + (p?.dx || 0), cy = y + (p?.dy || 0)
    const back = () => block(rect(cx + b[0], cy + b[1], b[0] ? 0.05 : 0.3, b[0] ? 0.3 : 0.05), 0.2, face === 'n' ? 0.34 : 0.44, SEAT)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + 0.4, [ax, ay] = at3(cx, cy, 0.04 * Z), [bx, by] = at3(cx + 0.19 * Math.cos(a), cy + 0.19 * Math.sin(a), 0.02 * Z)
      ctx.strokeStyle = css(INK); ctx.lineWidth = LW * 1.4; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke()
    }
    tube(cx, cy, 0.025, 0.03, 0.16, DARK)
    if (face === 's' || face === 'e') back()
    tube(cx, cy, 0.2, 0.14, 0.19, SEAT)
    if (p) drawPerson(p)
    if (face === 'n' || face === 'w') back()
  } }
  office.things.push(it)
  if (p) { p.z = 0.19; p.seated = true }
  return it
}
// A cubicle: partitions on three sides, a desk at the back, someone at work.
// open: the side you walk in by ('s', 'n' or 'e')
let seeds = 1
function cubicle(x0, y0, x1, y1, open, o = {}) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, w = x1 - x0, seed = seeds++
  if (open === 's') desk(mx, y0 + 0.33, w - 0.16, 's', seed)
  if (open === 'n') desk(mx, y1 - 0.33, w - 0.16, 'n', seed)
  if (open === 'e') desk(x0 + 0.33, my, y1 - y0 - 0.16, 'e', seed)
  if (o.empty) return null
  const [cx, cy, face] = open === 's' ? [mx, y0 + 0.98, 'n'] : open === 'n' ? [mx, y1 - 0.98, 's'] : [x0 + 0.98, my, 'w']
  const p = person(cx, cy, { act: 'type', ...o })
  chair(cx, cy, face, p)
  return p
}

function plant(x, y, big = 1, dead = false) {
  thing(x, y, () => {
    const c = dead ? [150, 140, 118] : LEAF
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = (0.14 + 0.07 * (i % 3)) * big, h = (dead ? 0.36 : 0.62 - 0.1 * (i % 3)) * big
      const [x0, y0] = at3(x, y, 0.22 * big * Z), [x1, y1] = at3(x + r * Math.cos(a), y + r * Math.sin(a), h * Z), [x2, y2] = at3(x + 1.5 * r * Math.cos(a), y + 1.5 * r * Math.sin(a), (dead ? 0.1 : h * 0.86) * Z)
      const nx = -(y2 - y0), ny = x2 - x0, l = Math.hypot(nx, ny) || 1, t = 0.055 * big * cam.S
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1 + nx / l * t, y1 + ny / l * t, x2, y2); ctx.quadraticCurveTo(x1 - nx / l * t, y1 - ny / l * t, x0, y0)
      ctx.fillStyle = css(dim(c, 0.9 + 0.12 * (i % 3))); ctx.fill(); ctx.strokeStyle = css(INK); ctx.lineWidth = 1; ctx.stroke()
    }
    tube(x, y, 0.11 * big, 0, 0.24 * big, WHITE, { r1: 0.15 * big, top: DARK })
  })
}
function cabinet(x, y) {                   // a filing cabinet against the back wall
  office.panels.push({ x, y, w: 0.5, d: 0.44, h: 0.82, ang: 0, colour: STEEL, drawers: true })
}

let ME = null
function furnish() {
  // meeting room, behind glass
  partition(0, 2.9, 2.9, 2.9, true); partition(4, 0, 4, 2.9, true)
  office.panels.push({ x: 1.95, y: 1.55, w: 2.1, d: 0.8, h: 0.34, ang: 0, colour: WOOD, table: true })
  thing(1.95, 1.56, () => {
    block(rect(1.5, 1.5, 0.22, 0.28, 0.2), 0.34, 0.36, WHITE, { lw: 1.1 }); block(rect(2.5, 1.65, 0.22, 0.28, -0.3), 0.34, 0.36, WHITE, { lw: 1.1 })
    tube(2.0, 1.5, 0.05, 0.34, 0.44, WHITE, { top: DARK })
  })
  chair(1.3, 0.85, 's', person(1.3, 0.85, { act: 'meet', wear: 'tie' }))
  chair(2.6, 0.85, 's', person(2.6, 0.85, { act: 'meet' }))
  chair(0.55, 1.55, 'e', person(0.55, 1.55, { act: 'meet', wear: 'shades' }))
  chair(1.6, 2.3, 'n'); chair(2.4, 2.3, 'n', person(2.4, 2.3, { act: 'meet' }))

  // the cubicles in the middle: yours is the near left one
  partition(5, 2.1, 5, 5.5); partition(7, 2.1, 7, 5.5); partition(9, 2.1, 9, 5.5); partition(5, 3.8, 9, 3.8)
  cubicle(5, 2.1, 7, 3.8, 'n', { wear: 'tie' }); cubicle(7, 2.1, 9, 3.8, 'n')
  ME = cubicle(5, 3.8, 7, 5.5, 's', { mine: true, wear: 'badge' }); cubicle(7, 3.8, 9, 5.5, 's', { wear: 'tie' })

  // four more on the right
  partition(10.5, 1.2, 10.5, 4.6); partition(12.5, 1.2, 12.5, 4.6); partition(14.5, 1.2, 14.5, 4.6); partition(10.5, 2.9, 14.5, 2.9)
  cubicle(10.5, 1.2, 12.5, 2.9, 'n'); cubicle(12.5, 1.2, 14.5, 2.9, 'n', { wear: 'shades' })
  cubicle(10.5, 2.9, 12.5, 4.6, 's', { wear: 'tie' }); cubicle(12.5, 2.9, 14.5, 4.6, 's')

  // a row along the front, and two turned sideways on the left
  partition(9.8, 5.8, 14.6, 5.8); for (const x of [9.8, 11.4, 13, 14.6]) partition(x, 5.8, x, 7.4)
  cubicle(9.8, 5.8, 11.4, 7.4, 's'); cubicle(11.4, 5.8, 13, 7.4, 's', { wear: 'tie' }); cubicle(13, 5.8, 14.6, 7.4, 's', { empty: true })
  chair(13.9, 6.95, 'n')
  partition(0.35, 4.2, 0.35, 7.4); for (const y of [4.2, 5.8, 7.4]) partition(0.35, y, 2.1, y)
  cubicle(0.35, 4.2, 2.1, 5.8, 'e', { wear: 'shades' }); cubicle(0.35, 5.8, 2.1, 7.4, 'e')

  // along the back wall
  cabinet(8.25, 0.28); cabinet(8.8, 0.28); cabinet(9.35, 0.28)
  thing(8.8, 0.3, () => { plantLeaves(8.3, 0.28, 0.82); block(rect(9.3, 0.28, 0.4, 0.34), 0.82, 1.0, WOOD) })
  thing(6.6, 0.4, () => {                  // the water cooler
    block(rect(6.6, 0.36, 0.34, 0.32), 0, 0.62, WHITE)
    flatX(6.5, 6.7, 0.36, 0.5, 0.52, css(STEEL), css(INK), 1.1)
    tube(6.6, 0.36, 0.09, 0.62, 0.68, [226, 232, 232])
    tube(6.6, 0.36, 0.15, 0.68, 1.02, [226, 232, 232], { top: [240, 244, 243] })
  })
  person(6.0, 0.75, { act: 'chat', wear: 'tie' }); person(7.2, 0.8, { act: 'chat', phase: 0.6 })

  // the copier, and someone waiting for it
  office.panels.push({ x: 4.0, y: 7.1, w: 0.8, d: 0.6, h: 0.5, ang: 0, colour: WHITE, copier: true })
  thing(4.0, 7.12, () => {
    block(rect(3.95, 7.05, 0.62, 0.46), 0.5, 0.6, STEEL); block(rect(4.5, 7.1, 0.24, 0.36), 0.3, 0.33, WHITE, { lw: 1.1 })
  })
  person(5.0, 7.25, { act: 'wait' })
  // and someone crossing the floor with an armful of paper
  person(0, 0, { act: 'walk', wear: 'papers' })

  plant(14.55, 0.5, 1.15); plant(4.45, 0.45, 1); plant(8.8, 7.4, 1.1, true); plant(0.4, 3.35, 0.9)
}
function plantLeaves(x, y, z) {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, [x0, y0] = at3(x, y, (z + 0.08) * Z), [x1, y1] = at3(x + 0.2 * Math.cos(a), y + 0.1 * Math.sin(a), (z + 0.26 - 0.05 * (i % 2)) * Z)
    ctx.strokeStyle = css(LEAF); ctx.lineWidth = cam.S * 0.035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
  }
  tube(x, y, 0.07, z, z + 0.12, WHITE)
}

// ── Dots ──────────────────────────────────────────────────────────────

const DOT = 0.42                           // dot size, in cells
// A dot standing at (x, y, z), squashed from its bottom
function ball(x, y, z, { sx = 1, sy = 1, lift = 0, alpha = 1, wear = null, wearA = 1 } = {}) {
  if (alpha <= 0 || sx <= 0) return
  const d = DOT * cam.S, [gx, gy] = at3(x, y, z), [, cy] = at3(x, y, z + DOT / 2)
  ctx.save()
  ctx.globalAlpha = alpha * 0.16
  ctx.fillStyle = css(INK)
  ctx.beginPath(); ctx.ellipse(gx + 0.05 * cam.S, gy + 0.02 * cam.S, d * 0.5 * sx, d * 0.5 * cam.sp * 0.8, 0, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = alpha
  face(gx, cy + d / 2 - lift, d, sx, sy, wear, wearA)
  ctx.restore()
}
function face(x, bottom, d, sx, sy, wear, wearA = 1) {
  ctx.save()
  ctx.translate(x, bottom); ctx.scale(sx, sy); ctx.translate(0, -d / 2)
  ctx.beginPath(); ctx.arc(0, 0, d / 2, 0, Math.PI * 2); ctx.fillStyle = css(INK); ctx.fill()
  if (wear) {
    ctx.globalAlpha *= wearA
    ctx.fillStyle = ctx.strokeStyle = css(PAPER); ctx.lineWidth = d * 0.035; ctx.lineJoin = 'round'
    if (wear === 'tie') {
      ctx.beginPath(); ctx.moveTo(-d * 0.07, d * 0.02); ctx.lineTo(d * 0.07, d * 0.02); ctx.lineTo(d * 0.035, d * 0.11); ctx.lineTo(d * 0.095, d * 0.34); ctx.lineTo(0, d * 0.43); ctx.lineTo(-d * 0.095, d * 0.34); ctx.lineTo(-d * 0.035, d * 0.11); ctx.closePath(); ctx.fill()
    } else if (wear === 'shades') {
      ctx.beginPath(); ctx.rect(-d * 0.34, -d * 0.12, d * 0.28, d * 0.18); ctx.rect(d * 0.06, -d * 0.12, d * 0.28, d * 0.18); ctx.moveTo(-d * 0.06, -d * 0.07); ctx.lineTo(d * 0.06, -d * 0.07); ctx.stroke()
    } else if (wear === 'badge') {           // you: a name badge
      ctx.save(); ctx.translate(d * 0.13, d * 0.15); ctx.rotate(-0.09)
      ctx.fillRect(-d * 0.17, -d * 0.11, d * 0.34, d * 0.22)
      ctx.fillStyle = css(INK); ctx.fillRect(-d * 0.17, -d * 0.11, d * 0.34, d * 0.07)
      ctx.fillStyle = css(PAPER); ctx.fillRect(-d * 0.1, -d * 0.085, d * 0.2, d * 0.02)
      ctx.lineWidth = d * 0.018; ctx.strokeRect(-d * 0.17, -d * 0.11, d * 0.34, d * 0.22)
      ctx.fillStyle = css(INK); ctx.fillRect(-d * 0.11, d * 0.015, d * 0.22, d * 0.028)
      ctx.restore()
    } else if (wear === 'papers') {
      ctx.save(); ctx.translate(0, d * 0.2)
      for (let i = 0; i < 3; i++) { ctx.fillRect(-d * 0.3, -d * 0.07 * i - d * 0.02, d * 0.6, d * 0.06); ctx.lineWidth = d * 0.02; ctx.strokeStyle = css(INK); ctx.strokeRect(-d * 0.3, -d * 0.07 * i - d * 0.02, d * 0.6, d * 0.06) }
      ctx.restore()
    }
  }
  ctx.restore()
}
function drawPerson(p) { ball(p.x + (p.dx || 0), p.y + (p.dy || 0), p.z * Z, p.look || {}) }

// ── The room itself ───────────────────────────────────────────────────

const HIGH = 1.55
function room(a, wallH) {                  // a: how solid the office is (1) or how much just a maze (0)
  const floor = [[0, 0], [W, 0], [W, D], [0, D]]
  ctx.globalAlpha = 1
  if (cam.cp > 0.01) block(floor, -0.16, 0, FLOOR, { a })
  poly(floor.map(p => at3(...p)), css(FLOOR, a))
  // carpet seams
  ctx.strokeStyle = css(INK, 0.055 * a); ctx.lineWidth = 1.2; ctx.beginPath()
  for (let x = 1; x < W; x++) { ctx.moveTo(...at3(x, 0)); ctx.lineTo(...at3(x, D)) }
  for (let y = 1; y < D; y++) { ctx.moveTo(...at3(0, y)); ctx.lineTo(...at3(W, y)) }
  ctx.stroke()
  // daylight from the windows
  for (const x of [10.2, 11.75, 13.3]) poly([at3(x, 0), at3(x + 1.3, 0), at3(x + 0.5, 2.9), at3(x - 0.8, 2.9)], css([255, 252, 240], 0.55 * a))
  if (wallH <= 0.01) return
  const keep = Z
  Z = wallH
  // the two far walls, and what's on them
  poly([at3(0, 0), at3(W, 0), at3(W, 0, HIGH * Z), at3(0, 0, HIGH * Z)], css(WALL), css(INK))
  poly([at3(0, 0), at3(0, D), at3(0, D, HIGH * Z), at3(0, 0, HIGH * Z)], css(dim(WALL, 0.93)), css(INK))
  poly([at3(0, 0, HIGH * Z), at3(W, 0, HIGH * Z), at3(W, -0.1, HIGH * Z), at3(-0.1, -0.1, HIGH * Z), at3(-0.1, D, HIGH * Z), at3(0, D, HIGH * Z)], css(WHITE), css(INK))
  flatX(0, W, 0, 0.07, 0, css(STEEL), css(INK), 1); flatY(0, D, 0, 0.07, 0, css(dim(STEEL, 0.95)), css(INK), 1)
  for (const x of [10.2, 11.75, 13.3]) {   // windows, blinds half down
    flatX(x, x + 1.3, 0.5, 1.38, 0, css([255, 254, 250]), css(INK), 2)
    for (let i = 0; i < 6; i++) flatX(x + 0.03, x + 1.27, 1.31 - i * 0.065, 1.35 - i * 0.065, 0, css(STEEL), css(INK, 0.5), 0.7)
    flatX(x + 0.63, x + 0.67, 0.5, 0.96, 0, css(WHITE), css(INK), 1)
    flatX(x - 0.06, x + 1.36, 0.45, 0.5, 0, css(WHITE), css(INK), 1.2)
  }
  flatX(5.0, 5.75, 0, 1.15, 0, css(WOOD), css(INK), 2)                 // the door
  flatX(5.1, 5.65, 0.62, 1.05, 0, css([240, 243, 240]), css(INK), 1.2)
  { const [x, y] = at3(5.65, 0, 0.5 * Z); ctx.beginPath(); ctx.arc(x, y, 0.035 * cam.S, 0, 7); ctx.fillStyle = css(INK); ctx.fill() }
  flatX(5.12, 5.63, 1.22, 1.42, 0, css(DARK), css(INK), 1); wallText(WORDS.exit, 5.375, 1.315, 0, 0.15, WHITE)
  { // the clock
    const [x, y] = at3(7.55, 0, 1.2 * Z), r = 0.19 * cam.S
    ctx.save(); ctx.translate(x, y); ctx.scale(1, Math.max(0.05, cam.cp * 1.3 * Z)); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = css(WHITE); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = css(INK); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, 0); ctx.lineTo(-r * 0.5, 0); ctx.stroke(); ctx.restore()
  }
  flatX(8.5, 9.6, 1.12, 1.44, 0, css(WHITE), css(INK), 1.8); wallText(WORDS.poster, 9.05, 1.275, 0, 0.22)
  flatX(1.0, 3.0, 0.62, 1.4, 0, css(WHITE), css(INK), 2)               // the meeting room's screen: a falling chart
  { ctx.strokeStyle = css(INK); ctx.lineWidth = 3; ctx.beginPath(); [[1.2, 1.2], [1.55, 1.24], [1.9, 1.05], [2.25, 1.08], [2.75, 0.75]].forEach(([x, z], i) => (i ? ctx.lineTo(...at3(x, 0, z * Z)) : ctx.moveTo(...at3(x, 0, z * Z)))); ctx.stroke() }
  flatY(4.6, 5.6, 0.75, 1.3, 0, css(dim(WOOD, 0.95)), css(INK), 1.6)   // a noticeboard
  for (const [y, z, s] of [[4.7, 1.0, 0.2], [5.0, 0.85, 0.16], [5.05, 1.08, 0.16], [5.32, 0.9, 0.22]]) flatY(y, y + s, z, z + 0.17, 0, css(WHITE), css(INK), 0.8)
  Z = keep
}

function drawPanel(p, q = p, ink = 0, detail = 1) {    // q: where it is now; ink: 0 furniture … 1 a line of the maze
  const foot = rect(q.x, q.y, q.w, q.d, q.ang)
  const c = mix(p.colour, INK, ink), a = p.glass ? lerp(0.28, 1, ink) : 1
  block(foot, 0, q.h, c, { a, line: INK, lw: lerp(p.glass ? 1.4 : LW, 0.6, ink) })
  if (detail <= 0 || Z < 0.5) return
  ctx.globalAlpha *= detail
  if (p.desk === 's') { flatX(q.x - q.w * 0.2, q.x + q.w * 0.26, 0.02, 0.27, q.y + q.d / 2, css(dim(WOOD, 0.62)), css(INK), 1.1); for (const z of [0.1, 0.19]) flatX(q.x + q.w * 0.29, q.x + q.w * 0.46, z, z + 0.004, q.y + q.d / 2, null, css(INK), 1) }
  if (p.desk === 'e') flatY(q.y - q.w * 0.22, q.y + q.w * 0.22, 0.02, 0.27, q.x + q.d / 2, css(dim(WOOD, 0.58)), css(INK), 1.1)
  if (p.drawers) for (const z of [0.06, 0.31, 0.56]) { flatX(q.x - 0.2, q.x + 0.2, z, z + 0.2, q.y + q.d / 2, null, css(INK), 1.1); flatX(q.x - 0.06, q.x + 0.06, z + 0.12, z + 0.15, q.y + q.d / 2, css(DARK), null) }
  if (p.copier) { flatX(q.x - 0.3, q.x + 0.3, 0.06, 0.2, q.y + q.d / 2, null, css(INK), 1.1); flatX(q.x - 0.3, q.x + 0.3, 0.24, 0.38, q.y + q.d / 2, null, css(INK), 1.1) }
  if (p.glass) { ctx.strokeStyle = css(WHITE, 0.9); ctx.lineWidth = 2; const [a0, b0] = [at3(...foot[3], q.h * 0.3), at3(...foot[2], q.h * 0.75)]; ctx.beginPath(); ctx.moveTo(lerp(a0[0], b0[0], 0.3), lerp(a0[1], b0[1], 0.3)); ctx.lineTo(lerp(a0[0], b0[0], 0.6), lerp(a0[1], b0[1], 0.6)); ctx.stroke() }
}

furnish()

// ── The maze, and what turns into what ────────────────────────────────

const LINE = 0.024                         // how thick the maze's lines are, in cells
const GAP = 0.8                            // spacing in the line of friends
const FRIENDS_AT = [4, 6, 8]               // where the friends wait along your route
const STEP = 0.5, MEET = 9, STEPS = 16     // seconds per cell; friends in place after 9 steps (21.5 s)
const maze = (() => {
  let s = 20261214
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const id = (c, r) => r * W + c, n = W * D, centre = (v) => [(v % W) + 0.5, ((v / W) | 0) + 0.5]
  const me = id(Math.floor(ME.x), Math.floor(ME.y))
  const adj = Array.from({ length: n }, () => []), seen = new Set([me]), stack = [me]
  while (stack.length) {
    const cur = stack[stack.length - 1], c = cur % W, r = (cur / W) | 0
    const opts = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < W && y < D && !seen.has(id(x, y)))
    if (!opts.length) { stack.pop(); continue }
    const v = id(...opts[Math.floor(rnd() * opts.length)])
    adj[cur].push(v); adj[v].push(cur); seen.add(v); stack.push(v)
  }
  const walls = []                         // each one cell long: centre and angle
  for (let x = 0; x < W; x++) for (let y = 0; y <= D; y++)
    if (y === 0 || y === D || !adj[id(x, y)].includes(id(x, y - 1))) walls.push({ x: x + 0.5, y, ang: 0 })
  for (let x = 0; x <= W; x++) for (let y = 0; y < D; y++)
    if (x === 0 || x === W || !adj[id(x, y)].includes(id(x - 1, y))) walls.push({ x, y: y + 0.5, ang: Math.PI / 2 })

  // every partition, desk and cabinet takes the nearest free maze wall
  const pairs = []
  office.panels.forEach((p, i) => walls.forEach((w, j) => pairs.push([Math.hypot(p.x - w.x, p.y - w.y), i, j])))
  pairs.sort((a, b) => a[0] - b[0])
  const used = new Set()
  for (const [, i, j] of pairs) if (!office.panels[i].to && !used.has(j)) { office.panels[i].to = walls[j]; used.add(j) }
  const rising = walls.filter((w, j) => !used.has(j))     // the rest rise out of the floor

  // everyone steps into the nearest free cell
  const cells = new Set([me])
  ME.cell = centre(me)
  for (const p of office.people) {
    if (p === ME) continue
    const [x, y] = p.act === 'walk' ? walkAt(99) : [p.x, p.y]
    let best = null
    for (let v = 0; v < n; v++) if (!cells.has(v)) { const [a, b] = centre(v), l = Math.hypot(a - x, b - y); if (!best || l < best[0]) best = [l, v] }
    cells.add(best[1]); p.cell = centre(best[1]); p.v = best[1]
  }

  // Who rolls where (17 s on), one cell per STEP. Nobody goes through a wall or
  // into anyone else. Three of them end up waiting along your route by the
  // time you set off; everyone else keeps off it from then on.
  const from = (a) => {
    const prev = Array(n).fill(-1), dist = Array(n).fill(-1), q = [a]
    dist[a] = 0
    while (q.length) { const u = q.shift(); for (const v of adj[u]) if (dist[v] < 0) { dist[v] = dist[u] + 1; prev[v] = u; q.push(v) } }
    return { prev, dist }
  }
  const shuffled = (a) => a.map((v) => [rnd(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1])
  const { prev, dist } = from(me), others = office.people.filter((p) => p !== ME)
  const goals = [...Array(n).keys()].filter((v) => dist[v] >= 9 && dist[v] <= 12)
  for (let tries = 0; tries < 3000; tries++) {
    const ids = []
    for (let v = goals[tries % goals.length]; v >= 0; v = prev[v]) ids.unshift(v)
    const route = new Set(ids), at = Array.from({ length: STEPS + 1 }, () => new Map([[me, ME]])), plans = new Map()
    const plan = (p, target) => {
      const away = target === null ? null : from(target).dist, dead = new Set(), path = [p.v]
      const go = (k) => {
        if (k === STEPS) return true
        const v = path[k], last = path[k - 1]
        // carry on forwards if possible; now and then stop and think; turn back last
        const on = shuffled(adj[v].filter((u) => u !== last)), back = last !== undefined && last !== v ? [last] : []
        for (const u of rnd() < 0.15 ? [v, ...on, ...back] : [...on, ...(rnd() < 0.5 ? [v, ...back] : [...back, v])]) {
          const key = (k + 1) * n + u
          if (dead.has(key) || at[k + 1].has(u) || (at[k].has(u) && at[k].get(u) === at[k + 1].get(v) && at[k].get(u))) continue
          if (target !== null ? away[u] > Math.max(0, MEET - k - 1) : k + 1 >= MEET - 1 && route.has(u)) continue
          path.push(u)
          if (go(k + 1)) return true
          path.pop(); dead.add(key)
        }
        return false
      }
      if (!go(0)) return false
      path.forEach((v, k) => at[k].set(v, p))
      plans.set(p, path)
      return true
    }
    const friends = [], free = new Set(others)
    const ok = shuffled([0, 1, 2]).every((j) => {
      const k = FRIENDS_AT[j]
      const d = from(ids[k]).dist
      const p = [...free].filter((q) => d[q.v] >= 1 && d[q.v] <= MEET).sort((a, b) => d[a.v] - d[b.v])[Math.floor(rnd() * 4)]
      if (!p || !plan(p, ids[k])) return false
      free.delete(p); friends[j] = p
      return true
    }) && [...free].sort((a, b) => route.has(b.v) - route.has(a.v)).every((p) => plan(p, null))
    if (!ok) continue
    for (const [p, path] of plans) p.plan = path.map(centre)
    return { rising, path: ids.map(centre), friends }
  }
  throw new Error('no way through the maze')
})()

// ── Movement ──────────────────────────────────────────────────────────

function along(p, k) {
  k = clamp(k, 0, p.length - 1)
  const i = Math.floor(k), j = Math.min(i + 1, p.length - 1), f = k - i
  return [lerp(p[i][0], p[j][0], f), lerp(p[i][1], p[j][1], f)]
}
const logLerp = (a, b, k) => Math.exp(lerp(Math.log(a), Math.log(b), k))
// One hop: crouch, up, land. h = height 0–1, sq = squash (+) / stretch (−)
function hop(t, a, b) {
  const p = (t - a) / (b - a)
  if (p <= 0 || p >= 1) return { h: 0, sq: 0 }
  if (p < 0.22) return { h: 0, sq: Math.sin(Math.PI * p / 0.22) }
  if (p < 0.72) { const q = Math.sin(Math.PI * (p - 0.22) / 0.5); return { h: q, sq: -0.35 * q } }
  return { h: 0, sq: 0.8 * Math.sin(Math.PI * (p - 0.72) / 0.28) }
}
// hops every `period`, but only ones that end before everyone goes still
function hopEvery(t, period, dur, phase, until = Infinity) {
  const n = Math.floor((t - phase) / period), a = phase + n * period
  return a + dur > until ? { h: 0, sq: 0 } : hop(t, a, a + dur)
}

const far = (x, y) => Math.hypot(x - ME.x, y - ME.y)
// 0 = not there yet … 1 = standing (with a little overshoot)
const popped = (t, x, y) => { const a = B.popUp[0] + far(x, y) * 0.22; return outBack(seg(t, a, a + 0.55)) }
// 0 = office … 1 = maze, sweeping out from you
const changed = (t, x, y) => { const a = B.swing[0] + far(x, y) * 0.14; return seg(t, a, a + 1.6) }

function walkAt(t) {
  const path = [[9.75, 1.1], [9.75, 2.6], [9.75, 4.1], [9.65, 5.3], [9.0, 6.3], [7.9, 6.5]]
  return along(path, 5 * seg(t, B.popUp[1] - 1.8, B.still))
}

// where everyone is, and how they're holding themselves, at time t
function pose(p, t) {
  if (p.act === 'walk') [p.x, p.y] = walkAt(t)
  const i = office.people.indexOf(p), r = (i * 0.37) % 1
  let h = { h: 0, sq: 0 }, hgt = 0.1
  if (p.act === 'type') h = hopEvery(t, 0.42 + 0.1 * r, 0.3, r, B.still)
  if (p.act === 'walk') { h = hopEvery(t, 0.4, 0.38, 0.1, B.still); hgt = 0.14 }
  if (p.act === 'chat') { h = hopEvery(t, 1.2, 0.5, p.phase || 0, B.still); hgt = 0.2 }
  if (p.act === 'meet') { h = hopEvery(t, 1.9, 0.5, r * 1.9, B.still); hgt = 0.16 }
  if (p.act === 'wait') h = hopEvery(t, 0.8, 0.36, 0, B.still)
  // edging away from you
  const d = far(p.x, p.y) || 1, late = r * 0.16
  const step = (io(seg(t, B.shuffle1[0] + late, B.shuffle1[1] + late)) + io(seg(t, B.shuffle2[0] + late, B.shuffle2[1] + late))) / 2
  const shove = 0.5 * step * clamp(1.5 - d / 5, 0, 1)
  const k = changed(t, p.x, p.y), go = io(seg(k, 0.1, 0.75))
  p.dx = lerp((p.x - ME.x) / d * shove, p.cell[0] - p.x, go)
  p.dy = lerp((p.y - ME.y) / d * shove, p.cell[1] - p.y, go)
  p.gone = k
  if (t > B.search - 0.2) {                // off through the corridors (averaged a little, so corners are round)
    let x = 0, y = 0
    for (let i = -2; i <= 2; i++) { const [a, b] = along(p.plan, (t + i * 0.07 - B.search) / STEP); x += a / 5; y += b / 5 }
    p.dx = x - p.x; p.dy = y - p.y
  }
  const start = hop(k, 0.1, 0.6)           // a startled jump as the walls sweep past
  const sq = h.sq * (k > 0 ? 0 : 1) + start.sq
  p.look = { sx: 1 + 0.16 * sq, sy: 1 - 0.16 * sq, lift: (k > 0 ? start.h * 0.2 : h.h * hgt) * cam.S,
    alpha: 1 - io(sg(t, 'mazeOut')), wear: p.wear }
}

// ── The film ──────────────────────────────────────────────────────────

// where your line of friends has got to, and where the camera looks
const leadAt = (t) => io(sg(t, 'roll')) * (maze.path.length - 1 - GAP * 3)
function followPoint(t) {
  let x = 0, y = 0, n = 0
  for (let d = -0.6; d <= 0.61; d += 0.2) { const [a, b] = along(maze.path, leadAt(t + d) + GAP * 1.5); x += a; y += b; n++ }
  return [x / n, y / n]
}
// the circle's angle: quick and smooth, then settling as it becomes the logo
function circleAngle(t) {
  const w = 2.6, a = B.toLogo[0], tau = 0.7
  if (t < a) return w * t
  return w * a + 0.8 * (t - a) + (w - 0.8) * tau * (1 - Math.exp(-(t - a) / tau))
}

function camera(t) {
  const back = io(sg(t, 'pullBack')), rise = io(sg(t, 'rise'))
  const z = ME.z + DOT / 2, S0 = 290
  // close on you → the whole office → a little closer → the whole maze, from above
  let S = logLerp(S0, 100, back), x = lerp(ME.x, W / 2, back), y = lerp(ME.y, D / 2, back)
  let ay = lerp(470 + z * Math.cos(TILT) * S0, 520, back)
  const lean = io(sg(t, 'lean')) * (1 - rise)
  S = lerp(S, 205, lean); x = lerp(x, ME.x + 0.15, lean); y = lerp(y, ME.y - 0.35, lean); ay = lerp(ay, 480, lean)
  S = lerp(S, 108, rise); ay = lerp(ay, 466, rise)
  // then in on you, following you and your friends
  const push = io(seg(t, B.threat[1], B.threat[1] + 1.6)), [tx, ty] = followPoint(t)
  aim(lerp(S, 128, push), lerp(x, tx, push), lerp(y, ty, push), ay, rise)
}

function drawScene(t) {
  const solid = io(seg(t, B.popUp[0] + 0.1, B.popUp[0] + 1.3)) * (1 - io(seg(t, B.rise[0] + 0.5, B.rise[1])))
  const wallH = outBack(seg(t, 7.7, 8.5)) * (1 - io(seg(t, B.rise[0] + 0.2, B.rise[1] - 0.7)))
  const gone = io(sg(t, 'mazeOut'))
  ctx.globalAlpha = 1 - gone
  Z = 1
  room(solid, wallH)
  ctx.globalAlpha = 1 - gone
  const list = []
  const locked = []                        // finished maze walls: one clean drawing, no joins
  const flat = cam.cp < 0.004
  for (const p of office.panels) {
    const up = popped(t, p.x, p.y)
    if (up <= 0) continue
    const k = changed(t, p.x, p.y)
    if (k <= 0) {
      Z = up; shadow(rect(p.x, p.y, p.w, p.d, p.ang), 0.09 * solid)
      list.push([near(p.x, p.y), up, clamp(up * 2.5, 0, 1), () => drawPanel(p)])
      continue
    }
    if (k >= 1 && flat) { locked.push(p.to); continue }
    // swing and slide into place, locking with a tiny overshoot
    const m = lerp(io(seg(k, 0.12, 0.8)), outBack(seg(k, 0.12, 0.85)), 0.25), thin = io(seg(k, 0.3, 0.95))
    const q = { x: lerp(p.x, p.to.x, m), y: lerp(p.y, p.to.y, m), ang: lerp(p.ang, p.to.ang, m),
      w: lerp(p.w, 1 + LINE, io(seg(k, 0.12, 0.8))), d: lerp(p.d, LINE, thin), h: lerp(p.h, 0.45, io(k)) }
    list.push([near(q.x, q.y), 1, 1, () => drawPanel(p, q, io(seg(k, 0.5, 1)), 1 - seg(k, 0, 0.12))])
  }
  for (const w of maze.rising) {
    const k = changed(t, w.x, w.y), h = io(seg(k, 0.3, 0.9))
    if (k >= 1 && flat) locked.push(w)
    else if (h > 0) list.push([near(w.x, w.y), h, 1, () => block(rect(w.x, w.y, 1 + LINE, lerp(0.07, LINE, h), w.ang), 0, 0.45, mix(PANEL, INK, io(seg(k, 0.5, 1))), { lw: lerp(LW, 0.6, h) })])
  }
  for (const o of office.things) {
    const x = o.x + (o.p?.dx || 0), y = o.y + (o.p?.dy || 0)
    const k = changed(t, o.x, o.y), up = popped(t, o.x, o.y) * (1 - io(seg(k, 0, 0.45)))
    if (up > 0.01) list.push([near(x, y) + (o.p ? 0.01 : 0), up, k > 0 ? 1 - seg(k, 0.2, 0.45) : clamp(up * 2.5, 0, 1), o.draw])
    else if (o.p && k > 0) o.p.loose = true
  }
  for (const p of office.people) {
    const there = p.act === 'walk' ? clamp(popped(t, ...walkAt(0)), 0, 1) : clamp(popped(t, p.x, p.y), 0, 1)
    if (!p.mine && there < 1) { p.look.sx *= there; p.look.sy *= there }
    if (p.seated && !p.loose && !(p.mine && popped(t, p.x, p.y) <= 0.01)) continue
    if (t >= B.roll[0] && (p.mine || maze.friends.includes(p))) continue     // drawFriends has them
    list.push([near(p.x + p.dx, p.y + p.dy), p.mine && !p.loose ? 1 : 0, 1, () => drawPerson(p)])
  }
  list.sort((a, b) => a[0] - b[0])
  ctx.strokeStyle = css(INK); ctx.lineWidth = 0.029 * cam.S; ctx.lineCap = 'square'; ctx.beginPath()
  for (const w of locked) {
    const u = w.ang ? 0 : 0.5, v = w.ang ? 0.5 : 0
    ctx.moveTo(...at3(w.x - u, w.y - v)); ctx.lineTo(...at3(w.x + u, w.y + v))
  }
  ctx.stroke(); ctx.lineCap = 'round'
  for (const [, z, a, draw] of list) { Z = z; ctx.globalAlpha = a * (1 - gone); draw() }
  Z = 1; ctx.globalAlpha = 1
}

// you: born, blinking, hopping, dropped into a chair, and everything after
function poseMe(t) {
  let sx = 1, sy = 1, lift = 0
  if (t > B.born[1] && t < B.lift[0]) { const b = 1 + 0.045 * Math.sin(2 * Math.PI * (t - B.born[1]) / 2.6); sx *= b; sy *= b }
  sy *= 1 - 0.85 * (hump(t, ...B.blink) + hump(t, 13.75, 13.92))
  const busy = t < B.still ? hopEvery(t, 0.46, 0.32, 8, B.still) : { h: 0, sq: 0 }
  const jump = hop(changed(t, ME.x, ME.y), 0.1, 0.6)
  const all = [['hop1', 0.4], ['hop2', 0.22], ['bounce1', 0.24], ['bounce2', 0.09]].map(([k, g]) => [hop(t, ...B[k]), g])
  for (const [h, g] of [...all, [t > 8 ? busy : { h: 0, sq: 0 }, 0.09], [jump, 0.2]]) { sx *= 1 + 0.2 * h.sq; sy *= 1 - 0.22 * h.sq; lift += h.h * g * cam.S }
  const up = io(sg(t, 'lift')) - inC(sg(t, 'drop'))
  lift += 0.5 * up * cam.S; sx *= 1 + 0.12 * up; sy *= 1 + 0.12 * up
  const born = t < B.born[0] ? 0 : outBack(sg(t, 'born'))
  const go = io(seg(changed(t, ME.x, ME.y), 0.1, 0.75))
  ME.dx = (ME.cell[0] - ME.x) * go; ME.dy = (ME.cell[1] - ME.y) * go
  ME.look = { sx: sx * born, sy: sy * born, lift, wear: 'badge', wearA: io(seg(t, B.drop[1], B.drop[1] + 0.5)) }
}

// you and three friends: the line, the circle, the logo
function drawFriends(t) {
  const circ = io(sg(t, 'toCircle')), logo = io(sg(t, 'toLogo')), fade = 1 - io(sg(t, 'fadeOut'))
  const cy = lerp(490, 300, logo), R = lerp(175, 54, logo), cd = lerp(50, 28, logo), d0 = DOT * cam.S, lead = leadAt(t)
  const place = (k, j) => {
    const [x, y] = at3(...along(maze.path, k)), a = circleAngle(t) - j * Math.PI / 2
    return [lerp(x, 960 + R * Math.cos(a), circ), lerp(y, cy + R * Math.sin(a), circ), lerp(d0, cd, circ)]
  }
  const each = (k, j, wear, lift, sx, sy) => {
    const [x, y, d] = place(k, j)
    ctx.globalAlpha = 0.16 * (1 - circ); ctx.fillStyle = css(INK)
    ctx.beginPath(); ctx.ellipse(x + 0.05 * cam.S, y + 0.02 * cam.S, d * 0.5, d * 0.4, 0, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = fade
    face(x, y + d / 2 - lift, d, sx, sy, wear, 1 - circ)
  }
  // the friends hop in step, all the way to the circle
  const on = seg(t, B.roll[0], B.roll[0] + 0.3) * (1 - circ), h = hopEvery(t, 0.62, 0.55, 0.05), q = h.sq * on
  maze.friends.forEach((p, j) => each(Math.max(FRIENDS_AT[j], lead + GAP * (j + 1)), j + 1, p.wear, h.h * 0.2 * cam.S * on, 1 + 0.2 * q, 1 - 0.2 * q))
  each(lead, 0, 'badge', 0, 1, 1)
  ctx.globalAlpha = 1
}

function disc(x, y, r, a) { ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fillStyle = css(PAPER); ctx.fill(); ctx.globalAlpha = 1 }
const cover = (c) => { ctx.fillStyle = css(c); ctx.fillRect(-2000, -2000, 6000, 6000) }

const CAPTIONS = [['hello', 'capHello', 950], ['welcome', 'capWelcome', 1004], ['review', 'capReview', 1004], ['task', 'capTask', 1004], ['threat', 'capThreat', 1004]]
function captions(t) {
  for (const [w, k, y] of CAPTIONS) {
    const [a, b] = B[k], alpha = Math.min(io(seg(t, a, a + 0.6)), 1 - io(seg(t, b - 0.5, b)))
    if (alpha <= 0) continue
    ctx.font = '52px Georgia, serif'; ctx.textAlign = 'center'; ctx.globalAlpha = alpha
    const l = ctx.measureText(WORDS[w]).width
    ctx.fillStyle = css(PAPER); ctx.fillRect(960 - l / 2 - 36, y - 54, l + 72, 80)
    ctx.fillStyle = css(INK)
    ctx.fillText(WORDS[w], 960, y)
  }
  ctx.globalAlpha = 1
}

function card(t) {
  const fade = 1 - io(sg(t, 'fadeOut')), a = io(sg(t, 'title')) * fade
  if (a <= 0) return
  const pop = 0.85 + 0.15 * outBack(sg(t, 'title'))
  ctx.save(); ctx.globalAlpha = a; ctx.translate(960, 540); ctx.scale(pop, pop)
  ctx.fillStyle = css(INK); ctx.textAlign = 'center'; ctx.font = '150px Georgia, serif'
  const w = ctx.measureText(WORDS.product).width
  ctx.fillText(WORDS.product, 0, 0)
  ctx.font = '54px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillText(WORDS.mark, w / 2 + 6, -70)
  ctx.restore()
  ctx.textAlign = 'center'; ctx.fillStyle = css(INK)
  ctx.globalAlpha = io(sg(t, 'tagline')) * fade; ctx.font = 'italic 56px Georgia, serif'; ctx.fillText(WORDS.tagline, 960, 660)
  ctx.globalAlpha = 1
}

// The film at time t (seconds)
export function drawFilm(c, t) {
  ctx = c
  ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textBaseline = 'alphabetic'
  camera(t)
  cover(PAPER)

  if (t < B.flood[1] + 0.2) {              // darkness, then the light opening up
    cover([0, 0, 0])
    const [b1, b2] = B.beats
    const beat = [b1, b1 + 0.32, b2, b2 + 0.32].reduce((a, x) => a + Math.max(0, 1 - Math.abs(t - x) / 0.2), 0)
    disc(AX, 470, (t < B.flood[0] ? 6 + 10 * beat : 6 + 2594 * inC(sg(t, 'flood'))) / 2, io(sg(t, 'glow')))
  }

  for (const p of office.people) { p.loose = false; if (p !== ME) pose(p, t) }
  poseMe(t)
  if (t >= B.born[0] && t < B.mazeOut[1]) drawScene(t)
  if (t >= B.roll[0]) drawFriends(t)
  captions(t)
  card(t)

  const bar = 96 * (1 - io(sg(t, 'letterbox')))      // black bars, opening out
  if (bar > 0.5) { ctx.fillStyle = '#000'; ctx.fillRect(-2000, -2000, 6000, 2000 + bar); ctx.fillRect(-2000, 1080 - bar, 6000, 2000 + bar) }
}

// ── Two corners of the same office, beside the QR code ────────────────
//
// Left: one dot alone in its cubicle. Right: three at the water cooler. Now
// and then the one on its own looks over and hops, hopefully; the others go
// still for a moment, then carry on. Drawn by lobby.js, with the film's own
// furniture. (Built after the film's office, so it changes nothing in it.)

const LOOP = 11                            // seconds
const LOOK = [6, 9.2], HELLO = [6.9, 7.5], HUSH = [7.1, 9.4]

function corner(w, d, build) {
  const keep = { ...office }
  Object.assign(office, { panels: [], things: [], people: [] })
  const extra = build() || {}
  const made = { w, d, ...office, ...extra }
  Object.assign(office, keep)
  return made
}

const ALONE = corner(3.6, 3.1, () => {
  partition(0.8, 0.5, 2.8, 0.5); partition(0.8, 0.5, 0.8, 2.2); partition(2.8, 0.5, 2.8, 2.2)
  const me = cubicle(0.8, 0.5, 2.8, 2.2, 's', { wear: 'badge' })
  plant(0.35, 2.7, 0.9, true)
  return { me }
})
const COOLER = corner(3.6, 3.1, () => {
  thing(1.8, 0.45, () => {
    block(rect(1.8, 0.4, 0.34, 0.32), 0, 0.62, WHITE)
    flatX(1.7, 1.9, 0.36, 0.5, 0.56, css(STEEL), css(INK), 1.1)
    tube(1.8, 0.4, 0.09, 0.62, 0.68, [226, 232, 232])
    tube(1.8, 0.4, 0.15, 0.68, 1.02, [226, 232, 232], { top: [240, 244, 243] })
  })
  person(1.05, 1.15, { wear: 'tie', phase: 0 }); person(2.5, 1.1, { wear: 'shades', phase: 0.6 }); person(1.8, 1.75, { phase: 1.0 })
  plant(3.2, 0.45, 1.05)
  return { poster: true }
})

function drawCorner(o, t, cx, cy) {
  aim(118, o.w / 2, o.d / 2, 0, 0)
  Z = 1
  ctx.save()
  ctx.translate(cx - AX, cy)
  const floor = [[0, 0], [o.w, 0], [o.w, o.d], [0, o.d]], h = 1.35
  block(floor, -0.12, 0, FLOOR)
  ctx.strokeStyle = css(INK, 0.055); ctx.lineWidth = 1.2; ctx.beginPath()
  for (let x = 1; x < o.w; x++) { ctx.moveTo(...at3(x, 0)); ctx.lineTo(...at3(x, o.d)) }
  for (let y = 1; y < o.d; y++) { ctx.moveTo(...at3(0, y)); ctx.lineTo(...at3(o.w, y)) }
  ctx.stroke()
  flatX(0, o.w, 0, h, 0, css(WALL), css(INK))
  flatY(0, o.d, 0, h, 0, css(dim(WALL, 0.93)), css(INK))
  flatX(0, o.w, 0, 0.07, 0, css(STEEL), css(INK), 1)
  flatY(0, o.d, 0, 0.07, 0, css(dim(STEEL, 0.95)), css(INK), 1)
  if (o.poster) { flatX(0.35, 1.45, 0.86, 1.18, 0, css(WHITE), css(INK), 1.8); wallText(WORDS.poster, 0.9, 1.02, 0, 0.22) }

  const s = ((t % LOOP) + LOOP) % LOOP
  o.people.forEach((p, i) => {
    let q = { h: 0, sq: 0 }, g = 0.1, sx = 1, sy = 1
    p.dx = 0
    if (p === o.me) {
      const over = io(seg(s, LOOK[0], LOOK[0] + 0.6)) * (1 - io(seg(s, LOOK[1], LOOK[1] + 0.6)))
      p.dx = 0.2 * over                            // leans out, towards the others
      if (s < LOOK[0] - 0.4 || s > LOOK[1] + 1) q = hopEvery(s, 0.46, 0.32, 0)
      else if (s > HELLO[0] && s < HELLO[1]) { q = hop(s, ...HELLO); g = 0.22 }
      sy *= 1 - 0.85 * hump(s, 8.2, 8.4)           // a blink
    } else {
      const quiet = s > HUSH[0] && s < HUSH[1]
      if (!quiet) { q = hopEvery(s, 1.2, 0.5, p.phase || 0); g = 0.16 }
      sy *= 1 - 0.85 * hump(s, 7.9 + i * 0.25, 8.1 + i * 0.25)
    }
    sx *= 1 + 0.16 * q.sq; sy *= 1 - 0.16 * q.sq
    p.look = { sx, sy, lift: q.h * g * cam.S, wear: p.wear }
  })
  const list = [
    ...o.panels.map((p) => { shadow(rect(p.x, p.y, p.w, p.d, p.ang), 0.09); return [near(p.x, p.y), () => drawPanel(p)] }),
    ...o.things.map((q) => [near(q.x, q.y) + (q.p ? 0.01 : 0), q.draw]),
    ...o.people.filter((p) => !p.seated).map((p) => [near(p.x, p.y), () => drawPerson(p)]),
  ].sort((a, b) => a[0] - b[0])
  for (const [, draw] of list) draw()
  ctx.restore()
}

export function drawOfficeCorners(c, t, alpha = 1) {
  ctx = c
  ctx.save()
  try {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textBaseline = 'alphabetic'
    drawCorner(ALONE, t, 330, 560)
    drawCorner(COOLER, t, 1590, 560)
    if (alpha < 1) { ctx.globalAlpha = 1 - alpha; ctx.fillStyle = css(PAPER); ctx.fillRect(0, 0, 655, 900); ctx.fillRect(1265, 0, 655, 900) }
  } finally { ctx.restore(); Z = 1 }
}
