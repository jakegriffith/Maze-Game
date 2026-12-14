// Round 2 brief: who is in your group now, and the rules.
// onReady() when the player taps Ready.

// partner: your partner's name (you can always see them), if you have one
export const groupRules = (partner, others = true) => [
  'You’re all in the same new maze.',
  partner ? `You can see ${partner}.` : '',
  others ? (partner ? 'The others appear when you bump into them.' : 'People appear when you bump into them.') : '',
  'Calling out is encouraged.',
  'Please don’t look at each other’s screens.',
].filter(Boolean).join('\n')

export function mountGroup(container, round, otherNames, onReady, partner = '') {
  container.innerHTML = `
    <div class="screen-inner">
      <p class="screen-label"></p>
      <p class="screen-body">Your group:</p>
      <p class="screen-label screen-names"></p>
      <p class="screen-body group-rules" style="white-space: pre-line"></p>
      <button>Ready</button>
    </div>
  `
  container.querySelector('.screen-label').textContent = `Round ${round}`
  container.querySelector('.group-rules').textContent = groupRules(partner, !partner || otherNames.length > 1)
  container.querySelector('.screen-names').textContent = listNames([...otherNames, 'you'])
  container.querySelector('button').addEventListener('click', onReady, { once: true })
}

// "Sam, Ana and you."
function listNames(names) {
  if (names.length === 1) return names[0] + '.'
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + '.'
}
