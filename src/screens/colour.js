// After Round 1: each partner picks a colour, on their own phone. The partner's pick
// isn't shown. Once both have picked, the game decides (rigged: see
// decideColour) and the bloom scene tells each of you how it went.

const COLOUR_TITLE = 'Pick a color together!'
const COLOUR_BODY  = (name) => `Talk it over with ${name}. Then each choose on your own phone.`
const COLOUR_READY = 'This one'

// What each phone is told about the result (shown in the bloom)
export const VERDICT_TAKEN = 'Thank you for your input.\nYour color choices were not approved.\nWe’ve assigned you this one.'
// …if you never got to pick (moved on from the dashboard)
export const VERDICT_GIVEN = 'We’ve chosen a color for you.\nYou’re welcome.'
export const VERDICT_WON   = (name) => `Great choice!\n${name} picked something else. Yours was better.`
export const VERDICT_LOST  = (name) => `Thank you for your input.\n${name}’s was better.`
export const COLOUR_WAIT   = (name) => `Waiting for ${name} to choose.`

import { config } from '../config.js'

// Each partner's own pick stays on their own phone until both have picked
export function mountColour(container, partnerName, onReady, myName = '') {
  container.innerHTML = `
    <div class="screen-inner">
      <div class="pair-dots">
        <div><span class="dot me"></span><span class="who me"></span></div>
        <div><span class="dot"></span><span class="who them"></span></div>
      </div>
      <p class="screen-label"></p>
      <p class="screen-body colour-body"></p>
      <div class="swatches"></div>
      <button class="colour-ready"></button>
    </div>
  `
  container.querySelector('.who.me').textContent = myName
  container.querySelector('.who.them').textContent = partnerName
  container.querySelector('.screen-label').textContent = COLOUR_TITLE
  container.querySelector('.colour-body').textContent = COLOUR_BODY(partnerName)
  const ready = container.querySelector('.colour-ready')
  const myDot = container.querySelector('.dot.me')
  ready.textContent = COLOUR_READY

  let picked = null
  const row = container.querySelector('.swatches')
  for (const colour of config.pairColours) {
    const b = document.createElement('button')
    b.className = 'swatch'
    b.style.background = colour
    b.dataset.colour = colour
    b.setAttribute('aria-label', colour)
    b.addEventListener('click', () => select(colour))
    row.appendChild(b)
  }

  function select(colour) {
    picked = colour
    for (const b of row.children) b.classList.toggle('chosen', b.dataset.colour === colour)
    myDot.style.background = colour || ''
    ready.disabled = !colour
  }
  select(null)

  ready.addEventListener('click', () => { if (picked) onReady(picked) })
}

// The pair leader decides, once, from both picks: { colour, kind, winner }.
//   same pick            → 'taken': a colour neither of you chose
//   different picks      → also 'taken', with config.colourTakenChance at 1;
//                          lower it and sometimes one pick wins ('win')
export function decideColour(roomId, picks) {
  let h = 2166136261
  for (const ch of String(roomId)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 }
  const uids = Object.keys(picks).sort()
  const chosen = uids.map(u => picks[u])
  const same = new Set(chosen).size === 1
  if (same || rnd() < config.colourTakenChance) {
    const rest = config.pairColours.filter(c => !chosen.includes(c))
    return { colour: rest[Math.floor(rnd() * rest.length)] || chosen[0], kind: 'taken', winner: null }
  }
  const winner = uids[Math.floor(rnd() * uids.length)]
  return { colour: picks[winner], kind: 'win', winner }
}
