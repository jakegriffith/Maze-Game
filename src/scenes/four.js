// Becoming four (after the colour, before Round 3).
//
// pairWait(): you and your partner, side by side in your colour, waiting for
//   another pair.
// becomeFour(): the other pair rolls in from the edge of the screen (as rings:
//   you haven't met them yet), names under everyone. The four of you huddle,
//   and the maze grows up around you, bigger at every step. Then you're each
//   lifted to a different corner and the others vanish, all except your
//   partner. Then the Round 3 rules and Ready.
//   If no other pair came, the two of you go on alone: just the maze growing.

import { startScene, currentScene, seg, io, outC, lerp, lookDot, nameAt, buzz, joinNames, PAPER, INK } from './kit.js'

const WAITING = 'Waiting for another pair. Someone will want you!'
const KEEP_OPEN = 'Keep this screen open.'
const JOINING = (names) => `Great news! ${joinNames(names)} ${names.length === 1 ? 'has' : 'have'} been chosen for you.`
const LEAVE = 'Leave'
const READY = 'Ready'
const RULES_HEAD = (round) => `Round ${round} · your group:`
const RULES_ALONE = (round) => `Round ${round} · just the two of you:`
const RULES = 'You’ve each been moved to a new maze.\nNew people will only be visible\nonce you’ve bumped into them.\nCalling out is encouraged.\nPlease don’t look at each other’s screens.'

const SIZES = [4, 6, 8, 10, 12, 14, 16]   // the maze grows through these
const R = 22                              // dot radius before the maze appears
const CELL0 = R / 0.31                    // first maze cell: dots keep their size

// ── Mazes, one per size (the centre 2×2 is left open as a little room) ──
function smallMaze(n, seed) {
  let s = seed
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const id = (c, r) => r * n + c
  const right = Array(n * n).fill(true), bottom = Array(n * n).fill(true), seen = Array(n * n).fill(false)
  const stack = [0]; seen[0] = true
  while (stack.length) {
    const cur = stack[stack.length - 1], c = cur % n, r = (cur / n) | 0
    const o = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n && !seen[id(x, y)])
    if (!o.length) { stack.pop(); continue }
    const [x, y] = o[Math.floor(rnd() * o.length)], nx = id(x, y)
    if (x > c) right[cur] = false; else if (x < c) right[nx] = false; else if (y > r) bottom[cur] = false; else bottom[nx] = false
    seen[nx] = true; stack.push(nx)
  }
  const h = n / 2, room = (c, r) => (c === h - 1 || c === h) && (r === h - 1 || r === h)
  const walls = [[0, 0, n, 0], [n, 0, n, n], [n, n, 0, n], [0, n, 0, 0]]
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (right[id(c, r)] && c < n - 1 && !(room(c, r) && room(c + 1, r))) walls.push([c + 1, r, c + 1, r + 1])
    if (bottom[id(c, r)] && r < n - 1 && !(room(c, r) && room(c, r + 1))) walls.push([c, r + 1, c + 1, r + 1])
  }
  return walls.map(w => w.map(v => v - h))       // centred on (0, 0)
}
let MAZES = null

// The pair waiting. Calling it again while it's up only changes onLeave.
export function pairWait({ colour, partner, myName, onLeave }) {
  const cur = currentScene()
  if (cur && cur.kind === 'four' && !cur.data.joined) { cur.data.onLeave = onLeave; return cur }
  return fourScene({ colour, partner, myName, onLeave, waiting: true })
}

// others: [{ name, colour }] (the other pair; empty if no one came)
export function becomeFour({ colour, partner, myName, others, round, onReady }) {
  let s = currentScene()
  if (!s || s.kind !== 'four' || s.data.joined) s = fourScene({ colour, partner, myName, waiting: false })
  s.join(others, round, onReady)
  return s
}

function fourScene({ colour, partner, myName, onLeave = null, waiting }) {
  if (!MAZES) MAZES = SIZES.map((n, i) => smallMaze(n, 7000 + i * 131))
  const s = startScene({ kind: 'four' })
  const { ctx } = s
  s.data.onLeave = onLeave
  const line = s.word('', 'sw-line sw-wait')
  const note = s.word(KEEP_OPEN, 'sw-note')
  const leave = s.button(LEAVE, () => s.data.onLeave?.(), 'sw-ghost')
  const rules = s.block('<p class="sw-small"></p><p class="sw-names"></p><p class="sw-rules"></p>', 'sw-block sw-rules-block')
  const ready = s.button(READY, () => { s.show(ready, false); s.data.onReady?.() })
  let W = 0, H = 0, MX = 0, MY = 0, SIDE = 0
  s.layout = (w, h) => {
    W = w; H = h
    SIDE = Math.min(W - 32, H * 0.46)
    MX = W / 2
    MY = 24 + SIDE / 2
    line.style.top = (MY + 70) + 'px'
    note.style.top = (MY + 150) + 'px'
    rules.style.top = (MY + SIDE / 2 + 18) + 'px'
    ready.style.bottom = '32px'
    leave.style.bottom = '28px'
  }
  s.resize()

  // Timeline: J = when the other pair starts rolling in (−1 while waiting)
  let J = -1
  let others = []
  let alone = false

  if (waiting) {
    setTimeout(() => {
      if (s.stopped || s.data.joined) return
      line.textContent = WAITING
      s.show(line, true)
      s.show(note, true)
      s.show(leave, !!s.data.onLeave)
    }, 1000)
  }

  s.join = (list, round, onReady) => {
    s.data.joined = true
    s.data.onReady = onReady
    others = list.slice(0, 2)
    alone = others.length === 0
    J = Math.max(s.t, 1)
    s.show(line, false)
    s.show(note, false)
    s.show(leave, false)
    rules.querySelector('.sw-small').textContent = alone ? RULES_ALONE(round) : RULES_HEAD(round)
    rules.querySelector('.sw-names').textContent =
      `${[partner, ...others.map(o => o.name)].join(', ')} and you.`
    rules.querySelector('.sw-rules').textContent = RULES
  }

  // A shorter story if no one came: no roll-in, straight to the maze growing
  const at = (k) => (alone ? k - 6 : k)

  s.draw = (t) => {
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, H)
    const u = J < 0 ? -1 : t - J + 6      // story time: 6 = the other pair sets off

    // the maze: grows one size at a time, camera pulls back to fit
    const g = seg(u, at(15.5), at(19.5))
    const k = u < at(15.5) ? -1 : Math.min(SIZES.length - 1, Math.floor(g * SIZES.length))
    const n = k < 0 ? SIZES[0] : SIZES[k]
    const cell = Math.min(CELL0, SIDE / n)
    if (k >= 0) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.5
      ctx.lineCap = 'square'
      ctx.beginPath()
      for (const w of MAZES[k]) { ctx.moveTo(MX + w[0] * cell, MY + w[1] * cell); ctx.lineTo(MX + w[2] * cell, MY + w[3] * cell) }
      ctx.stroke()
      s.once('step' + k, -1, () => buzz(8))
    }

    // [you, partner, other A, other B], in px
    const breathe = 1 + 0.03 * Math.sin(t * 2 * Math.PI / 3.6)
    const shift = alone ? 0 : io(seg(u, 6, 9))
    const roll = outC(seg(u, 6, 10))
    const row = [
      [MX - 24 - 70 * shift, MY], [MX + 24 - 70 * shift, MY],
      [lerp(W + 60, MX + 46, roll), MY - 26 * Math.abs(Math.sin(roll * 9)) * (1 - roll)],
      [lerp(W + 120, MX + 94, roll), MY - 26 * Math.abs(Math.sin(roll * 9 + 1)) * (1 - roll)],
    ]
    const d = 0.44
    const huddle = alone ? [[-d, 0], [d, 0]] : [[-d, 0], [0, -d], [d, 0], [0, d]]
    const corners = (m) => { const c = m / 2 - 0.5; return [[-c, c], [c, -c], [-c, -c], [c, c]] }
    const hk = io(seg(u, at(13), at(14.5)))
    const lift = seg(u, at(20), at(22.5)), lk = io(lift)
    const corner = corners(SIZES[SIZES.length - 1])
    const count = 2 + others.length
    const pos = row.slice(0, count).map((p, i) => {
      let x = lerp(p[0], MX + huddle[i][0] * CELL0, hk)
      let y = lerp(p[1], MY + huddle[i][1] * CELL0, hk)
      if (u >= at(15.5)) { x = MX + lerp(huddle[i][0], corner[i][0], lk) * cell; y = MY + lerp(huddle[i][1], corner[i][1], lk) * cell }
      return [x, y]
    })
    const r = u < at(15.5) ? R : 0.31 * cell
    const arc = 1 + 0.5 * Math.sin(Math.PI * lift)
    if (!alone && u > 9.6) s.once('arrive', -1, () => buzz([20, 40, 20]))
    if (lift > 0.99) s.once('land', -1, () => buzz(25))

    const vanish = 1 - io(seg(u, at(23), at(24)))
    const looks = [[colour, 'me', 1], [colour, 'fill', 1]]
    for (const o of others) looks.push([o.colour || INK, 'ring', vanish])
    pos.forEach(([x, y], i) => {
      if (i >= 2 && u < 6) return
      lookDot(ctx, x, y, r * (u < at(13) ? breathe : 1) * arc, looks[i][0], looks[i][1], looks[i][2])
    })

    // names under the dots while they meet
    const na = 1 - seg(u, at(13), at(13.6)), oa = seg(u, 10, 11) * (1 - seg(u, at(13), at(13.6)))
    if (na > 0) {
      nameAt(ctx, myName, pos[0][0], MY + R + 26, na * 0.75)
      nameAt(ctx, partner, pos[1][0], MY + R + 26, na)
      others.forEach((o, i) => nameAt(ctx, o.name, pos[2 + i][0], MY + R + 26, oa))
    }

    // words
    if (J >= 0) {
      if (!alone) {
        s.once('join', J + 4.8, () => { line.textContent = JOINING(others.map(o => o.name)); s.show(line, true) })
        s.once('joinoff', J + 8.4, () => s.show(line, false))
      }
      s.once('rules', J + at(24.6) - 6, () => { s.show(rules, true); s.show(ready, true) })
    }
  }

  // After Ready: a quiet line until everyone is ready
  s.setWaiting = (text) => {
    s.show(ready, false)
    note.textContent = text
    note.style.top = 'auto'
    note.style.bottom = '40px'
    s.show(note, true)
  }
  return s
}
