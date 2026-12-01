// The big maze at the end: waiting for it, its intro, and the ending.
// The intro slowly darkens (over config.duskSeconds), as if night is falling;
// the big maze itself is drawn in night colours.

import { config } from '../config.js'

export const FINAL_WAIT = 'Waiting for the big maze.'

const FINAL_TITLE = 'It\u2019s getting dark out.'
const FINAL_BODY  = 'Head to the center of the maze where you know you\u2019ll be safe.'
const FINAL_BEGIN = 'Begin'

// The ending: shown in white on a black screen
export const END_TITLE = 'Whew, you\u2019re back inside.'
export const END_BODY  = 'But look around. Do you recognize anyone around you?'

export function mountFinalIntro(container, onBegin) {
  container.innerHTML = `
    <div class="dusk-layer" style="--dusk: ${config.duskSeconds}s">
      <div class="screen-inner">
        <p class="screen-label"></p>
        <p class="screen-body final-body" style="white-space: pre-line"></p>
        <button></button>
      </div>
    </div>
  `
  // Start light, then let it get dark (two frames, so the light state is drawn first)
  const layer = container.querySelector('.dusk-layer')
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('dark')))
  container.querySelector('.screen-label').textContent = FINAL_TITLE
  container.querySelector('.final-body').textContent = FINAL_BODY
  const btn = container.querySelector('button')
  btn.textContent = FINAL_BEGIN
  btn.addEventListener('click', onBegin, { once: true })
}
