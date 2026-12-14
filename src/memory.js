// What this phone remembers, so a reload (or a closed tab, scanned again)
// puts you back where you were instead of at the beginning. Only good for the
// session it was written in: a Reset (new epoch) makes it worthless.

const KEY = 'maze-me'
const MAX_AGE = 6 * 3600 * 1000

export function remember(me) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...me, at: Date.now() })) } catch { /* private mode: no memory */ }
}
export function forget() {
  try { localStorage.removeItem(KEY) } catch { /* nothing to forget */ }
}
export function recall() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || 'null')
    return m && m.uid && m.name && m.epoch && Date.now() - m.at < MAX_AGE ? m : null
  } catch { return null }
}
