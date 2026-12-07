// The moment two dots meet (end of Round 1).
// Everything holds still, the partner appears and a ring ripples out. The
// maze's walls fall away, nearest first, the view moves in on the two of
// them, and they roll around each other before settling side by side.
// Then: "You found someone." → their name, under their dot → Continue.
//
// Starts from exactly what the phone showed when they touched: the same
// maze, in the same place on screen, with both dots where they were.

import { startScene, seg, io, hump, nameAt, buzz, wallSegments, PAPER, INK } from './kit.js'
import { config } from '../config.js'

const FOUND = 'You found someone! Well done!'
const NAME = (name) => `Their name is ${name}. They’ll do for now.`
const CONTINUE = 'Continue'

const HOLD = 0.9             // stillness at the moment of touching
const FALL = 2.6             // walls falling away
const ZOOM = 3.2             // how close the view moves in
const ORBIT = 5.5            // rolling around each other

// view: { ox, oy, cell } where the maze was on screen (px)
// me, them: [x, y] in cells · partner: their name · onContinue()
export function meeting({ maze, view, me, them, partner, myName, onContinue }) {
  const s = startScene({ kind: 'meeting' })
  const { ctx } = s
  const line = s.word(FOUND, 'sw-line')
  const go = s.button(CONTINUE, () => { s.show(go, false); onContinue() })
  s.layout = (W, H) => {
    line.style.top = (H * 0.6) + 'px'
    go.style.top = (H * 0.6 + 110) + 'px'
  }
  s.resize()

  // Each wall falls on its own: a little random delay and spin
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const walls = wallSegments(maze).map(w => ({ w, rnd: rnd(), spin: rnd() - 0.5 }))
  const mid = [(me[0] + them[0]) / 2, (me[1] + them[1]) / 2]
  const BALL = config.ballSize
  const buzzed = {}
  const once = (k, fn) => { if (!buzzed[k]) { buzzed[k] = true; fn() } }

  s.draw = (after) => {
    const W = s.W, H = s.H
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, H)

    // camera: still, then moves in on the pair
    const z = io(seg(after, HOLD + 0.8, HOLD + 3.6))
    const scale = view.cell * (1 + (ZOOM - 1) * z)
    const fx = view.ox + mid[0] * view.cell, fy = view.oy + mid[1] * view.cell
    const cx = fx + (W / 2 - fx) * z, cy = fy + (H * 0.36 - fy) * z
    const X = x => cx + (x - mid[0]) * scale, Y = y => cy + (y - mid[1]) * scale

    // walls drop away, nearest first
    ctx.strokeStyle = INK
    ctx.lineWidth = config.wallThickness
    ctx.lineCap = 'square'
    for (const { w, rnd: r, spin } of walls) {
      const mx = (w[0] + w[2]) / 2, my = (w[1] + w[3]) / 2
      const delay = HOLD + Math.hypot(mx - mid[0], my - mid[1]) * 0.09 + r * 0.25
      const f = Math.max(0, after - delay)
      if (f > FALL) continue
      const drop = 9 * f * f, a = 1 - seg(f, FALL * 0.4, FALL), rot = spin * 2.2 * f
      ctx.save()
      ctx.globalAlpha = a
      ctx.translate(X(mx), Y(my) + drop * view.cell)
      ctx.rotate(rot)
      const hx = (w[2] - w[0]) / 2 * scale, hy = (w[3] - w[1]) / 2 * scale
      ctx.beginPath(); ctx.moveTo(-hx, -hy); ctx.lineTo(hx, hy); ctx.stroke()
      ctx.restore()
    }
    ctx.globalAlpha = 1

    once('touch', () => buzz([30, 70, 30]))
    // roll around each other, finishing side by side (you on the left)
    const o0 = Math.atan2(me[1] - mid[1], me[0] - mid[0])
    const r0 = Math.max(BALL, Math.hypot(me[0] - mid[0], me[1] - mid[1]))
    let goal = Math.PI - o0
    goal = ((goal % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
    const ot = seg(after, HOLD + 3.2, HOLD + 3.2 + ORBIT)
    const ang = o0 + (4 * Math.PI + goal) * io(ot)
    const rad = r0 * (1 + 0.9 * Math.sin(Math.PI * ot))
    const you = [mid[0] + rad * Math.cos(ang), mid[1] + rad * Math.sin(ang)]
    const other = [mid[0] - rad * Math.cos(ang), mid[1] - rad * Math.sin(ang)]
    const hop = 0.35 * hump(after, HOLD + 3.4 + ORBIT, HOLD + 3.9 + ORBIT)
    you[1] -= hop
    other[1] -= hop
    const r = BALL * scale
    ctx.fillStyle = INK
    for (const p of [you, other]) { ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), r, 0, Math.PI * 2); ctx.fill() }

    // one ring ripples out from where they touched
    if (after < 1.6) {
      ctx.globalAlpha = 1 - seg(after, 0, 1.6)
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.arc(X(mid[0]), Y(mid[1]), r * (1.4 + 7 * io(seg(after, 0, 1.6))), 0, Math.PI * 2); ctx.stroke()
      ctx.globalAlpha = 1
    }

    // words: "You found someone." → their name (and yours) under the dots
    const done = HOLD + 3.9 + ORBIT
    s.once('found', done + 0.6, () => s.show(line, true))
    s.once('fade', done + 3.4, () => s.show(line, false))
    s.once('name', done + 4.6, () => { line.textContent = NAME(partner); s.show(line, true) })
    s.once('go', done + 7, () => s.show(go, true))
    const nameA = seg(after, done + 4.6, done + 5.8), youA = seg(after, done + 5.6, done + 6.8)
    nameAt(ctx, partner, X(other[0]), Y(other[1]) + r + 26, nameA)
    nameAt(ctx, myName, X(you[0]), Y(you[1]) + r + 26, youA * 0.75)
  }
  return s
}
