// When something drops out: a sheet over whatever is on the phone, with the
// same four twirling dots as the offboarding screen. Whatever is underneath
// carries on, so when the connection comes back it's all still there.
//
//   lost   — this phone has no connection (comes first if both are true)
//   away   — your partner's phone has dropped; we're giving them a moment

const LOST = ['We seem to have lost you.', 'Stay right there. We’re reconnecting you.']
const LOST_LONG = 'Stay right there. We’re reconnecting you.\n\nPlease check your Wi-Fi or cell signal.'
const AWAY = (name) => [`${name} has stepped away.`, 'We’re giving them a moment to come back.']
const LONG_AFTER = 15            // seconds before suggesting they check their signal

let el = null
let lost = false
let away = null                  // their name
let longTimer = null

function draw(long = false) {
  const words = lost ? LOST : away ? AWAY(away) : null
  if (!words) { el?.classList.remove('on'); return }
  if (!el) {
    el = document.createElement('div')
    el.className = 'holding'
    el.setAttribute('role', 'status')
    el.innerHTML = '<div class="holding-dots"><i></i><i></i><i></i><i></i></div><p class="holding-title"></p><p class="holding-note"></p>'
    document.body.appendChild(el)
    void el.offsetWidth          // so it fades in the first time too
  }
  el.querySelector('.holding-title').textContent = words[0]
  el.querySelector('.holding-note').textContent = lost && long ? LOST_LONG : words[1]
  el.classList.add('on')
}

export function setLost(on) {
  if (on === lost) return
  lost = on
  clearTimeout(longTimer)
  if (on) longTimer = setTimeout(() => draw(true), LONG_AFTER * 1000)
  draw()
}

// name, or null when they're back (or we've stopped waiting)
export function setAway(name) {
  if ((name || null) === away) return
  away = name || null
  draw()
}
