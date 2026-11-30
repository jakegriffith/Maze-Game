// Entry screen: asks for a name, calls onSubmit(name) when confirmed.

// The smaller line under the question
const NAME_HINT = 'Someone will call out for you by this name.'

export function mountEntry(container, onSubmit) {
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
    onSubmit(name)
  }

  btn.addEventListener('click', submit)
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit() })

  // Auto-focus after a tick so the keyboard doesn't fight layout
  setTimeout(() => input.focus(), 80)
}
