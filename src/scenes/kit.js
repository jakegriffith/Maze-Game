// Phone scenes: full-screen animated moments between the rounds
// (the dot being born, meeting your partner, the colour blooming, …).
//
// One scene plays at a time, on #screen-scene: a canvas drawn every frame,
// with a layer of words and buttons on top that fade in and out.
// Scenes only draw; the game's logic (main.js) decides when they start and
// what happens when a button is tapped.

import { showScreen } from '../router.js'

// ── Timing helpers (t in seconds) ─────────────────────────────────────
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1)        // 0 before a, 1 after b
export const io = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2   // ease in and out
export const inC = (x) => x * x * x
export const outC = (x) => 1 - Math.pow(1 - x, 3)
export const outBack = (x) => { const c = 1.9; return x <= 0 ? 0 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2) }
export const hump = (t, a, b) => Math.sin(Math.PI * seg(t, a, b))       // 0 → 1 → 0 between a and b
export const lerp = (a, b, k) => a + (b - a) * k

export const PAPER = '#f5f0e8'
export const INK = '#111111'

// A short buzz (phones that allow it); never throws
export function buzz(pattern) {
  try { navigator.vibrate?.(pattern) } catch { /* not allowed yet */ }
}

let current = null

// The scene playing now (or null)
export function currentScene() {
  return current && !current.stopped ? current : null
}

// Start a new scene (stopping the one before).
//   draw(t, dt)  — called every frame; t = seconds since the scene began
//   layout(W, H) — optional: place the words after a resize
// Returns the scene: { ctx, W, H, t, word(), button(), show(), on(), stop(), onStop() }
export function startScene({ kind = '', dark = false } = {}) {
  if (current) current.stop()
  const el = document.getElementById('screen-scene')
  el.innerHTML = '<canvas></canvas><div class="scene-words"></div>'
  el.classList.toggle('scene-dark', dark)
  const cv = el.querySelector('canvas')
  const words = el.querySelector('.scene-words')
  const ctx = cv.getContext('2d')

  const s = {
    kind,
    ctx,
    W: 0,
    H: 0,
    t: 0,
    stopped: false,
    draw: null,
    layout: null,
    data: {},
    stops: [],
    t0: performance.now(),

    // A line of words, placed by its top (px). Starts hidden; show() fades it in.
    word(text = '', cls = 'sw-line') {
      const p = document.createElement('p')
      p.className = `sw ${cls}`
      p.textContent = text
      words.appendChild(p)
      return p
    },
    // A button (hidden until shown)
    button(text, onClick, cls = 'sw-button') {
      const b = document.createElement('button')
      b.className = `sw ${cls}`
      b.textContent = text
      b.addEventListener('click', (e) => { if (b.classList.contains('on')) onClick(e) })
      words.appendChild(b)
      return b
    },
    // Any block of HTML (hidden until shown)
    block(html, cls = 'sw-block') {
      const d = document.createElement('div')
      d.className = `sw ${cls}`
      d.innerHTML = html
      words.appendChild(d)
      return d
    },
    show(node, on = true) { node.classList.toggle('on', !!on) },
    // Run fn once, the first time t passes `at`
    once(key, at, fn) {
      if (s.t > at && !s.data['once:' + key]) { s.data['once:' + key] = true; fn() }
    },
    onStop(fn) { s.stops.push(fn) },
    stop() {
      if (s.stopped) return
      s.stopped = true
      for (const fn of s.stops) { try { fn() } catch (err) { console.error(err) } }
      if (current === s) current = null
    },
  }

  function size() {
    const dpr = window.devicePixelRatio || 1
    s.W = window.innerWidth
    s.H = window.innerHeight
    cv.width = s.W * dpr
    cv.height = s.H * dpr
    cv.style.width = s.W + 'px'
    cv.style.height = s.H + 'px'
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (s.layout) { try { s.layout(s.W, s.H) } catch (err) { console.error(err) } }
  }
  window.addEventListener('resize', size)
  s.onStop(() => window.removeEventListener('resize', size))
  s.resize = size

  let last = performance.now()
  function frame(now) {
    if (s.stopped) return
    // Another screen took over: this scene is finished
    if (!el.classList.contains('visible')) { s.stop(); return }
    requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    s.t = (now - s.t0) / 1000
    if (!s.draw) return
    try { s.draw(s.t, dt) } catch (err) { console.error(err) }
  }

  current = s
  showScreen('scene')
  size()
  requestAnimationFrame(frame)
  return s
}

// A filled dot, squashed from its bottom (as if resting on the floor)
export function squashDot(ctx, x, y, r, sx = 1, sy = 1, fill = INK) {
  ctx.save()
  ctx.translate(x, y + r)
  ctx.scale(sx, sy)
  ctx.beginPath()
  ctx.arc(0, -r, Math.max(0, r), 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
}

// A dot in one of three looks: 'fill', 'ring' (someone you've met but who
// isn't your partner) or 'me' (filled, with a thin outer ring)
export function lookDot(ctx, x, y, r, colour, kind = 'fill', alpha = 1, bg = PAPER) {
  if (alpha <= 0 || r <= 0) return
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  if (kind === 'ring') {
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = colour
    ctx.lineWidth = Math.max(1.5, r * 0.14)
    ctx.stroke()
  } else {
    ctx.fillStyle = colour
    ctx.fill()
  }
  if (kind === 'me') {
    ctx.beginPath()
    ctx.arc(x, y, r + 3, 0, Math.PI * 2)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

// A small name under a dot
export function nameAt(ctx, text, x, y, alpha = 1, colour = INK) {
  if (alpha <= 0 || !text) return
  ctx.globalAlpha = alpha
  ctx.fillStyle = colour
  ctx.font = '16px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText(text, x, y)
  ctx.globalAlpha = 1
}

// "Sam", "Sam and Noor", "Sam, Noor and Leo"
export function joinNames(names) {
  if (names.length <= 1) return names[0] || ''
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]
}

// Maze walls as segments [x0, y0, x1, y1] in cells, from the game's maze
// ([row][col].walls = [top, right, bottom, left])
export function wallSegments(maze) {
  const out = []
  const rows = maze.length
  const cols = maze[0].length
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [top, right, bottom, left] = maze[r][c].walls
      if (top) out.push([c, r, c + 1, r])
      if (left) out.push([c, r, c, r + 1])
      if (c === cols - 1 && right) out.push([c + 1, r, c + 1, r + 1])
      if (r === rows - 1 && bottom) out.push([c, r + 1, c + 1, r + 1])
    }
  }
  return out
}
