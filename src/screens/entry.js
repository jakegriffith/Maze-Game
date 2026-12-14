// Entry screen: a welcome (the first time only), then asks for a name and
// calls onSubmit(name) when confirmed.

// Welcome, shown right after scanning (not again after "Begin again")
const WELCOME_TITLE = 'Welcome to The Maze™!'
const WELCOME_BODY  = 'This is your Belonging Improvement Plan.\nTry your best. Everyone else is.'

// The smaller line under the question
const NAME_HINT = 'Someone will call out for you by this name.'

// Asked right after the name (quoted back to them at the end)
const FRIEND_QUESTION = 'What are you searching for in a friend?'
const FRIEND_HINT = 'Be honest. It helps us find the right match.'
const FRIEND_PLACEHOLDER = 'Someone who…'

let welcomed = false

export function mountEntry(container, onSubmit) {
  if (!welcomed) return mountWelcome(container, () => {
    welcomed = true
    mountEntry(container, onSubmit)
  })

  container.innerHTML = `
    <div class="screen-inner">
      <div>
        <p class="screen-label">What should we call you?</p>
        <p class="screen-note entry-hint"></p>
      </div>
      <input
        id="entry-name"
        type="text"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="words"
        spellcheck="false"
        maxlength="32"
        placeholder="Your name"
      />
      <button id="entry-btn">Continue</button>
    </div>
  `

  container.querySelector('.entry-hint').textContent = NAME_HINT

  const input = container.querySelector('#entry-name')
  const btn   = container.querySelector('#entry-btn')

  function submit() {
    const name = input.value.trim()
    if (!name) {
      input.focus()
      return
    }
    mountWish(container, (wish) => onSubmit(name, wish))
  }

  btn.addEventListener('click', submit)
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit() })

  // Auto-focus after a tick so the keyboard doesn't fight layout
  setTimeout(() => input.focus(), 80)
}

function mountWelcome(container, onContinue) {
  container.innerHTML = `
    <div class="screen-inner">
      <p class="screen-label"></p>
      <p class="screen-body welcome-body" style="white-space: pre-line"></p>
      <button id="welcome-btn">Continue</button>
    </div>
  `
  container.querySelector('.screen-label').textContent = WELCOME_TITLE
  container.querySelector('.welcome-body').textContent = WELCOME_BODY
  container.querySelector('#welcome-btn').addEventListener('click', onContinue, { once: true })
}

// Second step: what are you searching for in a friend? → onDone(wish)
function mountWish(container, onDone) {
  container.innerHTML = `
    <div class="screen-inner">
      <div>
        <p class="screen-label"></p>
        <p class="screen-note entry-hint"></p>
      </div>
      <input
        id="entry-wish"
        type="text"
        autocomplete="off"
        autocapitalize="sentences"
        maxlength="120"
      />
      <button id="entry-btn">Continue</button>
    </div>
  `
  container.querySelector('.screen-label').textContent = FRIEND_QUESTION
  container.querySelector('.entry-hint').textContent = FRIEND_HINT
  const input = container.querySelector('#entry-wish')
  input.placeholder = FRIEND_PLACEHOLDER
  let sent = false
  function submit() {
    const wish = input.value.trim()
    if (!wish) { input.focus(); return }
    if (sent) return
    sent = true
    onDone(wish)
  }
  container.querySelector('#entry-btn').addEventListener('click', submit)
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit() })
  setTimeout(() => input.focus(), 80)
}
