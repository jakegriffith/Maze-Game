// The big maze at the end: waiting for it, its intro, and the ending.

export const FINAL_WAIT = 'Waiting for the big maze.'

const FINAL_TITLE = 'The last maze.'
const FINAL_BODY  = 'Everyone is in this maze now.\nFind the hole in the center.'
const FINAL_BEGIN = 'Begin'

export const END_TITLE = 'You made your way out.'
export const END_BODY  = 'Look up at the big screen.'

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
