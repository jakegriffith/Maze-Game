// Rounds 3–5 brief: who is in your group now, and the rules.
// onReady() when the player taps Ready.

// Shown under "You found each other." after Round 3: go and sit with the
// other pair. names: ['Ana', 'Ben'] → "Ana and Ben"
export const FIND_GROUP = (names) => `Please locate ${joinNames(names)} in the room and sit together.`

function joinNames(names) {
  if (names.length === 1) return names[0]
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]
}

export function mountGroup(container, round, otherNames, onReady) {
  container.innerHTML = `
    <div class="screen-inner">
      <p class="screen-label"></p>
      <p class="screen-body">Your group:</p>
      <p class="screen-label screen-names"></p>
      <p class="screen-body">
        You’ve each been moved to a new maze.<br>
        New people will only be visible<br>
        once you’ve bumped into them.<br>
        Calling out is encouraged.<br>
        Please don’t look at each other’s screens.
      </p>
      <button>Ready</button>
    </div>
  `
  container.querySelector('.screen-label').textContent = `Round ${round}`
  container.querySelector('.screen-names').textContent = listNames([...otherNames, 'you'])
  container.querySelector('button').addEventListener('click', onReady, { once: true })
}

// "Sam, Ana and you."
function listNames(names) {
  if (names.length === 1) return names[0] + '.'
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + '.'
}
