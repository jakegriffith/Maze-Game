// After the pair has chosen a colour and both tapped Ready: the first colour
// in a black-and-white world. The two dots come together and touch, the
// colour seeps into them from the point where they touch, then blooms out
// across the screen in thin rings, and fades, leaving the two of you in colour.

import { startScene, seg, io, nameAt, buzz, PAPER, INK } from './kit.js'

const LINE = 'This is your color.'
const NOTE = (name) => `In the next maze, ${name} will always be this color.`
const CONTINUE = 'Continue'
const R = 22                     // dot radius (px)

export function bloom({ colour, partner, myName, onContinue }) {
  const s = startScene({ kind: 'bloom' })
  const { ctx } = s
  const line = s.word(LINE, 'sw-line')
  const note = s.word(NOTE(partner), 'sw-note')
  const go = s.button(CONTINUE, () => { s.show(go, false); onContinue() })
  let DOTY = 0, MEETY = 0
  s.layout = (W, H) => {
    DOTY = H * 0.17
    MEETY = H * 0.36
    line.style.top = (MEETY + 90) + 'px'
    note.style.top = (MEETY + 150) + 'px'
    go.style.top = (MEETY + 250) + 'px'
  }
  s.resize()
  const buzzed = {}
  const once = (k, fn) => { if (!buzzed[k]) { buzzed[k] = true; fn() } }
  const dot = (x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill() }

  s.draw = (t) => {
    const W = s.W, H = s.H
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, H)

    // 1. the two of them come together and touch (0.2–1.4 s)
    const come = io(seg(t, 0.2, 1.4))
    const gap = 46 + (R - 46) * come
    const cy = DOTY + (MEETY - DOTY) * come
    const lx = W / 2 - gap, rx = W / 2 + gap

    // 3. a faint wash and three thin rings of colour spread out from where they touch
    if (t > 2.6) {
      const reach = Math.hypot(W, H)
      const wash = io(seg(t, 2.6, 5.2)), washFade = 1 - io(seg(t, 5.4, 8))
      ctx.globalAlpha = 0.16 * washFade
      dot(W / 2, cy, 30 + reach * wash, colour)
      ctx.globalAlpha = 1
      for (let i = 0; i < 3; i++) {
        const u = seg(t, 2.6 + i * 0.55, 5.6 + i * 0.55)
        if (u <= 0 || u >= 1) continue
        ctx.globalAlpha = 1 - u
        ctx.strokeStyle = colour
        ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.arc(W / 2, cy, 30 + reach * io(u), 0, Math.PI * 2); ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    // 2. the colour seeps into both dots from where they touch (1.6–3 s)
    const seep = io(seg(t, 1.6, 3.0))
    for (const x of [lx, rx]) {
      dot(x, cy, R, INK)
      if (seep > 0) {
        ctx.save()
        ctx.beginPath(); ctx.arc(x, cy, R + 0.5, 0, Math.PI * 2); ctx.clip()
        dot(W / 2, cy, seep * (2 * R + 2), colour)
        ctx.restore()
      }
    }
    if (t > 0.2) once('start', () => buzz([25, 60, 25]))
    if (t > 1.6) once('seep', () => buzz(20))

    // names under the dots (away while the colour blooms)
    const nameA = Math.min(1, 1 - seg(t, 0, 0.5) + seg(t, 8.6, 9.6))
    nameAt(ctx, myName, lx - 12 * come, cy + R + 26, nameA * 0.75)
    nameAt(ctx, partner, rx + 12 * come, cy + R + 26, nameA)

    // 4. words
    s.once('line', 8, () => s.show(line, true))
    s.once('note', 10, () => s.show(note, true))
    s.once('go', 12, () => s.show(go, true))
  }
  return s
}
