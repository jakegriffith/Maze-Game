// Round 1 intro, before the first maze: you're just a little dot (with your
// name), about to be put in the maze. onReady() when the player taps the button.

const INTRO_TEXT = (name) =>
  `Time to find a friend, ${name}! ` +
  `Use the arrows to roll your dot. Your friend is in this maze, but you can’t see them. ` +
  `After a few seconds, look for their trail.`
const INTRO_BUTTON = 'Let’s find a friend!'

export function mountInstructions(container, name, onReady) {
  container.innerHTML = `
    <div class="screen-inner">
      <div class="intro-dot">
        <span class="dot"></span>
        <p class="screen-note dot-name"></p>
      </div>
      <p class="screen-body intro-text"></p>
      <button id="instructions-btn"></button>
    </div>
  `
  container.querySelector('.dot-name').textContent = name
  container.querySelector('.intro-text').textContent = INTRO_TEXT(name)
  const btn = container.querySelector('#instructions-btn')
  btn.textContent = INTRO_BUTTON
  btn.addEventListener('click', onReady, { once: true })
}
