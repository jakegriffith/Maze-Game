// The big maze at the end: waiting for it, its intro, and the ending.

export const FINAL_WAIT = 'Waiting for the big maze.'

const FINAL_TITLE = 'Someone is calling your name, asking you to come back inside.'
const FINAL_BODY  = 'Head back inside to the center of the maze.'
const FINAL_BEGIN = 'Begin'

// The ending: shown in white on a black screen
export const END_TITLE = 'Whew, you\u2019re back inside.'
export const END_BODY  = 'But look around. Do you recognize anyone around you?'

export function mountFinalIntro(container, onBegin) {
  container.innerHTML = `
    <div class="screen-inner">
      <p class="screen-label"></p>
      <p class="screen-body final-body" style="white-space: pre-line"></p>
      <button></button>
    </div>
  `
  container.querySelector('.screen-label').textContent = FINAL_TITLE
  container.querySelector('.final-body').textContent = FINAL_BODY
  const btn = container.querySelector('button')
  btn.textContent = FINAL_BEGIN
  btn.addEventListener('click', onBegin, { once: true })
}
