// After Round 2: the pair chooses their ball colour together.
// Either partner can tap a colour; it shows on both phones. Both tap Ready.

const COLOUR_TITLE = 'Choose your color together.'
const COLOUR_BODY  = (name) => `Agree with ${name} on one color. Either of you can pick.`
const COLOUR_READY = 'Ready'

import { config } from '../config.js'

// Returns { select(colour) } so the screen can follow the partner's choice
export function mountColour(container, partnerName, selected, onPick, onReady, myName = '') {
  container.innerHTML = `
    <div class="screen-inner">
      <div class="pair-dots">
        <div><span class="dot"></span><span class="who me"></span></div>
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
  ready.textContent = COLOUR_READY

  const row = container.querySelector('.swatches')
  for (const colour of config.pairColours) {
    const b = document.createElement('button')
    b.className = 'swatch'
    b.style.background = colour
    b.dataset.colour = colour
    b.setAttribute('aria-label', colour)
    b.addEventListener('click', () => onPick(colour))
    row.appendChild(b)
  }

  function select(colour) {
    for (const b of row.children) b.classList.toggle('chosen', b.dataset.colour === colour)
    ready.disabled = !colour
  }
  select(selected)

  ready.addEventListener('click', () => { if (!ready.disabled) onReady() }, { once: false })
  return { select }
}
