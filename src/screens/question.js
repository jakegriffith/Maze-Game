// After Round 3: the group talks about a question, then each taps done.

export const QUESTION_TITLE = 'Talk together.'
export const QUESTION_TEXT  = 'What is something you are searching for in your own life right now? Does it feel like a maze to you?'
export const QUESTION_DONE  = 'We’re done discussing.'

// Shown after you tap, until everyone in your group has tapped
export const WAIT_FOR_GROUP = 'Waiting for your group.'

export function mountQuestion(container, onDone) {
  container.innerHTML = `
    <div class="screen-inner">
      <p class="screen-label"></p>
      <p class="screen-body question-text"></p>
      <button></button>
    </div>
  `
  container.querySelector('.screen-label').textContent = QUESTION_TITLE
  container.querySelector('.question-text').textContent = QUESTION_TEXT
  const btn = container.querySelector('button')
  if (!onDone) { btn.remove(); return }      // no done button: people leave instead
  btn.textContent = QUESTION_DONE
  btn.addEventListener('click', onDone, { once: true })
}
