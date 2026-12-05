// The question (after Round 3): the four of you come to sit in a small
// circle, the way people sit to talk. While you talk, the dots breathe, and
// now and then one gives a tiny hop, as if it's their turn to speak.
// When you tap done, the hopping stops and the paper starts, very slightly,
// to get dark: night is coming.

import { startScene, seg, io, lerp, lookDot, PAPER } from './kit.js'

const RING = 62                  // circle radius (px)
const R = 18                     // dot radius in the circle

// people: [{ colour, kind }] — you first ('me'), then your partner, then the rest
export function circle({ people, title, question, doneLabel, onDone }) {
  const s = startScene({ kind: 'circle' })
  const { ctx } = s
  const head = s.word(title, 'sw-line')
  const parts = String(question).split(/(?<=\?)\s+/)        // one sentence at a time
  const q = s.block(parts.map(() => '<span></span>').join(' '), 'sw-block sw-question')
  ;[...q.children].forEach((span, i) => { span.textContent = parts[i] })
  const done = s.button(doneLabel, () => { s.show(done, false); onDone() })
  const wait = s.word('', 'sw-line sw-wait')
  let CX = 0, CY = 0
  s.layout = (W, H) => {
    CX = W / 2
    CY = Math.max(110, H * 0.2)
    head.style.top = (CY + RING + 50) + 'px'
    q.style.top = (CY + RING + 120) + 'px'
    done.style.bottom = '40px'
    wait.style.top = (CY + RING + 70) + 'px'
  }
  s.resize()

  // seats around the circle; you sit nearest the bottom (nearest you)
  const n = Math.max(1, people.length)
  const seats = people.map((_, i) => Math.PI / 2 + (i * 2 * Math.PI) / n)
  const start = people.map(() => [Math.random() - 0.5, Math.random() - 0.5])
  const hops = people.map(() => -9)
  let nextHop = 6
  let tDone = -1
  let dusk = 0

  // Tapped done (or the whole group is done): words go, a quiet line instead
  s.setWait = (text, { night = false } = {}) => {
    if (tDone < 0) tDone = s.t
    s.show(done, false)
    s.show(head, false)
    s.show(q, false)
    if (wait.textContent !== text) {
      s.show(wait, false)
      setTimeout(() => { if (s.stopped) return; wait.textContent = text; s.show(wait, true) }, wait.textContent ? 1200 : 600)
    }
    if (night) dusk = 0.35
  }

  let bg = PAPER
  s.draw = (t) => {
    const W = s.W, H = s.H
    // after "done", the paper dims a little: dusk is coming
    const d = tDone < 0 ? 0 : io(seg(t, tDone + 1, tDone + 12)) * Math.max(0.22, dusk)
    const mix = (a, b) => Math.round(a + (b - a) * d)
    bg = `rgb(${mix(245, 60)}, ${mix(240, 58)}, ${mix(232, 55)})`
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    const talking = t > 6 && tDone < 0
    if (talking && t > nextHop) {
      hops[Math.floor(Math.random() * n)] = t
      nextHop = t + 1.6 + Math.random() * 2.4
    }

    // the dots drift in from where they were and sit
    const k = io(seg(t, 0.3, 2.6))
    people.forEach((p, i) => {
      const a = seats[i] + 0.25 * Math.sin((tDone < 0 ? t : tDone) * 0.15)
      const tx = CX + RING * Math.cos(a), ty = CY + RING * Math.sin(a)
      const sx = CX + start[i][0] * W * 0.6, sy = CY + 40 + start[i][1] * 120
      const breathe = 1 + 0.045 * Math.sin(t * 2 * Math.PI / (3.2 + i * 0.37) + i)
      const hop = 9 * Math.sin(Math.PI * seg(t, hops[i], hops[i] + 0.38))
      lookDot(ctx, lerp(sx, tx, k), lerp(sy, ty, k) - hop, R * (t > 2.6 ? breathe : k), p.colour, p.kind, 1, bg)
    })

    s.once('title', 3, () => s.show(head, true))
    s.once('q1', 4.6, () => q.children[0] && q.children[0].classList.add('on'))
    s.once('q2', 7.8, () => [...q.children].forEach(c => c.classList.add('on')))
    s.once('q', 4.4, () => s.show(q, true))
    s.once('done', 10.4, () => { if (tDone < 0) s.show(done, true) })
  }
  return s
}
