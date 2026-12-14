// After Round 1: you know your partner's name; now find them in the room.
// onFound() when the player says they're together.
// (Both partners press it; main.js waits for the other.)

import { joinNames } from '../scenes/kit.js'

const SEEK_TITLE  = (name) => `Call out ${name}’s name.`
const SEEK_BODY   = 'Find them in the room and sit next to them.'
const SEEK_BUTTON = 'I found my partner'
const SEEK_NUDGE  = (name) => `${name} says they’ve found you.\nPlease confirm.`
export const SEEK_WAIT = (names) => `Waiting for ${joinNames(names)} to confirm.`

export function mountSeek(container, names, onFound) {
  container.innerHTML = `
    <div class="screen-inner">
      <p class="screen-label"></p>
      <p class="screen-body"></p>
      <p class="screen-note seek-nudge" style="white-space: pre-line"></p>
      <button></button>
    </div>
  `
  container.querySelector('.screen-label').textContent = SEEK_TITLE(joinNames(names) || 'your partner')
  container.querySelector('.screen-body').textContent = SEEK_BODY
  const btn = container.querySelector('button')
  btn.textContent = SEEK_BUTTON
  btn.addEventListener('click', onFound, { once: true })
  // your partner has already pressed it
  return { nudge: (name) => { container.querySelector('.seek-nudge').textContent = SEEK_NUDGE(name) } }
}
