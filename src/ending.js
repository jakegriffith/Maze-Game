// The ending: The Maze™ sends everyone back in.
//
// Words on paper, a button that presses itself, then you're walked through
// the dark doorway and round one corner while the darkness closes in. The
// last words come once it's completely black, and then it stays black.
//
// The same thing plays on every phone and on the projector, and in
// demo/endings.html (version A), so what you see there is what the game does.
// It covers whatever was on the screen. The walls are drawn by darkwalk.js.

import { createWalk, wordColour } from './darkwalk.js'

// ── Words and timing (all in seconds) ─────────────────────────────────
//   before   words on paper (the button presses itself at the end)
//   stand    standing in front of the doorway
//   walk     from the first step until it's completely dark
//   speed    blocks per second
//   dims     how far through the walk the light starts to die (0–1)
//   lines    [seconds into the walk, words]; a line after the walk is over
//            appears in the middle of the darkness
export const ENDING = {
  before: 7, stand: 0.8, walk: 6.8, speed: 1.35, dims: 0.25, music: true,
  label: 'A message from The Maze™',
  message: ['We’ve reviewed your results.', 'You have not satisfied our requirements.'],
  button: 'Please reenter The Maze',
  lines: [[1.7, 'Welcome back.'], [4, 'This time, you’ll be on your own.'], [8, 'Be careful.']],
}
const LINE_STAYS = 3.2           // how long a line stays, unless the next one comes first
const FADE = 0.9

export const endingLength = (c) => c.before + c.stand + c.walk

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1)
const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2

const CSS = `
.ending { position: absolute; inset: 0; overflow: hidden; background: #f5f0e8; color: #111; font-family: Georgia, 'Times New Roman', serif; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.ending.over { position: fixed; z-index: 1000; }
.ending canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ending p { margin: 0; }
.ending-paper { position: absolute; inset: 0; background: #f5f0e8; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.6em; padding: 2em 1.6em; text-align: center; opacity: 0; transition: opacity ${FADE}s ease; }
.ending-paper.on { opacity: 1; }
.ending-label { font-size: 0.95em; color: #444; letter-spacing: 0.04em; }
.ending-msgs { display: flex; flex-direction: column; gap: 0.9em; align-items: center; }
.ending-msg { font-size: 1.45em; line-height: 1.45; max-width: 19em; text-wrap: balance; opacity: 0; transition: opacity ${FADE}s ease; }
.ending-go { margin-top: 0.8em; border: 1px solid #111; padding: 0.75em 2em; letter-spacing: 0.05em; opacity: 0; transition: opacity 0.7s ease; }
.ending-msg.on, .ending-go.on { opacity: 1; }
.ending-go.pressed { background: #111; color: #f5f0e8; transition: none; }
.ending-black { position: absolute; inset: 0; background: #000; opacity: 0; }
.ending-line { position: absolute; left: 1.5em; right: 1.5em; top: 13%; text-align: center; font-size: 1.55em; line-height: 1.35; text-wrap: balance; opacity: 0; transition: opacity ${FADE}s ease; }
.ending-line.dark { top: 50%; transform: translateY(-50%); color: rgb(226, 220, 208); }
.ending-line.on { opacity: 1; }
`

// Play it inside `parent` (the whole window if parent is document.body).
//   big     true on the projector (words and walls sized for a wide screen)
//   music   an Audio element, or null for silence (the phones are silent)
//   black   true = skip to the end: black straight away
//   buzz    short vibration when the button presses itself
// Returns { stop() }, which takes it off the screen again. Until then it
// stays black for good.
export function playEnding(parent, { settings = ENDING, big = false, music = null, black = false, buzz = false } = {}) {
  const c = settings
  if (!document.getElementById('ending-css')) {
    const st = document.createElement('style')
    st.id = 'ending-css'; st.textContent = CSS
    document.head.appendChild(st)
  }
  const el = document.createElement('div')
  el.className = 'ending' + (parent === document.body ? ' over' : '')
  const add = (cls, text = '', to = el, tag = 'p') => {
    const n = document.createElement(tag)
    if (cls) n.className = cls
    n.textContent = text
    to.appendChild(n)
    return n
  }
  const cv = add('', '', el, 'canvas')
  const ctx = cv.getContext('2d')
  const paper = add('ending-paper on', '', el, 'div')
  add('ending-label', c.label, paper)
  const msgBox = add('ending-msgs', '', paper, 'div')
  const msgs = c.message.filter(Boolean).map(text => add('ending-msg', text, msgBox))
  const go = c.button ? add('ending-go', c.button, paper) : null
  const dark = add('ending-black', '', el, 'div')
  const lines = c.lines.filter(([, text]) => text).sort((a, b) => a[0] - b[0])
    .map(([at, text]) => ({ at, node: add('ending-line' + (at >= c.walk ? ' dark' : ''), text) }))
  parent.appendChild(el)
  for (const type of ['pointerdown', 'touchstart', 'contextmenu']) el.addEventListener(type, (e) => e.preventDefault(), { passive: false })

  // While it covers the window, the strip around the page goes dark too
  const pageDark = (on) => {
    if (parent !== document.body) return
    document.documentElement.style.background = on ? '#000' : ''
    document.body.style.background = on ? '#000' : ''
  }

  let W = 0, H = 0
  function size() {
    W = el.clientWidth; H = el.clientHeight
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    el.style.fontSize = (big ? H / 30 : clamp(W / 23, 13, 17)) + 'px'
    cv.width = Math.max(1, W * dpr); cv.height = Math.max(1, H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  window.addEventListener('resize', size)
  size()

  const walk = createWalk()
  const total = endingLength(c)
  const last = Math.max(c.walk, ...lines.map(l => l.at + LINE_STAYS + FADE))
  const t0 = performance.now()
  let stopped = false, pressed = false, musicTried = -1e9

  function finish() {                        // nothing left but black
    paper.classList.remove('on')
    for (const l of lines) l.node.classList.remove('on')
    dark.style.opacity = 1
    music?.pause()
    pageDark(true)
  }

  function frame(now) {
    if (stopped) return
    const t = (now - t0) / 1000, w = t - c.before - c.stand
    if (w > last) return finish()
    requestAnimationFrame(frame)

    // 1. the words on paper; the button presses itself
    const lead = go ? Math.min(2.6, c.before * 0.35) : 1
    msgs.forEach((p, i) => p.classList.toggle('on', t > 0.5 + i * (c.before - lead - 0.5) / Math.max(1, msgs.length)))
    if (go) {
      go.classList.toggle('on', t > c.before - lead)
      if (t > c.before - 0.45 && !pressed) {
        pressed = true
        go.classList.add('pressed')
        if (buzz) try { navigator.vibrate?.(60) } catch { /* not allowed */ }
      }
    }
    paper.classList.toggle('on', t < c.before)

    // 2. in through the doorway, and the light dies
    const k = clamp(w / c.walk, 0, 1)
    const v = Math.max(0, w), ramp = 1.2
    const s = c.speed * (v < ramp ? v * v / (2 * ramp) : v - ramp / 2)
    const gone = seg(k, 0.9, 1)
    if (k < 1) walk.draw(ctx, W, H, { s, reach: 5.5 - 4.7 * ease(seg(k, c.dims, 1)), lamp: 1 - ease(seg(k, 0.8, 1)), step: big ? 3 : 2 })
    dark.style.opacity = gone
    if (w > 0 && walk.indoors(s) > 0.9) pageDark(true)

    // 3. the words, going out with the light; the last ones in the dark
    lines.forEach((l, i) => {
      const inDark = l.at >= c.walk
      const next = lines[i + 1]
      const off = Math.min(l.at + LINE_STAYS, next ? next.at - FADE * 0.6 : Infinity, inDark ? Infinity : c.walk - 0.5)
      l.node.classList.toggle('on', w >= l.at && w < off)
      // (pale as soon as the dark doorway is behind them)
      if (!inDark) l.node.style.color = wordColour(Math.max(seg(s, 1, 1.45), gone))
    })

    // the music goes out with the light
    if (music) {
      if (t < total + 0.4) {
        if (music.paused && now - musicTried > 1000) { musicTried = now; try { music.play()?.catch(() => {}) } catch { /* no sound */ } }
        try { music.volume = 1 - seg(t, total - 2.5, total + 0.4) } catch { /* iPhones ignore it */ }
      } else if (!music.paused) music.pause()
    }
  }

  if (black) finish()
  else {
    if (music) try { music.currentTime = 0; music.volume = 1 } catch { /* not loaded yet */ }
    requestAnimationFrame(frame)
  }

  return {
    stop() {
      if (stopped) return
      stopped = true
      window.removeEventListener('resize', size)
      music?.pause()
      pageDark(false)
      el.remove()
    },
  }
}
