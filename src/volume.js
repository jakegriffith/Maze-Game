// The volume slider, bottom right of the projector page and the dashboard.
//
//   const volume = createVolume({ autoHide, onChange, send })
//   volume.gain()        what to multiply a sound's own volume by (0–1)
//   volume.follow(v)     the level was changed on the other page
//   volume.needClick(on) the browser won't play sound until this page is clicked
//
// The slider's level (0–1) is kept in this browser, and shared between the two
// pages through /lobby/projector/volume. All the sound comes out of the projector
// page; on the dashboard this is a remote control.

const KEY = 'maze-volume'
const HIDE_AFTER = 3000          // projector: gone this long after the mouse stops (ms)
const SEND_EVERY = 100           // while sliding, tell the other page this often (ms)
const CLICK_FOR_SOUND = 'Click for sound'

// Ears hear loudness unevenly: squared, each bit of the slide sounds like an even step
const toGain = (level) => level * level

const CSS = `
.vol { position: fixed; right: 20px; bottom: 20px; z-index: 1001; display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
  font: 15px Georgia, 'Times New Roman', serif; color: #111; pointer-events: none; -webkit-user-select: none; user-select: none; }
.vol-bar, .vol-hint { background: #f5f0e8; border: 1px solid #111; }
.vol-bar { display: flex; align-items: center; gap: 10px; padding: 6px 14px 6px 8px; pointer-events: auto; transition: opacity 0.3s ease; }
.vol-hint { padding: 8px 14px; pointer-events: auto; cursor: pointer; }
.vol-hint[hidden] { display: none; }
.vol.hidden .vol-bar { opacity: 0; pointer-events: none; }
.vol-mute { width: 32px; height: 32px; padding: 4px; border: 0; background: none; color: inherit; cursor: pointer; }
.vol-mute svg { display: block; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; }
.vol-num { width: 2.8em; text-align: right; font-variant-numeric: lining-nums tabular-nums; }
.vol input { -webkit-appearance: none; appearance: none; width: 160px; height: 32px; margin: 0; padding: 0; border: 0; background: transparent; cursor: pointer; touch-action: none; }
.vol input::-webkit-slider-runnable-track { height: 1px; background: #111; }
.vol input::-moz-range-track { height: 1px; background: #111; }
.vol input::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; margin-top: -10px; border: 0; border-radius: 50%; background: #111; }
.vol input::-moz-range-thumb { width: 20px; height: 20px; border: 0; border-radius: 50%; background: #111; }
html.vol-still, html.vol-still * { cursor: none !important; }
`
const SPEAKER = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>'
const ICON = {
  off: SPEAKER + '<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  low: SPEAKER + '<path d="M15 9.5q2 2.5 0 5"/>',
  high: SPEAKER + '<path d="M15 9.5q2 2.5 0 5M17.8 7q4 5 0 10"/>',
}

const valid = (v) => typeof v === 'number' && v >= 0 && v <= 1
function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (valid(s?.level)) return { level: s.level, before: valid(s.before) && s.before > 0 ? s.before : 1 }
  } catch { /* nothing saved */ }
  return { level: 1, before: 1 }
}

export function createVolume({ autoHide = false, onChange = () => {}, send = () => {} } = {}) {
  let { level, before } = read()       // before = the last level that wasn't silence (for unmuting)
  let touched = -1e9                   // when the slider was last moved here
  let dragging = false
  let sendTimer = null

  const style = document.createElement('style')
  style.textContent = CSS
  document.head.appendChild(style)
  const el = document.createElement('div')
  el.className = 'vol' + (autoHide ? ' hidden' : '')
  el.innerHTML = `<div class="vol-hint" hidden>${CLICK_FOR_SOUND}</div>
    <div class="vol-bar">
      <button class="vol-mute" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></button>
      <input type="range" min="0" max="100" step="1" aria-label="Volume">
      <span class="vol-num"></span>
    </div>`
  document.body.appendChild(el)
  const hint = el.querySelector('.vol-hint'), mute = el.querySelector('.vol-mute')
  const icon = el.querySelector('svg'), slider = el.querySelector('input'), num = el.querySelector('.vol-num')

  function show() {
    const pct = Math.round(level * 100)
    if (+slider.value !== pct) slider.value = pct
    num.textContent = pct + '%'
    icon.innerHTML = pct === 0 ? ICON.off : pct < 50 ? ICON.low : ICON.high
    mute.title = pct === 0 ? 'Sound back on' : 'Mute'
    mute.setAttribute('aria-label', mute.title)
  }
  function set(v) {
    level = v
    if (v > 0) before = v
    try { localStorage.setItem(KEY, JSON.stringify({ level, before })) } catch { /* private window */ }
    show()
    onChange()
  }
  function setHere(v) {                // moved on this page: tell the other one
    touched = performance.now()
    set(v)
    sendTimer ??= setTimeout(() => { sendTimer = null; send(level) }, SEND_EVERY)
  }

  slider.addEventListener('input', () => setHere(slider.value / 100))
  mute.addEventListener('click', () => { setHere(level > 0 ? 0 : before); mute.blur() })
  slider.addEventListener('pointerdown', () => { dragging = true })
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, () => { if (dragging) { dragging = false; slider.blur(); wake() } })
  }
  // arrows and space here are for the slider, not for the film
  el.addEventListener('keydown', (e) => { e.stopPropagation(); wake() })
  el.addEventListener('focusin', () => wake())

  // Projector: out of the way (mouse pointer too) unless the mouse is moving
  let hideTimer = null, at = ''
  function wake() {
    if (!autoHide) return
    el.classList.remove('hidden')
    document.documentElement.classList.remove('vol-still')
    clearTimeout(hideTimer)
    hideTimer = setTimeout(() => {
      if (dragging) return wake()
      if (el.contains(document.activeElement)) document.activeElement.blur()
      el.classList.add('hidden')
      document.documentElement.classList.add('vol-still')
    }, HIDE_AFTER)
  }
  if (autoHide) {
    window.addEventListener('pointermove', (e) => {
      const now = `${e.screenX},${e.screenY}`     // browsers also send "moves" when the page changes under a still mouse
      if (now !== at) { at = now; wake() }
    })
    window.addEventListener('pointerdown', wake)
  }

  show()
  return {
    gain: () => toGain(level),
    get level() { return level },
    get touched() { return touched > 0 },
    follow(v) {
      if (!valid(v) || v === level || dragging || sendTimer || performance.now() - touched < 500) return
      set(v)
    },
    needClick(on) { if (hint.hidden === on) hint.hidden = !on },
  }
}
