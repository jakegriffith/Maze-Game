// Arriving: after you type your name, your dot is born (a heartbeat of light
// in the dark), learns its name, and falls asleep until the game begins.
// When Round 1 is about to start it wakes up: blinks, stretches, looks around,
// hops, and goes to find a friend.
//
// rest()  — the waiting screens before Round 1 (gate, holding, waiting for someone)
// wake()  — the Round 1 intro, on the same dot

import { startScene, currentScene, seg, io, inC, outBack, hump, squashDot, buzz, PAPER, INK } from './kit.js'

// ── Words ─────────────────────────────────────────────────────────────
const HELLO = 'This is you! Isn’t that nice?'
const KEEP_OPEN = 'Keep this screen open.'
const WAKE = 'Time to find a friend!'
const WAKE_NOTE = 'Use the arrows to roll your dot.\nYour friend is in this maze, but you can’t see them.\nAfter a few seconds, look for their trail.'
const WAKE_BUTTON = 'Let’s find a friend!'
const LEAVE = 'Leave'
// No partner yet: the dot gets up and looks around for company
const LOOKING = [
  'We’re finding someone for you.',
  'Everyone else was very quick.',
  'This is no reflection on you.',
  'Someone will be assigned to you shortly.',
]
const LINE_SECONDS = 7

// ── Timing (seconds) ──────────────────────────────────────────────────
const BEATS = [2.0, 2.5, 3.4, 3.9]       // heartbeats of the first light
const LIGHT_IN = [0.8, 1.6]              // a pinprick of light appears
const LIGHT_FLOOD = [4.5, 7.0]           // the light fills the screen
const BORN = [6.2, 7.6]                  // the dot appears
const SAY_NAME = 8.2, SAY_HELLO = 9.6, SAY_REST = 14
const BREATH_SECONDS = 3.6
const DOT = 44                           // dot size, px across

let born = false                         // the birth plays once per visit

// The dot resting while you wait. Plays the birth the first time.
// Calling it again while it's already up only changes the words.
export function rest({ name, label, onLeave = null }) {
  const cur = currentScene()
  if (cur && cur.kind === 'arrive' && !cur.data.waking) {
    cur.setLabel(label, onLeave)
    return cur
  }
  return arriveScene({ name, label, onLeave, birth: !born })
}

// Round 1 is starting: wake the dot (picking up the resting one if it's there)
export function wake({ name, onReady, onLeave = null }) {
  let s = currentScene()
  if (!s || s.kind !== 'arrive') s = arriveScene({ name, label: '', onLeave: null, birth: false })
  s.wake(onReady, onLeave)
  return s
}

function arriveScene({ name, label, onLeave, birth }) {
  const s = startScene({ kind: 'arrive' })
  const { ctx } = s
  const who = s.word(name, 'sw-name')
  const line = s.word('', 'sw-line')
  const note = s.word(KEEP_OPEN, 'sw-note')
  const go = s.button(WAKE_BUTTON, () => { s.show(go, false); s.data.onReady?.() })
  const leave = s.button(LEAVE, () => s.data.onLeave?.(), 'sw-ghost')
  s.data.onLeave = onLeave
  let CX = 0, CY = 0
  let placed = null                      // the line the small line was last placed under
  s.layout = (W, H) => {
    CX = W / 2
    CY = H * 0.36
    who.style.top = (CY + DOT / 2 + 14) + 'px'
    line.style.top = (CY + 84) + 'px'
    note.style.top = (CY + 168) + 'px'
    go.style.top = (CY + 280) + 'px'
    leave.style.bottom = '28px'
    if (s.data.waking) placeWake()
    placed = null
  }
  // the Round 1 intro has more to say: stack it under the dot, whatever its length
  function placeWake() {
    const top = CY + 84 + line.offsetHeight + 14
    note.style.top = top + 'px'
    go.style.top = Math.min(top + note.offsetHeight + 26, s.H - 60) + 'px'
  }
  s.resize()

  let phase = birth ? 'birth' : 'sleep'
  let tWake = 0
  const buzzed = {}
  const once = (k, fn) => { if (!buzzed[k]) { buzzed[k] = true; fn() } }

  if (birth) born = true
  else {
    // Already born: start asleep, with everything said
    s.t0 -= SAY_REST * 1000
    s.show(who, true)
    if (label) { line.textContent = label; s.show(line, true); s.show(note, true) }
    if (onLeave) s.show(leave, true)
  }

  // Still nobody: get up and look around (from t = search). Any new label,
  // or waking up, ends it.
  let search = -1, searchLine = -1, from = 0
  s.lookAround = () => { if (search < 0 && !s.data.waking) search = Math.max(s.t, birth ? SAY_REST + 1 : 0) }
  // where the dot has got to: [x offset, hop height] (rolls one way, stops, hops, rolls back)
  function wander(u) {
    const reach = Math.min(110, s.W * 0.27)
    const stops = [0, 1, 0.35, -1, -0.2, 0.7, -0.6, 0]
    const k = Math.floor(u / 2.6) % (stops.length - 1), f = (u % 2.6) / 2.6
    const x = stops[k] + (stops[k + 1] - stops[k]) * io(seg(f, 0, 0.6))
    return [x * reach, 16 * hump(f, 0.68, 0.84)]
  }

  s.setLabel = (text, leaveFn) => {
    if (text !== s.data.label) search = searchLine = -1
    s.data.label = text
    s.data.onLeave = leaveFn
    if (phase === 'sleep' && line.textContent !== text) {
      line.textContent = text
      s.show(line, !!text)
      s.show(note, !!text)
    }
    s.show(leave, phase === 'sleep' && !!leaveFn)
  }
  s.data.label = label

  s.wake = (onReady, leaveFn) => {
    s.data.onReady = onReady
    s.data.onLeave = leaveFn
    s.data.waking = true
    if (phase === 'wake') return
    if (search >= 0 && s.t > search) from = wander(s.t - search)[0]
    search = -1
    phase = 'wake'
    tWake = s.t
    s.show(who, true)
    s.show(line, false)
    s.show(note, false)
    s.show(leave, false)
  }

  // After "Let's find a friend": a quiet line while the other phone gets ready
  s.setWaiting = (text) => {
    s.data.waitingShown = true
    s.show(go, false)
    note.textContent = text
    s.show(note, true)
    s.show(leave, !!s.data.onLeave)
  }

  s.draw = (t) => {
    const W = s.W, H = s.H
    // Darkness, then a point of light that beats and floods the screen
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    let beat = 0
    BEATS.forEach((b, i) => {
      beat += Math.max(0, 1 - Math.abs(t - b) / 0.2)
      if (t >= b && t < b + 0.5) once('beat' + i, () => buzz(35))
    })
    const maxR = Math.hypot(W, H)
    const r = t < LIGHT_FLOOD[0] ? 2.5 + 5 * beat : 2.5 + maxR * inC(seg(t, ...LIGHT_FLOOD))
    ctx.globalAlpha = io(seg(t, ...LIGHT_IN))
    ctx.beginPath()
    ctx.arc(CX, CY, r, 0, Math.PI * 2)
    ctx.fillStyle = PAPER
    ctx.fill()
    ctx.globalAlpha = 1

    // The dot: born, then asleep (breathing), then waking
    let sx = 1, sy = 1, x = CX, y = CY
    const grow = t < BORN[0] ? 0 : outBack(seg(t, ...BORN))
    if (t >= BORN[0] && t < BORN[1]) once('born', () => buzz(15))
    if (phase !== 'wake') {
      const settle = io(seg(t, 9, 12))                         // slowly settles into sleep
      const b = Math.sin(2 * Math.PI * Math.max(0, t - BORN[1]) / BREATH_SECONDS)
      sx *= 1 + 0.04 * b + 0.06 * settle
      sy *= 1 + 0.04 * b - 0.08 * settle
    } else {
      const w = t - tWake
      const sleepy = 1 - io(seg(w, 0, 0.5))
      sx *= 1 + 0.06 * sleepy
      sy *= 1 - 0.08 * sleepy
      sy *= 1 - 0.85 * (hump(w, 0.6, 0.88) + hump(w, 1.1, 1.38))   // blink, blink
      const st = hump(w, 1.7, 2.6); sx *= 1 - 0.1 * st; sy *= 1 + 0.18 * st   // stretch up
      x += -16 * hump(w, 2.9, 3.7) + 16 * hump(w, 3.8, 4.6)                // looks around
      y -= 34 * hump(w, 5.0, 5.45)                                          // a little hop
      const land = hump(w, 5.45, 5.7); sx *= 1 + 0.2 * land; sy *= 1 - 0.2 * land
      if (w > 5.0) once('hop', () => buzz(20))
      if (w > 6.0) once('wakeLine', () => { line.textContent = WAKE; s.show(line, true) })
      if (w > 6.8) once('wakeNote', () => { note.textContent = WAKE_NOTE; placeWake(); s.show(note, true) })
      if (w > 7.6) once('go', () => { if (!s.data.waitingShown) s.show(go, true) })
    }
    if (phase === 'sleep' && search >= 0 && t > search) {
      const [dx, up] = wander(t - search)
      x += dx; y -= up
      const n = Math.floor((t - search) / LINE_SECONDS) % LOOKING.length
      const left = LINE_SECONDS - ((t - search) % LINE_SECONDS)
      if (n !== searchLine) { searchLine = n; line.textContent = LOOKING[n] }
      s.show(line, left > 1.2)
      s.show(note, true)
      s.show(who, Math.abs(dx) < 6)      // the name stays home while the dot's away
    }
    if (phase === 'wake') x += from * (1 - io(seg(t - tWake, 0, 0.55)))
    squashDot(ctx, x, y, DOT / 2, sx * grow, sy * grow, INK)
    // the small line sits under the big one, however many lines that takes
    if (phase === 'sleep' && line.textContent !== placed) {
      placed = line.textContent
      note.style.top = (CY + 84 + line.offsetHeight + 16) + 'px'
    }

    // Words, one at a time
    if (phase === 'birth') {
      if (t > SAY_NAME) once('name', () => s.show(who, true))
      if (t > SAY_HELLO) once('hello', () => { line.textContent = HELLO; s.show(line, true) })
      if (t > SAY_REST - 1.3) once('fade', () => s.show(line, false))
      if (t > SAY_REST) {
        phase = 'sleep'
        line.textContent = s.data.label || ''
        s.show(line, !!s.data.label)
        s.show(note, !!s.data.label)
        s.show(leave, !!s.data.onLeave)
      }
    }
  }
  return s
}
