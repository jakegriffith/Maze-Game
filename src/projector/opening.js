// The opening film on the projector (index.html), drawn on a 1920×1080 stage.
//
// Title card: a maze drifting slowly, dots rolling through it (Begin is a
// button over it, in index.html). Then the film:
//   0–10 s   darkness, a heartbeat of light, the light floods the screen
//   8–21 s   a dot is born, breathes, blinks, stretches, looks around
//   21–33 s  "Hey. Right now, you're just this little dot." / "…put you in this big maze."
//   29–43 s  picked up, put down in a maze; the camera pulls back to the whole maze
//   44–66 s  the others appear and vanish; "Just roll around and see if you can find a friend."
//   66–80 s  "Let's find a friend." — it rolls along, gathering three friends
//   81–96 s  the maze fades; the four roll in a circle:
//            "The best way out is always with a friend." / "But often the challenge can be to find them."
// After FILM_END the QR screen takes over (lobby.js).

import { clamp, seg, io, inC, outBack, hump } from './util.js'

export const FILM_END = 96.3

const CAPTIONS = [
  ['Hey. Right now, you’re just this little dot.', 21.5, 27],
  ['We’re about to pick you up and put you in this big maze.', 27.3, 33.6],
  ['There are other people in the maze, so you don’t need to be afraid.', 44, 51],
  ['But you won’t be able to see them for a little bit.', 51.5, 57.4],
  ['Just roll around and see if you can find a friend.', 57.8, 66.4],
]
const LETS_GO = ['Let’s find a friend.', 66.8, 73]
const EPILOGUE = [
  ['The best way out is always with a friend.', 83.5, 96],
  ['But often the challenge can be to find them.', 87, 96],
]

const N = 21
const AX = 960, AY = 470
const S0 = 200, S1 = 820 / N, TS = 96
const win = (t, a, b) => Math.min(io(seg(t, a, a + 1.2)), 1 - io(seg(t, b - 1, b)))
const at = (p, k) => {
  k = clamp(k, 0, p.length - 1)
  const i0 = Math.floor(k), i1 = Math.min(i0 + 1, p.length - 1), f = k - i0
  return [p[i0][0] + (p[i1][0] - p[i0][0]) * f, p[i0][1] + (p[i1][1] - p[i0][1]) * f]
}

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
  const route = (from, want) => {
    const prev = new Array(N * N).fill(-1), dist = new Array(N * N).fill(-1)
    const q = [from]; dist[from] = 0
    while (q.length) { const u = q.shift(); for (const v of adj[u]) if (dist[v] < 0) { dist[v] = dist[u] + 1; prev[v] = u; q.push(v) } }
    let goal = from
    for (let i = 0; i < N * N; i++) {
      if (want < 0 ? dist[i] > dist[goal] : Math.abs(dist[i] - want) < Math.abs(dist[goal] - want)) goal = i
    }
    const path = []
    for (let v = goal; v >= 0; v = prev[v]) path.unshift([(v % N) + 0.5, ((v / N) | 0) + 0.5])
    return { path, goal }
  }
  const first = route(start, 13)
  const together = route(first.goal, 26).path
  const others = []
  while (others.length < 11) {
    const c = Math.floor(rnd() * N), r = Math.floor(rnd() * N)
    if (Math.abs(c - 10) + Math.abs(r - 10) < 5) continue
    if (others.some((o) => o[0] === c + 0.5 && o[1] === r + 0.5)) continue
    others.push([c + 0.5, r + 0.5, rnd() * 6.28])
  }
  const rollers = []
  for (let i = 0; i < 9; i++) rollers.push({ path: route(Math.floor(rnd() * N * N), -1).path, phase: rnd() * 40, speed: 0.9 + rnd() * 0.5 })
  return { walls, path: first.path, together, others, rollers }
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

// The film at time t (seconds); tt = page clock
export function drawFilm(ctx, t) {
  const m = maze()
  ctx.fillStyle = '#f5f0e8'
  ctx.fillRect(-2000, -2000, 6000, 6000)

  // camera: dot alone, then pull back to the whole maze
  const z = io(seg(t, 33, 43))
  const S = Math.exp(Math.log(S0) + (Math.log(S1) - Math.log(S0)) * z)
  const toX = (wx) => AX + (wx - 10.5) * S, toY = (wy) => AY + (wy - 10.5) * S

  // dot position: rolls a corridor, then gathers friends along another
  const tog = m.together, F = [4, 9, 14], gap = 0.68
  const lead = io(seg(t, 68, 80)) * (tog.length - 1 - gap * 3)
  let [wx, wy] = t < 68 ? at(m.path, io(seg(t, 58.5, 66)) * (m.path.length - 1)) : at(tog, lead)

  // waking up: born, breathing, blinking, stretching, looking around
  let sx = 1, sy = 1
  const born = t < 8.2 ? 0 : outBack(seg(t, 8.2, 9.8))
  if (t > 9.8 && t < 16) { const b = 1 + 0.05 * Math.sin(2 * Math.PI * (t - 9.8) / 3.2); sx *= b; sy *= b }
  sy *= 1 - 0.85 * (hump(t, 16.3, 16.58) + hump(t, 16.85, 17.13))
  const st = hump(t, 17.6, 18.5); sx *= 1 + 0.16 * st; sy *= 1 - 0.12 * st
  wx += -0.16 * hump(t, 18.9, 19.9) + 0.16 * hump(t, 20, 21)
  // picked up and put down in the maze
  const up = io(seg(t, 29.5, 30.6)) - inC(seg(t, 30.9, 31.4))
  wy -= 0.45 * up; sx *= 1 + 0.12 * up; sy *= 1 + 0.12 * up
  const land = hump(t, 31.4, 31.85); sx *= 1 + 0.2 * land; sy *= 1 - 0.2 * land
  sx *= born; sy *= born
  const gone = io(seg(t, 81, 83))
  // after the maze fades, the four friends glide into a circle and roll around it
  const circ = io(seg(t, 81, 84)), endFade = 1 - io(seg(t, 95, 96.2))
  const place = (cx, cy, dd, j) => {
    const a = t * 0.9 - j * Math.PI / 2
    return {
      x: cx + (960 + 170 * Math.cos(a) - cx) * circ,
      y: cy + (690 + 170 * Math.sin(a) - cy) * circ,
      d: dd + (44 - dd) * circ,
    }
  }

  // maze walls
  const mazeOp = t < 31.3 ? 0 : io(seg(t, 31.3, 33.2)) * (1 - gone)
  walls(ctx, toX, toY, mazeOp)

  // the others: briefly seen, then hidden; later, friends waiting to be found
  const od = 0.6 * S1
  if (t > 43.5 && t < 57) m.others.forEach((o, i) => {
    const op = Math.min(io(seg(t, 44 + i * 0.25, 45.2 + i * 0.25)), 1 - io(seg(t, 52.5 + i * 0.27, 53.4 + i * 0.27)))
    const ox = o[0] + 0.1 * Math.sin(t * 0.8 + o[2]), oy = o[1] + 0.1 * Math.cos(t * 0.6 + o[2])
    disc(ctx, toX(ox), toY(oy), od / 2, '#111', op)
  })
  if (t > 66 && t < 96.3) F.forEach((p, j) => {
    const k = Math.max(p, lead + gap * (j + 1))
    const joined = k > p + 0.01
    const [fx, fy] = at(tog, k)
    const s = joined ? 1 : 1 + 0.07 * Math.sin(t * 3 + j * 2)
    const pl = place(toX(fx), toY(fy), od, j + 1)
    disc(ctx, pl.x, pl.y, (pl.d / 2) * s, '#111', io(seg(t, 66.5 + j * 0.4, 67.5 + j * 0.4)) * endFade)
  })

  // darkness, then the light opening up
  if (t < 10.4) {
    ctx.fillStyle = '#000'
    ctx.fillRect(-2000, -2000, 6000, 6000)
    const beat = [4.6, 5.1, 6.0, 6.5].reduce((a, c) => a + Math.max(0, 1 - Math.abs(t - c) / 0.22), 0)
    const ld = t < 7 ? 6 + 9 * beat : 6 + 2594 * inC(seg(t, 7, 10))
    disc(ctx, AX, AY, ld / 2, '#f5f0e8', io(seg(t, 3, 4.3)))
  }

  // the dot (squashed from its bottom, as if resting on the floor)
  const dp = place(toX(wx), toY(wy), 0.6 * S, 0)
  if (born > 0 && endFade > 0) {
    ctx.save()
    ctx.globalAlpha = endFade
    ctx.translate(dp.x, dp.y + dp.d / 2)
    ctx.scale(sx, sy)
    ctx.beginPath(); ctx.arc(0, -dp.d / 2, dp.d / 2, 0, Math.PI * 2); ctx.fillStyle = '#111'; ctx.fill()
    ctx.restore()
  }

  // captions
  for (const [text, a, b] of CAPTIONS) caption(ctx, text, 950, 46, win(t, a, b))
  caption(ctx, LETS_GO[0], 950, 64, win(t, LETS_GO[1], LETS_GO[2]))
  ctx.textAlign = 'center'
  const e1 = win(t, EPILOGUE[0][1], EPILOGUE[0][2]), e2 = win(t, EPILOGUE[1][1], EPILOGUE[1][2])
  if (e1 > 0) { ctx.globalAlpha = e1; ctx.fillStyle = '#111'; ctx.font = '72px Georgia, serif'; ctx.fillText(EPILOGUE[0][0], 960, 210) }
  if (e2 > 0) { ctx.globalAlpha = e2; ctx.fillStyle = '#444'; ctx.font = '46px Georgia, serif'; ctx.fillText(EPILOGUE[1][0], 960, 300) }
  ctx.globalAlpha = 1

  // letterbox bars at the start, opening out as the maze appears
  const bar = 96 * (1 - io(seg(t, 33, 40)))
  if (bar > 0.5) {
    ctx.fillStyle = '#000'
    ctx.fillRect(-2000, -2000, 6000, 2000 + bar)
    ctx.fillRect(-2000, 1080 - bar, 6000, 2000 + bar)
  }
}
