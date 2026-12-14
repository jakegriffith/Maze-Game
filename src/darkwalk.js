// The first-person walk into a dark maze, used by the ending (src/ending.js)
// and its demos (demo/endings.html). Taken from demo/reenter.html.
//
// Outside: thin black lines on paper, one dark doorway. Inside: pale lines on
// black, lit only by what you carry. The maze and the route are always the
// same, so every phone and the projector show the same walk.
//
// This file only draws. Whoever uses it decides, frame by frame, how far
// along the route you are and how much light is left:
//   const walk = createWalk()
//   walk.draw(ctx, W, H, { s, reach, lamp, turn, door, step })
//     s      distance walked, in blocks (0 = standing outside; walk.doorAt = in the doorway)
//     reach  how far your light falls, in blocks (about 5.5 is bright, 1 is very little)
//     lamp   1 = your light is on … 0 = out
//     turn   0 = looking ahead … 1 = turned right round, looking back
//     door   0 = the doorway is open … 1 = its two doors have slid shut
//     step   px per slice (2 on a phone, 4 on a big screen)

const SEED = 'back-in-34'        // picked for a good first stretch: a few turns, close together
const N = 13                     // cells across
const START_OUT = 2.6            // how far in front of the doorway you stand (blocks)

const PAPER = [245, 240, 232], INK = [17, 17, 17], NIGHT = [6, 6, 8], PALE = [226, 220, 208]
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

// ── The maze (recursive backtracker, like the game's) ─────────────────

function makeRng(seed) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = Math.imul(31, h) + seed.charCodeAt(i) | 0
  let s = h >>> 0
  return () => {
    s += 0x6d2b79f5
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1], OPP = [2, 3, 0, 1]
const EC = (N - 1) >> 1          // the entrance is in the middle of the front wall
const M = 2 * N + 1              // the maze as blocks: (2N+1) × (2N+1)
const OUT = 7                    // rows of open ground in front of it
const MAP_H = M + OUT
const DOOR_X = 2 * EC + 1.5      // middle of the doorway
const MAXD = 40

export function createWalk(seed = SEED) {
  const rng = makeRng(seed)
  const g = []
  for (let r = 0; r < N; r++) { g[r] = []; for (let c = 0; c < N; c++) g[r][c] = { v: false, w: [true, true, true, true] } }
  const stack = [[N - 1, EC]]
  g[N - 1][EC].v = true
  while (stack.length) {
    const [r, c] = stack[stack.length - 1]
    const dirs = [0, 1, 2, 3].filter(d => { const nr = r + DR[d], nc = c + DC[d]; return nr >= 0 && nr < N && nc >= 0 && nc < N && !g[nr][nc].v })
    if (!dirs.length) { stack.pop(); continue }
    const d = dirs[Math.floor(rng() * dirs.length)]
    const nr = r + DR[d], nc = c + DC[d]
    g[r][c].w[d] = false; g[nr][nc].w[OPP[d]] = false; g[nr][nc].v = true
    stack.push([nr, nc])
  }

  const map = []
  for (let y = 0; y < MAP_H; y++) map[y] = new Array(M).fill(y < M ? 1 : 0)
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    map[2 * r + 1][2 * c + 1] = 0
    if (!g[r][c].w[1] && c < N - 1) map[2 * r + 1][2 * c + 2] = 0
    if (!g[r][c].w[2] && r < N - 1) map[2 * r + 2][2 * c + 1] = 0
  }
  map[M - 1][2 * EC + 1] = 0                     // the doorway

  // The route: from the entrance to the cell furthest from it
  const start = [N - 1, EC]
  const prev = {}, dist = { [start]: 0 }
  const q = [start]
  let far = start
  while (q.length) {
    const [r, c] = q.shift()
    if (dist[[r, c]] > dist[far]) far = [r, c]
    for (let d = 0; d < 4; d++) {
      if (g[r][c].w[d]) continue
      const n = [r + DR[d], c + DC[d]]
      if (n in dist) continue
      dist[n] = dist[[r, c]] + 1; prev[n] = [r, c]; q.push(n)
    }
  }
  const cells = []
  for (let p = far; p; p = prev[p]) cells.unshift(p)
  const route = [[DOOR_X, M + START_OUT], [DOOR_X, M - 0.5]]
  for (const [r, c] of cells) route.push([2 * c + 1.5, 2 * r + 1.5])
  const L = [0]
  for (let i = 1; i < route.length; i++) L[i] = L[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1])
  const total = L[L.length - 1]

  function along(s) {
    s = clamp(s, 0, total)
    let i = 1
    while (i < L.length - 1 && L[i] < s) i++
    const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1)
    return [route[i - 1][0] + (route[i][0] - route[i - 1][0]) * k, route[i - 1][1] + (route[i][1] - route[i - 1][1]) * k]
  }
  // corners rounded off, by averaging a little stretch of the route
  function smooth(s, half = 0.55) {
    let x = 0, y = 0, n = 0
    for (let d = -half; d <= half + 1e-6; d += half / 4) { const [px, py] = along(s + d); x += px; y += py; n++ }
    return [x / n, y / n]
  }

  const inside = (y) => y < M - 0.0001           // under the maze's roof

  // One ray: distance to the wall, which face, where it passed under the
  // roof (enter), and where it left again through the doorway (exit)
  function cast(px, py, ang) {
    const dx = Math.cos(ang), dy = Math.sin(ang)
    let mx = Math.floor(px), my = Math.floor(py)
    const ddx = Math.abs(1 / dx), ddy = Math.abs(1 / dy)
    const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1
    let tx = (dx < 0 ? px - mx : mx + 1 - px) * ddx
    let ty = (dy < 0 ? py - my : my + 1 - py) * ddy
    const from = inside(py)
    let side = 0, d = 0, enter = from ? 0 : Infinity, exit = Infinity, exitX = 0
    while (d < MAXD) {
      if (tx < ty) { d = tx; tx += ddx; mx += sx; side = 0 } else { d = ty; ty += ddy; my += sy; side = 1 }
      if (enter === Infinity && my < M && my >= 0) enter = d
      if (from && exit === Infinity && my >= M) { exit = d; exitX = px + dx * d }
      if (my < 0 || mx < 0 || mx >= M || my >= MAP_H) return { d: MAXD, hit: false, enter, exit, exitX }
      if (map[my][mx]) {
        const plane = side === 0 ? 'x' + (mx + (sx < 0 ? 1 : 0)) : 'y' + (my + (sy < 0 ? 1 : 0))
        const fromY = side === 1 ? my - sy : my
        return { d, hit: true, plane, lit: fromY < M, enter, exit, exitX }
      }
    }
    return { d: MAXD, hit: false, enter, exit, exitX }
  }

  // What you see from s, in px: where the eye level is, how big things are, and
  // one ray per slice
  function look(W, H, { s, turn = 0, step = 2, bob = true }) {
    const [px, py] = smooth(s)
    const [ax, ay] = smooth(s + 0.9)
    const ang = Math.atan2(ay - py, ax - px) + Math.PI * turn
    const unit = H / 812
    const hz = H * 0.5 + (bob && turn < 0.01 ? Math.sin(s * 2 * Math.PI / 0.85) * 2.2 * unit * clamp(s * 2, 0, 1) : 0)

    // Tall looming walls on a tall phone; on a wide screen, lower ones seen
    // through a wider (but not fish-eyed) view
    const wide = clamp((W / H - 0.6) / 0.9, 0, 1)
    const proj = H * (0.85 + 0.2 * wide)
    const f = proj / (2.3 - 1.1 * wide)          // px from the eye to the picture
    const cols = Math.ceil(W / step)
    const hits = new Array(cols)
    for (let i = 0; i < cols; i++) {
      const off = Math.atan((i * step + step / 2 - W / 2) / f)
      const r = cast(px, py, ang + off)
      const flat = Math.cos(off)
      r.d *= flat; r.enter *= flat; r.exit *= flat
      r.h = r.hit ? proj / Math.max(0.05, r.d) : 0
      hits[i] = r
    }
    return { py, unit, hz, proj, cols, hits }
  }

  // The lines of a straight corridor seen from s, as [x0, y0, x1, y1] in px:
  // A = the left wall, B = the wall ahead (the furthest), C = the right wall
  function corridor(W, H, { s, step = 2 }) {
    const { hz, hits } = look(W, H, { s, step })
    const runs = []
    hits.forEach((r, i) => {
      const x = i * step + step / 2, last = runs[runs.length - 1]
      if (last && last.plane === r.plane) { last.x1 = x; last.h1 = r.h; last.d = Math.max(last.d, r.d) }
      else runs.push({ plane: r.plane, x0: x, x1: x, h0: r.h, h1: r.h, d: r.d })
    })
    const b = runs.reduce((m, r, i) => (r.d > runs[m].d && i > 0 && i < runs.length - 1 ? i : m), Math.min(1, runs.length - 1))
    const B = runs[b], A = runs[b - 1], C = runs[b + 1]
    if (!A || !C) return {}
    const top = (r) => [r.x0, hz - r.h0 / 2, r.x1, hz - r.h1 / 2]
    const bottom = (r) => [r.x0, hz + r.h0 / 2, r.x1, hz + r.h1 / 2]
    const upright = (x, h) => [x, hz - h / 2, x, hz + h / 2]
    return { Atop: top(A), Abottom: bottom(A), Btop: top(B), Bbottom: bottom(B), Ctop: top(C), Cbottom: bottom(C), AB: upright(B.x0, B.h0), BC: upright(C.x0, C.h0) }
  }

  function draw(ctx, W, H, { s = 0, reach = 5.5, lamp = 1, turn = 0, door = 0, step = 2, bob = true } = {}) {
    s = clamp(s, 0, total - 0.6)
    const { py, unit, hz, proj, cols, hits } = look(W, H, { s, turn, step, bob })

    ctx.fillStyle = rgb(PAPER)
    ctx.fillRect(0, 0, W, H)

    // under the roof everything between floor and ceiling is dark
    ctx.fillStyle = rgb(NIGHT)
    for (let i = 0; i < cols; i++) {
      const r = hits[i]
      if (r.enter === Infinity) continue
      const hr = r.enter <= 0.02 ? H * 2 : proj / r.enter
      ctx.fillRect(i * step, hz - hr / 2, step + 0.5, hr)
    }
    // a faint horizon on the paper outside
    if (!inside(py)) {
      ctx.strokeStyle = rgb(INK, 0.16); ctx.lineWidth = unit
      ctx.beginPath()
      for (let i = 0; i < cols; i++) if (hits[i].enter === Infinity && !hits[i].hit) { ctx.moveTo(i * step, hz); ctx.lineTo((i + 1) * step, hz) }
      ctx.stroke()
    }

    const light = (r) => r.lit ? lamp * clamp(Math.exp(-r.d / reach) * 1.15, 0, 1) : 1
    for (let i = 0; i < cols; i++) {
      const r = hits[i]
      if (!r.hit || r.exit < Infinity) continue
      ctx.fillStyle = r.lit ? rgb(mix(NIGHT, [40, 38, 36], light(r))) : rgb(PAPER)
      ctx.fillRect(i * step, hz - r.h / 2, step + 0.5, r.h)
    }

    // looking back: the bright doorway, its doors sliding shut from both sides
    const gap = 0.5 * (1 - door)
    if (gap > 0.002) {
      ctx.fillStyle = rgb(PAPER)
      for (let i = 0; i < cols; i++) {
        const r = hits[i]
        if (r.exit === Infinity || Math.abs(r.exitX - DOOR_X) > gap) continue
        const he = proj / Math.max(0.05, r.exit)
        ctx.fillRect(i * step, hz - he / 2, step + 0.5, he)
      }
    }

    // the lines: top and bottom of each face, and a vertical at each corner
    ctx.lineWidth = 1.2 * Math.max(1, unit)
    ctx.lineCap = 'round'
    const colour = (r) => r.lit ? rgb(PALE, light(r)) : rgb(INK, 0.9)
    for (let i = 0; i < cols; i++) {
      const r = hits[i], p = hits[i - 1]
      if (!r.hit || r.exit < Infinity) continue
      const x = i * step + step / 2
      ctx.strokeStyle = colour(r)
      if (p && p.hit && p.plane === r.plane && p.exit === Infinity) {
        ctx.beginPath()
        ctx.moveTo(x - step, hz - p.h / 2); ctx.lineTo(x, hz - r.h / 2)
        ctx.moveTo(x - step, hz + p.h / 2); ctx.lineTo(x, hz + r.h / 2)
        ctx.stroke()
      } else {
        const near = p && p.hit && p.exit === Infinity && p.d < r.d ? p : r
        ctx.strokeStyle = colour(near)
        ctx.beginPath()
        ctx.moveTo(x - step / 2, hz - near.h / 2); ctx.lineTo(x - step / 2, hz + near.h / 2)
        ctx.stroke()
      }
    }
  }

  // how far indoors you are, 0 (on the paper outside) … 1 (in the dark):
  // for words drawn on top, which go from black to pale
  const indoors = (s) => { const y = smooth(clamp(s, 0, total - 0.6))[1]; return clamp(1 - (y - M) / 1.2, 0, 1) }

  return { draw, corridor, indoors, total, doorAt: START_OUT, route }
}

// 'rgb(...)' between ink (k = 0) and pale (k = 1)
export const wordColour = (k) => rgb(mix(INK, PALE, k))
