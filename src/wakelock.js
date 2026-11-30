// Keep the phone's screen from dimming and locking while the game is open,
// waiting screens included (Screen Wake Lock API).
//
// Asked for after the player's first tap or key press (entering a name
// counts), and asked for again whenever the page comes back into view (the
// phone lets go of it when the page is hidden). Phones that don't support it
// carry on as normal.

let lock = null
let wanted = false

async function request() {
  if (!wanted || lock || document.visibilityState !== 'visible') return
  try {
    if (!('wakeLock' in navigator)) return
    lock = await navigator.wakeLock.request('screen')
    lock.addEventListener('release', () => { lock = null })
  } catch {
    lock = null   // not allowed right now, or not supported — fine
  }
}

export function keepScreenOn() {
  const first = () => {
    wanted = true
    request()
    for (const type of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(type, first, true)
  }
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, first, true)
  document.addEventListener('visibilitychange', request)
}
