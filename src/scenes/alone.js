// The end of this phase, for those who read the secret message: waiting in
// the middle of the room for a "better group" that never comes.
// Your dot sits alone on the blank page, breathing. Now and then it gives a
// small hopeful hop. The cheerful line under it changes every so often.
// Nothing else ever happens.

import { startScene, seg, io, hump, squashDot, PAPER, INK } from './kit.js'

const R = 22                       // dot radius (px)
const CHANGE = [40, 90]            // seconds between line changes (random in this range)
const HOP_EVERY = [8, 16]          // seconds between hopeful hops

export function alone({ colour = INK, lines }) {
  const s = startScene({ kind: 'alone' })
  const { ctx } = s
  const line = s.word(lines[0], 'sw-line sw-alone')
  let Y = 0
  s.layout = (W, H) => {
    Y = H * 0.42
    line.style.top = (Y + 70) + 'px'
  }
  s.resize()

  const between = ([a, b]) => a + Math.random() * (b - a)
  let i = 0
  let nextLine = between(CHANGE)
  let hopAt = -9, nextHop = 6

  s.draw = (t) => {
    const W = s.W
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, s.H)

    // the line: first in after a moment; later, swapped for another
    s.once('line', 1.4, () => s.show(line, true))
    if (t > nextLine) {
      nextLine = t + between(CHANGE)
      s.show(line, false)
      i = (i + 1) % lines.length
      setTimeout(() => { if (!s.stopped) { line.textContent = lines[i]; s.show(line, true) } }, 1400)
    }

    // a small hopeful hop now and then (as if someone might be coming)
    if (t > nextHop) { hopAt = t; nextHop = t + between(HOP_EVERY) }
    const up = 14 * hump(t, hopAt, hopAt + 0.42)
    const land = hump(t, hopAt + 0.42, hopAt + 0.62)
    const breathe = 1 + 0.04 * Math.sin(t * 2 * Math.PI / 3.6)
    const born = io(seg(t, 0, 1.2))
    squashDot(ctx, W / 2, Y - R - up, R * breathe * born, 1 + 0.14 * land, 1 - 0.14 * land, colour)
  }
  return s
}
