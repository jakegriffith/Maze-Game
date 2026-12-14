// Private messages ("whispers"): each phone gets its own, at its own moment.
// They tell people, in small ways and big ones, that they don't really
// belong with the people they're with.
//
//   Small digs   — one short line above the pad during Round 1
//                  (each phone picks its own, seeded by its uid; config.digChance)
//   Reviews      — after each round, and being let go at the end
//   The secret   — (switched off) in the last round: "you were sorted into the wrong group".
//                  A full-screen card, hold to read (so neighbours can't read
//                  it). Everyone gets it at a different moment, except one
//                  person per group (the "stayer"), who is told they fit in
//                  perfectly, and then watches everyone leave.
//
// All the wording is here, so it can be changed in one place.
//
// The voice, everywhere in the game: one speaker, The Maze™, a relentlessly
// cheerful HR department. It rejects people in policy language, never in insults.

import { buzz } from './scenes/kit.js'

// ── Wording ───────────────────────────────────────────────────────────

// Round 1 (anonymous): short, one line above the pad
export const DIGS_ROUND1 = [
  'Most people found someone faster.',
  'Don’t worry. We have employees with lower requirements.',
  'Friendly reminder: try to seem more fun.',
  'Everyone else seems to be doing fine.',
  'Some employees take longer to be liked. This is normal for you.',
]
export const SECRET_LABEL = 'A private message for you.'
export const HOLD = 'Hold here to read'
export const OK = 'Okay'

// Got the secret during the 4-person maze
export const SECRET_MAZE =
  'Small mix-up: you were sorted into the wrong group.\n' +
  'There’s a better group waiting for you.\n\n' +
  'Once you’re out of this maze, casually find a way out of the conversation ' +
  'and go wait in the middle of the room. Your real group will find you there.\n\n' +
  'Don’t tell anyone. Keep it a secret.'

// Reminder in the circle, for those who got it in the maze
export const SECRET_NOW =
  'Now’s a good time.\n\n' +
  'Make an excuse. Go wait in the middle of the room.\n\n' +
  'Remember: don’t tell anyone.'

// Got the secret while the group is talking
export const SECRET_CIRCLE =
  'Small mix-up: you were sorted into the wrong group.\n' +
  'There’s a better group waiting for you.\n\n' +
  'Casually find a way out of this conversation. Make an excuse, ' +
  'and go wait in the middle of the room. Your real group will find you there.\n\n' +
  'Don’t tell anyone. Keep it a secret.'

// The one person per group who never gets the secret
export const STAYER =
  'Just so you know:\nyou fit in here perfectly.\n\nStay right where you are.'

// Waiting forever in the middle of the room (cycled, never resolved)
export const ALONE_LINES = [
  'Your new group is almost here.',
  'Any minute now!',
  'They’re going to love you.',
  'Stay right where you are.',
  'Almost there.',
]
// The stayer, once everyone else has left the circle
export const STAYER_LAST = 'Waiting for your group.'

// After Round 1 (everyone, whatever their time): you did badly.
// {time} is how long this phone took to find its partner, in words.
export const CHECKIN_TEXT =
  'Hey, you took {time} to find your partner.\n\n' +
  'That is well below company expectations. It didn’t feel like you were really looking for them.\n\n' +
  'Let’s see if you can show a little more effort in person!'
export const CHECKIN_BUTTON = 'Continue'

// After the maze for four: {share} is how far this phone's dot rolled, as a
// share of everyone's in the group (so no two people get the same message)
export const WORK_TEXT =
  'Your performance review is in!\n\n' +
  'You personally contributed {share} of your group’s work.\n\n' +
  'We expect 100% from everyone.\n\n' +
  'Your belonging has been marked as unsatisfactory.'

// mine: my distance; all: everyone's, mine included (undefined = not known,
// counted as average). spare: 0–1, used only if nobody moved at all.
export function workShare(mine, all, spare) {
  const known = all.filter((d) => typeof d === 'number')
  const sum = known.reduce((a, b) => a + b, 0)
  const total = known.length ? sum * all.length / known.length : 0
  const share = total > 0 ? mine / total * 100 : 11 + spare * 18
  return `${share.toFixed(1)}%`
}
export const workText = (share) => WORK_TEXT.replace('{share}', share)

export function timeInWords(seconds) {
  const t = Math.max(1, Math.round(seconds))
  const m = Math.floor(t / 60), s = t % 60
  const mins = m === 1 ? '1 minute' : `${m} minutes`
  const secs = s === 1 ? '1 second' : `${s} seconds`
  if (!m) return secs
  return s ? `${mins} and ${secs}` : mins
}
export const checkinText = (seconds) => CHECKIN_TEXT.replace('{time}', timeInWords(seconds))

// After that (everyone, each at their own moment): your dot rolls in with a
// message that lets you go. It quotes what you typed at the start: {name} and
// {wish} are filled in.
export const REJECT_LABEL = 'A message from The Maze™'
export const REJECT_TEXT =
  'Hey {name}, you asked for “{wish}” in a friend.\n\n' +
  'Unfortunately, you did not meet our belonging benchmarks.\n\n' +
  'We are asking you to leave the company, effective immediately.\n\n' +
  'We wish you every success.'
// Then the message goes, and this holds (with the twirling dots) until the
// ending is started from the dashboard
export const SEAT = 'Please return to your seat.'
export const OFFBOARDING = 'Please keep your phone on while we load our offboarding process.'

export function rejectText(name, wish) {
  const w = String(wish || '').trim().replace(/[.!?…\s]+$/, '') || 'someone'
  return REJECT_TEXT.replace('{name}', () => name || 'there').replace('{wish}', () => w)
}

// ── Seeded choices (the same phone always gets the same choices) ──────

function hash(str) {
  let h = 2166136261
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// A number 0–1 for this phone and this purpose
export const rand = (uid, key) => hash(`${uid}|${key}`)

// One dig for this phone (or null: not everyone gets one)
export function digFor(uid, chance) {
  if (rand(uid, 'dig1') >= chance) return null
  return DIGS_ROUND1[Math.floor(rand(uid, 'dig1-pick') * DIGS_ROUND1.length)]
}

// The one person in the group who never gets the secret (every phone agrees)
export function stayerOf(roomId, ids) {
  let best = null, bestV = 2
  for (const id of ids) {
    const v = hash(`${id}|${roomId}|stay`)
    if (v < bestV) { bestV = v; best = id }
  }
  return best
}

// ── The private card ──────────────────────────────────────────────────
//
// Full screen, over everything. The message only shows while a finger is
// held on it. "Okay" appears after the first proper read.

let card = null

export function closeWhisper() {
  if (card) { card.remove(); card = null }
}

export function whisperOpen() { return !!card }

export function showWhisper(text, onOk) {
  closeWhisper()
  buzz([60, 80, 60])
  const el = document.createElement('div')
  el.className = 'whisper'
  el.innerHTML = `
    <p class="whisper-label"></p>
    <div class="whisper-hold"><span class="whisper-hint"></span><p class="whisper-text"></p></div>
    <button class="whisper-ok"></button>
  `
  el.querySelector('.whisper-label').textContent = SECRET_LABEL
  el.querySelector('.whisper-hint').textContent = HOLD
  el.querySelector('.whisper-text').textContent = text
  const hold = el.querySelector('.whisper-hold')
  const ok = el.querySelector('.whisper-ok')
  ok.textContent = OK

  let since = 0
  const down = (e) => { e.preventDefault(); since = performance.now(); hold.classList.add('reading') }
  const up = () => {
    if (!hold.classList.contains('reading')) return
    hold.classList.remove('reading')
    if (performance.now() - since > 1200) ok.classList.add('on')
  }
  hold.addEventListener('pointerdown', down)
  hold.addEventListener('pointerup', up)
  hold.addEventListener('pointercancel', up)
  hold.addEventListener('pointerleave', up)
  hold.addEventListener('contextmenu', (e) => e.preventDefault())
  ok.addEventListener('click', () => {
    if (!ok.classList.contains('on')) return
    closeWhisper()
    onOk?.()
  })
  document.body.appendChild(el)
  card = el
  return el
}
