// The ending: you've been let go, and you walk out into the maze of life.
//
// Words on paper, a button that presses itself, then you're walked through the
// dark doorway and round one corner while the light dies. Then the corridor
// opens out: its lines slide onto the edges of the stone walls in
// images/red-moon.jpg, the red moon comes up, and the stone fills in. The words
// go, and the picture holds until Reset. The next group begins with exactly
// this picture, so it never moves; only the moon's glow breathes, very faintly.
//
// The same thing plays on every phone and on the projector, and in
// demo/endings.html (version A), so what you see there is what the game does.
// It covers whatever was on the screen. The walls are drawn by darkwalk.js.

import { createWalk } from './darkwalk.js'

// ── Words and timing (all in seconds) ─────────────────────────────────
//   before   words on paper (the button presses itself at the end)
//   stand    standing in front of the doorway
//   walk     from the first step until you stop in the corridor
//   dims     how far through the walk the light starts to die (0–1)
//   open     the corridor becoming the stone maze
//   lines    [seconds after the first step, words, how long they stay]
export const ENDING = {
  before: 6.5, stand: 0.8, walk: 6.6, dims: 0.25, open: 6, music: true,
  label: 'A message from The Maze™',
  message: ['Your time with the company has ended.', 'Thank you for your participation.'],
  button: 'Exit the program',
  lines: [[8.8, 'Welcome to the maze of life.', 3.3]],
}
const LINE_STAYS = 3.2           // a line with no length of its own
const FADE = 0.9
const STOP_AT = 7.225            // where you stop: just past the corner, looking straight ahead (blocks)
const GLOW = { low: 0.05, high: 0.22, seconds: 7 }   // the moon's breathing

export const endingLength = (c) => c.before + c.stand + c.walk + c.open

// ── The picture ───────────────────────────────────────────────────────

const PIC = { src: new URL('../images/red-moon.jpg', import.meta.url).href, w: 1600, h: 902, moon: [805, 77, 41] }
const picture = new Image()      // fetched as soon as the page opens, so it's ready
picture.src = PIC.src

// The edges of its walls (px in the picture), and which line of the corridor
// each one grows out of: A = left wall, B = the wall ahead, C = right wall;
// top, bottom, or the upright between two walls.
const EDGES = [
  ['Atop', [60, 0], [105, 45], [160, 95], [205, 150], [245, 200], [281, 240]],
  ['AB', [281, 240], [272, 500], [258, 700], [250, 902]],
  ['Atop', [272, 497], [370, 503], [490, 478], [600, 452], [670, 443]],
  ['Atop', [275, 425], [420, 430], [560, 438], [670, 443]],
  ['AB', [375, 505], [375, 902]],
  ['AB', [670, 443], [677, 660]],
  ['Abottom', [420, 902], [500, 800], [600, 730], [677, 660]],
  ['Ctop', [1005, 493], [1110, 465], [1220, 437], [1330, 402], [1440, 368], [1540, 348], [1600, 345]],
  ['BC', [1005, 493], [1002, 780]],
  ['Cbottom', [1002, 780], [1060, 830], [1140, 902]],
  ['Ctop', [848, 455], [930, 460], [1005, 470], [1060, 474]],
  ['Btop', [848, 455], [860, 440], [950, 433], [1060, 422], [1148, 413]],
  ['BC', [848, 455], [845, 640]],
  ['Cbottom', [845, 640], [920, 710], [1002, 780]],
  ['Btop', [276, 352], [1600, 352]],
  ['Btop', [603, 414], [700, 414], [790, 408], [833, 404]],
  ['Btop', [400, 418], [540, 405], [690, 395]],
  ['Btop', [965, 399], [1050, 405], [1148, 413]],
  ['Btop', [965, 399], [1080, 388], [1195, 380]],
  ['Btop', [805, 373], [825, 385], [855, 389]],
]
const N = 24                     // points along each line while it slides
const EVEN = EDGES.map(([from, ...p]) => {          // the same edges, as N evenly spaced points
  const at = [0]
  for (let i = 1; i < p.length; i++) at[i] = at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
  const pts = []
  for (let n = 0, i = 1; n < N; n++) {
    const d = at[at.length - 1] * n / (N - 1)
    while (i < p.length - 1 && at[i] < d) i++
    const k = (d - at[i - 1]) / (at[i] - at[i - 1])
    pts.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k])
  }
  return { from, pts }
})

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
.ending-pic { position: absolute; max-width: none; opacity: 0; pointer-events: none; }
.ending-glow { position: absolute; border-radius: 50%; opacity: 0; pointer-events: none; mix-blend-mode: screen;
  background: radial-gradient(circle, rgba(255, 40, 30, 0.9) 0%, rgba(230, 25, 20, 0.5) 22%, rgba(190, 10, 14, 0.18) 45%, rgba(160, 0, 10, 0) 70%); }
.ending-glow.on { animation: ending-breathe ${GLOW.seconds}s ease-in-out infinite; }
@keyframes ending-breathe { 0%, 100% { opacity: ${GLOW.low} } 50% { opacity: ${GLOW.high} } }
.ending-line { position: absolute; left: 1.5em; right: 1.5em; top: 27%; text-align: center; font-size: 1.7em; line-height: 1.35; text-wrap: balance; color: rgb(226, 220, 208); opacity: 0; transition: opacity ${FADE}s ease; }
.ending-line.on { opacity: 1; }
`

// Play it inside `parent` (the whole window if parent is document.body).
//   big     true on the projector (words and walls sized for a wide screen)
//   music   an Audio element, or null for silence (the phones are silent)
//   volume  how loud the music may be right now, 0–1 (the projector's slider)
//   late    true = skip to the end: the picture straight away
//   buzz    short vibration when the button presses itself
// Returns { stop() }, which takes it off the screen again. Until then the
// picture stays up for good. (If it couldn't be fetched: black.)
export function playEnding(parent, { settings = ENDING, big = false, music = null, volume = () => 1, late = false, buzz = false } = {}) {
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
  // the whole picture, and the same picture showing only the moon (it comes up first)
  const pics = [0, 1].map(() => {
    const i = add('ending-pic', '', el, 'img')
    i.alt = ''; i.draggable = false; i.src = PIC.src
    i.onerror = () => { i.style.display = 'none' }
    return i
  })
  const [stone, moon] = pics
  const glow = add('ending-glow', '', el, 'div')
  const paper = add('ending-paper on', '', el, 'div')
  add('ending-label', c.label, paper)
  const msgBox = add('ending-msgs', '', paper, 'div')
  const msgs = c.message.filter(Boolean).map(text => add('ending-msg', text, msgBox))
  const go = c.button ? add('ending-go', c.button, paper) : null
  const lines = c.lines.filter(([, text]) => text).sort((a, b) => a[0] - b[0])
    .map(([at, text, stays = LINE_STAYS]) => ({ at, stays, node: add('ending-line', text) }))
  parent.appendChild(el)
  for (const type of ['pointerdown', 'touchstart', 'contextmenu']) el.addEventListener(type, (e) => e.preventDefault(), { passive: false })

  // While it covers the window, the strip around the page goes dark too
  const pageDark = (on) => {
    if (parent !== document.body) return
    document.documentElement.style.background = on ? '#000' : ''
    document.body.style.background = on ? '#000' : ''
  }

  let W = 0, H = 0, P = { x: 0, y: 0, k: 1 }         // P: where the picture sits
  function size() {
    W = el.clientWidth; H = el.clientHeight
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    el.style.fontSize = (big ? H / 30 : clamp(W / 23, 13, 17)) + 'px'
    cv.width = Math.max(1, W * dpr); cv.height = Math.max(1, H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    // it fills the screen, with the moon in the middle where the sides are cut
    // off (a tall phone), and never cut off at the top
    const k = Math.max(W / PIC.w, H / PIC.h), [mx, my, mr] = PIC.moon
    P = { k, x: clamp(W / 2 - mx * k, W - PIC.w * k, 0), y: 0 }
    for (const i of pics) Object.assign(i.style, { left: P.x + 'px', top: P.y + 'px', width: PIC.w * k + 'px', height: PIC.h * k + 'px' })
    const mask = `radial-gradient(circle at ${mx * k}px ${my * k}px, #000 ${mr * 1.05 * k}px, rgba(0,0,0,0.45) ${mr * 1.5 * k}px, transparent ${mr * 5 * k}px)`
    moon.style.webkitMaskImage = mask; moon.style.maskImage = mask
    const g = mr * 4.5 * k
    Object.assign(glow.style, { left: P.x + mx * k - g + 'px', top: P.y + my * k - g + 'px', width: 2 * g + 'px', height: 2 * g + 'px' })
  }
  window.addEventListener('resize', size)
  size()

  const walk = createWalk()
  const total = endingLength(c)
  const t0 = performance.now()
  let stopped = false, finished = false, pressed = false, musicTried = -1e9

  function finish() {                        // nothing left but the picture
    finished = true
    paper.classList.remove('on')
    for (const l of lines) l.node.classList.remove('on')
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
    el.style.background = '#000'
    stone.style.opacity = 1
    moon.style.opacity = 0
    glow.classList.add('on')
    music?.pause()
    pageDark(true)
  }

  // The corridor's lines on their way to the edges in the picture
  function drawLines(k, alpha) {
    if (alpha <= 0) return
    const from = walk.corridor(W, H, { s: STOP_AT, step: big ? 3 : 2 })
    ctx.lineWidth = 1.2 * Math.max(1, H / 812)
    ctx.lineJoin = ctx.lineCap = 'round'
    EVEN.forEach((e, i) => {
      const a = from[e.from]
      if (!a) return
      const m = ease(seg(k, 0.015 * (i % 5), 0.94 + 0.015 * (i % 5)))      // not all in step
      ctx.strokeStyle = `rgba(226, 220, 208, ${alpha})`
      ctx.beginPath()
      e.pts.forEach(([x, y], n) => {
        const f = n / (N - 1)
        const ax = a[0] + (a[2] - a[0]) * f, ay = a[1] + (a[3] - a[1]) * f
        const bx = P.x + x * P.k, by = P.y + y * P.k
        ctx.lineTo(ax + (bx - ax) * m, ay + (by - ay) * m)
      })
      ctx.stroke()
    })
  }

  function frame(now) {
    if (stopped) return
    const t = (now - t0) / 1000, w = t - c.before - c.stand
    if (t > total + 2.5) return finish()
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

    // 2. in through the doorway, round the corner, and the light dies down;
    //    you slow to a stop looking along the corridor
    const k = clamp(w / c.walk, 0, 1)
    const up = 0.16, down = 0.24                       // parts of the walk spent speeding up, slowing down
    const top = 1 / (1 - up / 2 - down / 2)
    const s = STOP_AT * top * (k < up ? k * k / (2 * up) : k < 1 - down ? k - up / 2 : 1 - up / 2 - down / 2 - (1 - k) * (1 - k) / (2 * down))
    const dim = ease(seg(k, c.dims, 1))
    const lamp = 1 - 0.35 * dim

    // 3. the corridor opens out into the stone maze
    const o = clamp((w - c.walk) / c.open, 0, 1)
    const flat = 1 - ease(seg(o, 0, 0.16))             // the drawn walls go, leaving their lines
    if (flat > 0) walk.draw(ctx, W, H, { s, reach: 5.5 - 1.5 * dim, lamp, step: big ? 3 : 2 })
    if (o > 0) {
      ctx.fillStyle = `rgba(3, 3, 5, ${1 - flat})`; ctx.fillRect(0, 0, W, H)
      drawLines(seg(o, 0.04, 0.62), 0.6 * (1 - flat) * (1 - ease(seg(o, 0.6, 0.95))))
    }
    moon.style.opacity = ease(seg(o, 0.22, 0.6)) * (o < 1 ? 1 : 0)
    stone.style.opacity = ease(seg(o, 0.42, 1))
    if (o >= 1) glow.classList.add('on')
    if (w > 0 && walk.indoors(s) > 0.9) { pageDark(true); el.style.background = '#000' }

    // 4. the words, gone before the picture is left on its own
    for (const l of lines) l.node.classList.toggle('on', w >= l.at && w < l.at + l.stays)

    // the music goes out as the picture settles: the next group starts in silence
    if (music) {
      if (t < total + 2) {
        if (music.paused && now - musicTried > 1000) { musicTried = now; try { music.play()?.catch(() => {}) } catch { /* no sound */ } }
        try { music.volume = (1 - seg(t, total - 1.5, total + 2)) * volume() } catch { /* iPhones ignore it */ }
      } else if (!music.paused) music.pause()
    }
  }

  if (late) finish()
  else {
    if (music) try { music.currentTime = 0; music.volume = volume() } catch { /* not loaded yet */ }
    requestAnimationFrame(frame)
  }

  return {
    get finished() { return finished },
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
