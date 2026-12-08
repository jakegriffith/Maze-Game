// The end of this phase (after Round 3): the group has found each other, and
// then, on each phone at its own moment, your dot rolls in from the side of
// the blank page carrying a message from The Maze™. It quotes back what you
// said you were searching for in a friend, and turns you down.
// One button at the bottom: Enter The Maze again.

import { startScene, seg, io, outC, hump, squashDot, buzz, PAPER, INK } from './kit.js'

const R = 20                       // dot radius (px)
const ROLL = 1.8                   // seconds to roll in

// delay: seconds of blank paper before the dot arrives
export function rejected({ colour = INK, label, text, button, onButton, delay = 2 }) {
  const s = startScene({ kind: 'rejected' })
  const { ctx } = s
  const head = s.word(label, 'sw-note sw-reject-label')
  const parts = String(text).split(/\n\n+/)
  const msg = s.block(parts.map(() => '<span></span>').join(''), 'sw-block sw-reject')
  ;[...msg.children].forEach((span, i) => { span.textContent = parts[i] })
  const btn = s.button(button, () => { s.show(btn, false); onButton?.() })
  let Y = 0
  s.layout = (W, H) => {
    Y = Math.max(70, H * 0.12)
    head.style.top = (Y + R + 22) + 'px'
    msg.style.top = (Y + R + 62) + 'px'
    btn.style.bottom = '32px'
  }
  s.resize()

  const t0 = delay                       // the dot sets off
  const t1 = t0 + ROLL                   // …and stops
  s.draw = (t) => {
    const W = s.W
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, s.H)
    if (t < t0) return

    // rolls in from the left, overshoots a touch, settles; a little hop to say hello
    const k = outC(seg(t, t0, t1))
    const x = -R * 2 + (W / 2 + R * 2) * k + 6 * hump(t, t1 - 0.3, t1 + 0.3)
    const up = 12 * hump(t, t1 + 0.35, t1 + 0.75)
    const land = hump(t, t1 + 0.75, t1 + 0.95)
    const breathe = t > t1 + 1 ? 1 + 0.035 * Math.sin((t - t1) * 2 * Math.PI / 3.6) : 1
    squashDot(ctx, x, Y - R - up, R * breathe, 1 + 0.14 * land, 1 - 0.14 * land, colour)
    // the roll: a small light mark turning on the dot until it stops
    if (k < 1) {
      const a = (x / R)
      ctx.fillStyle = 'rgba(245, 240, 232, 0.55)'
      ctx.beginPath()
      ctx.arc(x + Math.cos(a) * R * 0.55, Y - R + Math.sin(a) * R * 0.55, R * 0.18, 0, Math.PI * 2)
      ctx.fill()
    }

    s.once('buzz', t1, () => buzz([60, 80, 60]))
    s.once('label', t1 + 0.9, () => { s.show(head, true); s.show(msg, true) })
    parts.forEach((_, i) => s.once('p' + i, t1 + 1.8 + i * 2.2, () => msg.children[i].classList.add('on')))
    s.once('button', t1 + 1.8 + parts.length * 2.2 + 0.6, () => s.show(btn, true))
  }
  return s
}
