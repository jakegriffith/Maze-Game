// After both partners have picked a colour (privately): the two dots come
// together, each in its own pick. The game's verdict appears (rigged: some
// win, some lose, some are told their pick was taken). The picks that lost
// drain to black; then the chosen colour seeps into both dots from the point
// where they touch, blooms out across the screen in thin rings, and fades.

import { startScene, seg, io, nameAt, buzz, PAPER, INK } from './kit.js'

const LINE = 'This is your color now.'
const NOTE = (name) => `In the next maze, ${name} will always be this color.`
const CONTINUE = 'Continue'
const R = 22                     // dot radius (px)
const VERDICT_AT = 1.6           // the verdict appears
const DRAIN = [5.6, 6.6]         // the losing picks drain to black
const OFF = 6.0                  // the rest starts this much later when there's a verdict

// Mix two #rrggbb colours (k = 0 → a, 1 → b)
function mix(a, b, k) {
  const p = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
  const A = p(a), B = p(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`
}

export function bloom({ colour, partner, myName, onContinue, verdict = '', myPick = null, theirPick = null }) {
  const s = startScene({ kind: 'bloom' })
  const { ctx } = s
  const told = s.word(verdict, 'sw-note sw-verdict')
  const line = s.word(LINE, 'sw-line')
  const note = s.word(NOTE(partner), 'sw-note')
  const go = s.button(CONTINUE, () => { s.show(go, false); onContinue() })
  const off = verdict ? OFF : 0
  const okHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
  const picks = [myPick, theirPick].map(c => (verdict && okHex(c) ? c : null))
  let DOTY = 0, MEETY = 0
  s.layout = (W, H) => {
    DOTY = H * 0.17
    MEETY = H * 0.36
    told.style.top = (MEETY + 80) + 'px'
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
    const u = t - off                 // the bloom's own clock
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, H)

    // 1. the two of them come together and touch (0.2–1.4 s)
    const come = io(seg(t, 0.2, 1.4))
    const gap = 46 + (R - 46) * come
    const cy = DOTY + (MEETY - DOTY) * come
    const lx = W / 2 - gap, rx = W / 2 + gap

    // 3. a faint wash and three thin rings of colour spread out from where they touch
    if (u > 2.6) {
      const reach = Math.hypot(W, H)
      const wash = io(seg(u, 2.6, 5.2)), washFade = 1 - io(seg(u, 5.4, 8))
      ctx.globalAlpha = 0.16 * washFade
      dot(W / 2, cy, 30 + reach * wash, colour)
      ctx.globalAlpha = 1
      for (let i = 0; i < 3; i++) {
        const v = seg(u, 2.6 + i * 0.55, 5.6 + i * 0.55)
        if (v <= 0 || v >= 1) continue
        ctx.globalAlpha = 1 - v
        ctx.strokeStyle = colour
        ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.arc(W / 2, cy, 30 + reach * io(v), 0, Math.PI * 2); ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    // 2. each dot first wears its own pick; the picks that lost drain to
    //    black; then the colour seeps into both from where they touch
    const seep = io(seg(u, 1.6, 3.0))
    ;[lx, rx].forEach((x, i) => {
      const pick = picks[i]
      let base = INK
      if (pick) {
        const on = io(seg(t, 0.2, 1.0))
        const drain = pick === colour ? 0 : io(seg(t, DRAIN[0], DRAIN[1]))
        base = mix(INK, pick, on * (1 - drain))
      }
      dot(x, cy, R, base)
      if (seep > 0) {
        ctx.save()
        ctx.beginPath(); ctx.arc(x, cy, R + 0.5, 0, Math.PI * 2); ctx.clip()
        dot(W / 2, cy, seep * (2 * R + 2), colour)
        ctx.restore()
      }
    })
    if (t > 0.2) once('start', () => buzz([25, 60, 25]))
    if (u > 1.6) once('seep', () => buzz(20))

    // names under the dots (away while the colour blooms)
    const nameA = Math.min(1, 1 - seg(u, 0, 0.5) + seg(u, 8.6, 9.6))
    nameAt(ctx, myName, lx - 12 * come, cy + R + 26, nameA * 0.75)
    nameAt(ctx, partner, rx + 12 * come, cy + R + 26, nameA)

    // 4. words: the verdict first (if any), then the colour
    if (verdict) {
      s.once('verdict', VERDICT_AT, () => { s.show(told, true); buzz(40) })
      s.once('verdict-off', OFF + 0.4, () => s.show(told, false))
    }
    s.once('line', off + 8, () => s.show(line, true))
    s.once('note', off + 10, () => s.show(note, true))
    s.once('go', off + 12, () => s.show(go, true))
  }
  return s
}
