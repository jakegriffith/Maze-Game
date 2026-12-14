// Your dot rolls in from the side of the blank page carrying a message from
// The Maze™: the reviews after Rounds 1 and 2 (with a Continue button), and
// being let go at the end. That last one has no button: once it's been read it
// fades, and the holding screen (hold) comes up: four small dots twirling like
// a loading sign, back to your seat, keep your phone on. It stays for good.

import { startScene, seg, io, outC, hump, squashDot, lookDot, buzz, PAPER, INK } from './kit.js'

const R = 20                       // dot radius (px)
const ROLL = 1.8                   // seconds to roll in
const READ = 8                     // seconds to read the last of it before the holding screen
const TWIRL = { dot: 7, ring: 24, seconds: 3.2 }   // px, px, seconds per turn

// delay: seconds of blank paper before the dot arrives
// holdNow: straight to the holding screen (a phone coming back after a reload)
export function rejected({ colour = INK, label, text, button = '', onButton, hold = null, delay = 2, holdNow = false }) {
  const s = startScene({ kind: 'rejected' })
  const { ctx } = s
  const head = s.word(label, 'sw-note sw-reject-label')
  const parts = String(text).split(/\n\n+/)
  const msg = s.block(parts.map(() => '<span></span>').join(''), 'sw-block sw-reject')
  ;[...msg.children].forEach((span, i) => { span.textContent = parts[i] })
  const btn = button ? s.button(button, () => { s.show(btn, false); onButton?.() }) : null
  const seat = hold ? s.word(hold.title, 'sw-line sw-hold-title') : null
  const note = hold ? s.word(hold.note, 'sw-note sw-hold-note') : null
  let Y = 0
  s.layout = (W, H) => {
    Y = Math.max(70, H * 0.12)
    head.style.top = (Y + R + 22) + 'px'
    msg.style.top = (Y + R + 62) + 'px'
    if (btn) btn.style.bottom = '32px'
    if (hold) { seat.style.top = (H * 0.5) + 'px'; note.style.top = (H * 0.5 + seat.offsetHeight + 22) + 'px' }
    // a long message on a small phone: smaller words, so they stay clear of
    // what's at the bottom
    const room = H - (Y + R + 62) - (btn ? 92 : 24)
    msg.style.fontSize = ''
    msg.style.maxHeight = ''
    let px = parseFloat(getComputedStyle(msg).fontSize)
    while (msg.scrollHeight > room && px > 13) { px -= 0.5; msg.style.fontSize = px + 'px' }
    if (msg.scrollHeight > room) { msg.style.maxHeight = room + 'px'; msg.style.overflowY = 'auto'; msg.style.touchAction = 'pan-y' }
  }
  s.resize()

  const t0 = delay                       // the dot sets off
  const t1 = t0 + ROLL                   // …and stops
  const tEnd = t1 + 1.8 + parts.length * 2.2 + 0.6
  const tHold = hold ? tEnd + READ : Infinity
  if (holdNow && hold) s.t0 -= (tHold + 1.2) * 1000
  s.draw = (t) => {
    const W = s.W
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, s.H)
    if (t < t0) return
    if (t > tHold) return holding(t - tHold)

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
    if (btn) s.once('button', tEnd, () => s.show(btn, true))
  }

  // The message goes (u = seconds since), then the twirling dots and the words
  function holding(u) {
    s.once('gone', tHold, () => { s.show(head, false); s.show(msg, false) })
    const out = 1 - io(seg(u, 0, 1))
    if (out > 0) lookDot(ctx, s.W / 2, Y - R, R, colour, 'fill', out)
    const on = io(seg(u, 1.4, 2.4))
    if (on > 0) {
      const a = u * 2 * Math.PI / TWIRL.seconds
      for (let i = 0; i < 4; i++) {
        const b = a + i * Math.PI / 2
        lookDot(ctx, s.W / 2 + TWIRL.ring * Math.cos(b), s.H * 0.38 + TWIRL.ring * Math.sin(b), TWIRL.dot, i ? INK : colour, 'fill', on)
      }
    }
    s.once('seat', tHold + 2, () => { s.show(seat, true); buzz(40) })
    s.once('note', tHold + 3.6, () => s.show(note, true))
  }
  return s
}
