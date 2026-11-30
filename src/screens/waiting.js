// Waiting screen: used while looking for a partner, and in Round 2 while
// waiting for the partner to tap Ready.
// onCancel is optional — if given, a small "Leave" link appears.

// Small line on every waiting screen
const KEEP_OPEN = 'Keep this screen open.'

export function mountWaiting(container, label, onCancel = null) {
  container.innerHTML = `
    <div class="screen-inner">
      <div>
        <p class="screen-label"></p>
        <p class="screen-note keep-open"></p>
      </div>
      ${onCancel ? '<button class="btn-ghost">Leave</button>' : ''}
    </div>
  `
  container.querySelector('.screen-label').textContent = label
  container.querySelector('.keep-open').textContent = KEEP_OPEN
  if (onCancel) container.querySelector('button').addEventListener('click', onCancel)
}
