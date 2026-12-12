// Private messages ("whispers"): each phone gets its own, at its own moment.
// They tell people, in small ways and big ones, that they don't really
// belong with the people they're with.
//
//   Small digs   — one short line above the pad during Rounds 1 and 2
//                  (each phone picks its own, seeded by its uid; config.digChance)
//   The secret   — Round 3 onward: "you were sorted into the wrong group".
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
  'Don’t worry. We have participants with lower requirements.',
  'Friendly reminder: try to seem more fun.',
  'Everyone else seems to be doing fine.',
  'Some participants take longer to be liked. This is normal for you.',
]
// Round 2 (named): {name} is your partner
export const DIGS_ROUND2 = [
  'Our records suggest you could do better than {name}.',
  '{name} tested as average. We thought you should know.',
  'Feedback from {name}: you’re a bit much.',
  '{name} requested someone else first.',
  '{name} has asked about other options.',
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

// After Round 1 (everyone, whatever their time): a concerned check-in.
// {time} is how long this phone took to find its partner, in words.
export const CHECKIN_TEXT =
  'Hey, you took {time} to find your friend.\n\n' +
  'Just checking in to make sure you’re okay?\n\n' +
  'It took you so long it didn’t feel like you’re really looking for them.\n\n' +
  'Let’s see if we can increase that effort next time!!!'
export const CHECKIN_BUTTON = 'Continue'

// After Round 2 (everyone, still in the pair)
export const CHECKIN2_TEXT =
  'Hey, just checking in!\n\n' +
  'You’ve only met 40% of our social connection standards.\n\n' +
  'Is there any particular reason you’re experiencing repeated difficulties?\n\n' +
  'If you don’t improve in this next round, you may lose your friendship benefits.'

export function timeInWords(seconds) {
  const t = Math.max(1, Math.round(seconds))
  const m = Math.floor(t / 60), s = t % 60
  const mins = m === 1 ? '1 minute' : `${m} minutes`
  const secs = s === 1 ? '1 second' : `${s} seconds`
  if (!m) return secs
  return s ? `${mins} and ${secs}` : mins
}
export const checkinText = (seconds) => CHECKIN_TEXT.replace('{time}', timeInWords(seconds))

// The ending (after Round 3, everyone): your dot rolls in with a message
// that quotes what you typed at the start. {name} and {wish} are filled in.
export const REJECT_LABEL = 'A message from The Maze™'
export const REJECT_TEXT =
  'Hey {name}, you asked for “{wish}” in a friend, but you didn’t meet the ' +
  'eligibility criteria for peer connection here at The Maze™.\n\n' +
  'We’ve decided you’re not quite ready for a friend this time.\n\n' +
  'Please stay where you are while we process your results.\n\n' +
  'We look forward to your improved performance.'
// Under it, changing now and then, until backstage moves everyone on
export const RESULTS_LINES = [
  'Processing your results…',
  'Thank you for your patience.',
  'Your results are important to us.',
  'Please remain where you are.',
  'Someone will be with you shortly.',
]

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

// One dig for this phone and round (or null: not everyone gets one)
export function digFor(uid, round, name, chance) {
  if (rand(uid, `dig${round}`) >= chance) return null
  const list = round === 1 ? DIGS_ROUND1 : DIGS_ROUND2
  const line = list[Math.floor(rand(uid, `dig${round}-pick`) * list.length)]
  return line.replace('{name}', () => name || 'them')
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
