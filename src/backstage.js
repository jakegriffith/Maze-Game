// Backstage dashboard (backstage.html): start the session, let late arrivals
// in, watch every room and queue, and step in when something gets stuck.
// Rounds still run by themselves inside each group; this page only changes
// the database, and the phones react.

import { ref, onValue } from 'firebase/database'
import { db, signIn } from './firebase.js'
import { config } from './config.js'
import { presentPlayers } from './multiplayer.js'
import * as admin from './admin.js'
import { FILM_END } from './projector/opening-retraining.js'
import { createVolume } from './volume.js'
import { ENDING, endingLength } from './ending.js'

const root = document.getElementById('backstage')

const S = {
  lobby: {},           // /lobby
  rooms: {},           // roomId → room (null once deleted)
  roomUnsubs: {},      // roomId → unsubscribe
  offset: 0,           // server clock − this laptop's clock
  sel: [],             // selected keys, in the order ticked: p:uid, w:uid, r:roomId
  confirmUntil: 0,     // Reset asks for a second click until then
  confirmEnding: 0,    // …and so does the ending
  note: '',            // last action's result
  finale: { games: 0, done: 0 },  // recorded games (for the finale)
  bigMaze: { in: 0, out: 0 },     // players in the big maze / reached the hole
  bigMazeId: null,
  bigMazeUnsub: null,
  pressing: false,     // mouse button held down (hold off redrawing)
}

start()

async function start() {
  try {
    await signIn()
  } catch (err) {
    console.error(err)
    root.innerHTML = '<p style="padding:40px 0">Could not connect to Firebase.</p>'
    return
  }

  // The volume slider (bottom right, outside the part that's redrawn): a remote
  // control for the projector page, where all the sound comes from
  const volume = createVolume({ send: (v) => admin.setVolume(v).catch(console.error) })
  onValue(ref(db, 'lobby/projector/volume'), (snap) => volume.follow(snap.val()))

  onValue(ref(db, '.info/serverTimeOffset'), (snap) => { S.offset = snap.val() || 0 })
  // Each part of /lobby separately, leaving out the finale recordings
  // (only their count is needed here)
  for (const part of ['session', 'people', 'waiting', 'groups', 'battles', 'rooms', 'projector', 'finished']) {
    onValue(ref(db, `lobby/${part}`), (snap) => {
      S.lobby[part] = snap.val()
      if (part === 'rooms') watchRooms(Object.keys(S.lobby.rooms || {}))
      if (part === 'session') watchBigMaze(S.lobby.session?.final?.roomId || null)
    })
  }
  onValue(ref(db, 'lobby/finale'), (snap) => {
    let games = 0
    let done = 0
    snap.forEach((g) => { games++; if (g.child('result').exists()) done++ })
    S.finale = { games, done }
  })

  root.addEventListener('pointerdown', () => { S.pressing = true })
  window.addEventListener('pointerup', () => { S.pressing = false; setTimeout(render, 0) })
  root.addEventListener('click', onClick)
  root.addEventListener('change', onTick)
  render()
  setInterval(render, config.backstageRefreshSeconds * 1000)
  checkVersion()
  setInterval(checkVersion, 30000)
}

// Is this the latest version? (GitHub Pages lets browsers keep files for 10
// minutes, so a page opened before an update can run old code.) Asks the
// server directly, skipping the browser's saved copy.
async function checkVersion() {
  try {
    const res = await fetch(`version.txt?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const live = (await res.text()).trim()
    S.staleVersion = live && live !== config.version ? live : null
    render()
  } catch { /* offline — try again later */ }
}

// The way back is done by itself once everyone on it is home and no one is
// still playing or waiting anywhere else (checked for a few seconds, so a
// moment between rounds doesn't count). Backstage can also press
// "Everyone is home" at any time.
function autoHome(fin) {
  const quiet = fin?.open && !fin.home && S.bigMaze.out > 0 && S.bigMaze.in === 0 &&
    !waitingSlot() && Object.values(people()).every(l => l.length === 0) &&
    liveRooms().every(([, room]) => Object.keys(presentPlayers(room)).length === 0)
  if (!quiet) { S.homeSince = 0; return }
  if (!S.homeSince) S.homeSince = Date.now()
  if (Date.now() - S.homeSince > 5000 && !S.homeSent) {
    S.homeSent = true
    admin.bringHome(true).catch(console.error).finally(() => { setTimeout(() => { S.homeSent = false }, 5000) })
  }
}

// The way back: count who's on the road and who's home
function watchBigMaze(id) {
  if (id === S.bigMazeId) return
  if (S.bigMazeUnsub) { S.bigMazeUnsub(); S.bigMazeUnsub = null }
  S.bigMazeId = id
  S.bigMaze = { in: 0, out: 0 }
  if (!id) return
  S.bigMazeUnsub = onValue(ref(db, `rooms/${id}/players`), (snap) => {
    let inside = 0, out = 0
    snap.forEach((p) => {
      const v = p.val()
      if (!v || !v.name) return
      if (v.done) out++
      else if (!v.gone) inside++
    })
    S.bigMaze = { in: inside, out }
  })
}

// One listener per room in the index (the rules allow reading a room,
// not the whole /rooms list)
function watchRooms(ids) {
  const want = new Set(ids)
  for (const id of ids) {
    if (S.roomUnsubs[id]) continue
    S.roomUnsubs[id] = onValue(ref(db, `rooms/${id}`), (snap) => {
      S.rooms[id] = snap.val()
      if (!snap.exists()) admin.forgetRoom(id).catch(console.error)  // stale index entry
    })
  }
  for (const id of Object.keys(S.roomUnsubs)) {
    if (!want.has(id)) { S.roomUnsubs[id](); delete S.roomUnsubs[id]; delete S.rooms[id] }
  }
}

// ── Reading the state ─────────────────────────────────────────────────

function session() { return S.lobby.session || null }

// People not yet in a room, sorted into lists
function people() {
  const ses = session()
  const lists = { gate: [], holding: [], alone: [] }
  for (const [uid, p] of Object.entries(S.lobby.people || {})) {
    if (!p || !p.name || p.room || p.let) continue
    const person = { uid, name: p.name, since: p.since, kind: 'person', alone: !!p.alone }
    if (p.alone) lists.alone.push(person)
    else if (ses?.open && ses.startedAt && p.since > ses.startedAt) lists.holding.push(person)
    else lists.gate.push(person)
  }
  for (const l of Object.values(lists)) l.sort((a, b) => (a.since || 0) - (b.since || 0))
  return lists
}

function waitingSlot() {
  const w = S.lobby.waiting
  return w && w.uid ? { uid: w.uid, name: w.name, roomId: w.roomId, kind: 'waiting' } : null
}

// Rooms that are live (not merged on into another room)
function liveRooms() {
  return Object.entries(S.rooms)
    .filter(([, r]) => r && !r.next)
    .sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0))
}

function allNames(room) {
  return Object.entries(room.players || {}).filter(([, p]) => p && p.name)
}

function presentCount(room) { return Object.keys(presentPlayers(room)).length }

function roomLabel(room) {
  return allNames(room).map(([, p]) => p.name).join(', ') || '(empty)'
}

// What the selection can do
function selection() {
  const ppl = people()
  const byKey = {}
  for (const p of [...ppl.gate, ...ppl.holding, ...ppl.alone]) byKey[`p:${p.uid}`] = p
  const w = waitingSlot()
  if (w) byKey[`w:${w.uid}`] = w
  for (const [id, room] of liveRooms()) byKey[`r:${id}`] = { id, room }

  S.sel = S.sel.filter(k => byKey[k])   // forget anything that's gone
  const picked = S.sel.map(k => byKey[k])
  const persons = picked.filter(x => x.kind)
  const rooms = picked.filter(x => x.room)

  const notBattle = (r) => r.room.mode !== 'battle' && !r.room.ended
  const met = (r) => r.room.stage >= 2 || !!r.room.found?.[1]      // they've found each other at least once
  const pair = (r) => notBattle(r) && presentCount(r.room) === 2 && met(r)
  const team = (r) => notBattle(r) && presentCount(r.room) >= 1 && met(r)

  return {
    persons, rooms,
    canPair:   persons.length === 2 && rooms.length === 0,
    canMerge:  persons.length === 0 && rooms.length === 2 && rooms.every(pair) &&
               presentCount(rooms[0].room) + presentCount(rooms[1].room) <= config.maxGroup,
    canBattle: persons.length === 0 && rooms.length === 2 && rooms.every(team),
    canMove:   persons.length === 1 && rooms.length === 1 &&
               notBattle(rooms[0]) && presentCount(rooms[0].room) < config.maxGroupByHand,
  }
}

// ── Drawing ───────────────────────────────────────────────────────────

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

function clock(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function timeOfDay(t) {
  return new Date(t - S.offset).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function box(key) {
  return `<input type="checkbox" data-key="${esc(key)}" ${S.sel.includes(key) ? 'checked' : ''}>`
}

// Who might need help right now, and what to press. seen: when each
// situation was first noticed on this page.
const seen = new Map()
function troubles(ppl, w, finished) {
  const now = Date.now(), live = new Set(), out = []
  const lasting = (key, seconds) => {
    live.add(key)
    if (!seen.has(key)) seen.set(key, now)
    const ms = now - seen.get(key)
    return ms >= seconds * 1000 ? clock(ms) : null
  }
  if (session()?.open && !session().ending) {
    if (w) { const t = lasting(`w:${w.uid}`, 30); if (t) out.push(`<b>${esc(w.name)}</b> has no partner yet (${t}). Their phone will join a group by itself when one has room. To place them now, tick them and a group, then press <i>Put them in this group</i>.`) }
    for (const p of ppl.alone) { const t = lasting(`a:${p.uid}`, 30); if (t) out.push(`<b>${esc(p.name)}</b> is on their own (${t}). Ask them to tap the button on their phone, or tick them and a group, then press <i>Put them in this group</i>.`) }
    for (const p of [...ppl.gate, ...ppl.holding]) { const t = lasting(`h:${p.uid}`, 30); if (t) out.push(`<b>${esc(p.name)}</b> hasn’t been let in (${t}). Ask them to reload the page, or press <i>Let in</i> under Lobby.`) }
    for (const [id, room] of liveRooms()) {
      const here = Object.keys(presentPlayers(room))
      for (const [uid, p] of allNames(room)) {
        if (!p.gone || finished[uid]) continue
        const t = lasting(`g:${id}:${uid}`, 10)
        if (t) out.push(`<b>${esc(p.name)}</b>’s phone has dropped out (${t}). Ask them to open the page or scan the code again: their place is kept.`)
      }
      if (!here.length || here.every(u => finished[u])) continue
      const names = esc(here.map(u => room.players[u].name).join(' and '))
      const met = !!room.found?.[1]
      if (room.stage === 1 && met && !room.verdict) {
        const t = lasting(`s:${id}`, 180)
        if (t) out.push(`<b>${names}</b> have been finding each other in the room or picking a color for ${t}. Press <i>Move them on</i> on their row.`)
      } else if (!room.found?.[room.stage]) {
        const t = lasting(`m:${id}:${room.stage}`, 360)
        if (t) out.push(`<b>${names}</b> have been in the Round ${room.stage} maze for ${t}. If they’re stuck, press <i>End this round</i> on their row.`)
      }
    }
  }
  for (const k of seen.keys()) if (!live.has(k)) seen.delete(k)
  return out
}

function render() {
  // Don't swap the page out from under a click that's in progress
  if (S.pressing) return
  // Anyone who arrived before Start but hasn't been let in yet
  admin.sweepGate(session(), S.lobby.people)

  const ses = session()
  const ppl = people()
  const w = waitingSlot()
  const sel = selection()
  const confirming = Date.now() < S.confirmUntil

  const fin = ses?.final
  autoHome(fin)
  const wayBackText = !fin?.open
    ? (fin?.roomId ? 'Closed (the projector shows the QR code).' : 'Not yet.')
    : `Happening now: ${S.bigMaze.in} on their way, ${S.bigMaze.out} reached the light.`
  // Where everyone is: finished (on the results screen), playing, or waiting
  const finished = S.lobby.finished || {}
  const count = { finished: Object.keys(finished).length, playing: 0, waiting: 0 }
  for (const [, room] of liveRooms()) {
    for (const uid of Object.keys(presentPlayers(room))) if (!finished[uid]) count.playing++
  }
  count.waiting = ppl.gate.length + ppl.holding.length + ppl.alone.length + (w ? 1 : 0)
  const everyoneDone = !!ses?.open && count.finished > 0 && count.playing === 0 && count.waiting === 0
  const help = troubles(ppl, w, finished)
  const waitingToStart = ppl.gate.length + ppl.holding.length
  const startText = ses?.open
    ? `Started at ${ses.startedAt ? timeOfDay(ses.startedAt) : '…'}.`
    : `Not started. ${waitingToStart === 0 ? 'No one has scanned in yet.' : waitingToStart === 1 ? '1 person is waiting.' : `${waitingToStart} people are waiting.`}`

  // What the projector page is showing (it reports every 2 s)
  const proj = S.lobby.projector?.state
  const projAlive = proj && proj.at && Date.now() + S.offset - proj.at < 6000
  const film = projAlive && proj.mode === 'film'
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const projectorText = !projAlive ? 'The projector page (index.html) isn’t open, or can’t connect.' :
    proj.mode === 'title' ? 'The projector shows the title card. Press Play, or Begin on the projector.' :
    proj.mode === 'film'  ? `${proj.paused ? 'Paused' : 'Playing the film'}: ${mmss(proj.t)} of ${mmss(Math.round(FILM_END))}.` :
    proj.mode === 'qr'    ? 'The projector shows the QR code.' :
    proj.mode === 'ending' ? 'The projector is playing the ending, or holding on the red moon.' :
                            'The projector shows the way back to the light.'
  // Which step is next (highlighted)
  const end = ses?.ending
  const endFor = end?.at ? (Date.now() + S.offset - end.at) / 1000 : 0
  const confirmingEnd = Date.now() < S.confirmEnding
  const step = end ? 5 : everyoneDone ? 5 : ses?.open && count.finished > 0 ? 4 : ses?.open ? 3 : (projAlive && proj.mode === 'qr') ? 3 : 2
  const stepClass = (n) => (n === step ? 'now' : n < step ? 'done' : '')
  const finaleText = `Finale: ${S.finale.done} game${S.finale.done === 1 ? '' : 's'} recorded` +
    (S.finale.games > S.finale.done ? `, ${S.finale.games - S.finale.done} still playing` : '') +
    (ses?.showFinale ? '. Showing on the laptop page.' : '.')

  const personRow = (p, extra = '') =>
    `<div class="row"><label>${box(`p:${p.uid}`)}${esc(p.name)}</label>${extra}</div>`
  const list = (items, fn) => (items.length ? items.map(fn).join('') : '<span class="empty">No one.</span>')

  const queueRows = (queue) => {
    const entries = Object.entries(S.lobby[queue] || {}).filter(([, e]) => e)
    if (!entries.length) return '<span class="empty">None.</span>'
    return entries.map(([id, e]) => {
      const room = S.rooms[id]
      const left = (e.since || 0) + config.mergeWaitSeconds * 1000 - Date.now()
      return `<div class="row">
        <span>${esc(room ? roomLabel(room) : '…')}</span>
        <span class="num">${left > 0 ? clock(left) : 'any moment'}</span>
        <button data-act="sendon" data-queue="${queue}" data-id="${esc(id)}" title="Stop waiting and carry on without another pair">Stop waiting</button>
      </div>`
    }).join('')
  }

  const roomRows = liveRooms().map(([id, room]) => {
    const battle = room.mode === 'battle'
    const present = presentPlayers(room)
    const names = allNames(room).map(([uid, p]) => {
      const gone = !present[uid]
      const dot = gone ? '○' : '●'
      const colour = battle && p.team ? ` style="color:${config[p.team]}"` : ''
      const was = battle && p.startTeam && p.team !== p.startTeam
        ? ` <span class="moved">(was ${p.startTeam === 'red' ? 'Red' : 'Blue'})</span>` : ''
      return `<span class="name"><span${colour}>${dot}</span> ${esc(p.name)}${was}` +
        (gone ? `<button data-act="remove" data-id="${esc(id)}" data-uid="${esc(uid)}">Remove</button>` : '') +
        `</span>`
    }).join('')

    let round, status
    if (battle) {
      const st = admin.standings(room)
      round = 'Battle'
      status = room.winner
        ? (room.winner === 'tie' ? 'Ended: half and half' : `Ended: mostly ${room.winner === 'red' ? 'Red' : 'Blue'}`)
        : `<span style="color:${config.red}">Red ${st.red}</span> · <span style="color:${config.blue}">Blue ${st.blue}</span>`
    } else {
      round = `Round ${room.stage}`
      const ids = Object.keys(present)
      const ready = ids.filter(u => present[u].ready === room.stage).length
      status =
        room.ended === 'peace'           ? 'Ended (no other team came)' :
        room.found?.[1] && room.stage === 1 && !room.verdict && ids.some(u => !present[u].together)
                                         ? `Finding each other in the room (${ids.filter(u => present[u].together).length}/${ids.length} say they have)` :
        room.found?.[1] && room.stage === 1 && ids.some(u => !present[u].colourReady)
                                         ? `Choosing a color (${ids.filter(u => present[u].pick || present[u].colourReady).length}/${ids.length} picked)` :
        room.stage === config.lastLinkRound && !config.battleEnabled && ids.length && ids.every(u => finished[u])
                                         ? 'Finished' :
        room.found?.[room.stage] && room.stage === config.lastLinkRound && !config.battleEnabled
                                         ? `Found each other (${ids.filter(u => finished[u]).length}/${ids.length} let go)` :
        room.found?.[room.stage]         ? (S.lobby.groups?.[id] ? 'Found · waiting to merge' :
                                            S.lobby.battles?.[id] ? 'Found · waiting for a team' : 'Found') :
        ready < ids.length               ? `Getting ready (${ready}/${ids.length})` :
                                           'Playing'
    }
    const over = room.winner || room.ended || (!battle && room.found?.[room.stage])
    const choosing = !battle && room.stage === 1 && room.found?.[1] && !room.verdict && Object.values(present).some(p => !p.colourReady)
    const since = room.stageAt || room.createdAt

    return `<tr>
      <td>${box(`r:${id}`)}</td>
      <td><div class="names">${names || '<span class="empty">(empty)</span>'}</div></td>
      <td>${round}</td>
      <td>${status}</td>
      <td class="num">${since ? clock(Date.now() - since) : ''}</td>
      <td>${choosing ? `<button data-act="colour" data-id="${esc(id)}" title="For a pair that's stuck finding each other in the room, or picking a color: gives them a color and moves them on">Move them on</button>` : over ? '' : `<button data-act="end" data-id="${esc(id)}" title="For a group that's stuck: counts them as having found each other">End this round</button>`}</td>
    </tr>`
  }).join('')

  const picked = [...sel.persons.map(p => p.name), ...sel.rooms.map(r => `(${roomLabel(r.room)})`)]

  root.innerHTML = `
    ${S.staleVersion ? `<p class="stale">A newer version is live. Reload this page and the projector page with Cmd+Shift+R (Ctrl+Shift+R on Windows).</p>` : ''}
    <header>
      <h1>Backstage</h1>
      <span class="version">Version ${esc(config.version)}</span>
    </header>

    ${help.length ? `<div class="help"><p class="help-title">Might need help</p>${help.map(h => `<p>${h}</p>`).join('')}</div>` : ''}

    <h2>The show, in order</h2>
    <ol class="steps">
      <li class="${stepClass(1)}">
        <div class="step-head"><span class="step-name">Before anyone arrives: clear the last session</span>
          <button class="big" data-act="reset">${confirming ? 'Click again to confirm' : 'Reset session'}</button></div>
        <p class="explain">Clears everything left from last time (rehearsals included). Every phone that's open goes back to the beginning.</p>
      </li>
      <li class="${stepClass(2)}">
        <div class="step-head"><span class="step-name">The opening film, on the projector</span></div>
        <p class="status">${esc(projectorText)}</p>
        <div class="buttons">
          <button data-act="proj" data-cmd="play">Play the opening from the start</button>
          <button data-act="proj" data-cmd="pause" ${film ? '' : 'disabled'}>${proj?.paused ? 'Carry on playing' : 'Pause'}</button>
          <button data-act="proj" data-cmd="back" ${film ? '' : 'disabled'}>Back 10 s</button>
          <button data-act="proj" data-cmd="forward" ${film ? '' : 'disabled'}>Forward 10 s</button>
          <button data-act="proj" data-cmd="qr">Skip to the QR code</button>
          <button data-act="proj" data-cmd="title">Back to the title card</button>
        </div>
        <p class="explain">The film ends on the QR code by itself. As people scan and type their names, their dots roll in along the bottom of the projector and fall asleep there.</p>
      </li>
      <li class="${stepClass(3)}">
        <div class="step-head"><span class="step-name">Start the game</span>
          ${ses?.open ? '' : '<button class="big" data-act="start">Start</button>'}</div>
        <p class="status">${esc(startText)}</p>
        <p class="explain">Wait until most people have scanned in, then press Start (here, or <i>Start the game</i> under the QR code on the projector laptop). Everyone waiting is paired up and Round 1 begins on their phones. Anyone who scans later is let in by themselves.</p>
      </li>
      <li class="${stepClass(4)}">
        <div class="step-head"><span class="step-name">Is everyone finished?</span></div>
        <p class="counts"><b>${count.finished}</b> finished <span>·</span> <b>${count.playing}</b> still playing <span>·</span> <b>${count.waiting}</b> waiting</p>
        <p class="status">${everyoneDone ? 'Everyone is finished.' : !ses?.open ? 'The game hasn’t started.' : count.finished ? 'Some people are still going.' : 'No one has finished yet.'}</p>
        <p class="explain">After Round 2 each person gets their review, is let go from the company, and is asked to return to their seat. Every phone then holds on the offboarding screen (twirling dots) until you play the ending (step 5). <i>Waiting</i> means they aren't in a group: their phone keeps looking for a group by itself, or you can place them from the Lobby below. If a group is stuck, use the button on its row under Rooms.</p>
      </li>
      <li class="${stepClass(5)}">
        <div class="step-head"><span class="step-name">The ending: out into the maze of life</span>
          ${end ? '' : `<button class="big" data-act="ending">${confirmingEnd ? 'Click again to play the ending' : 'Play the ending'}</button>`}</div>
        <p class="status">${!end ? 'Not yet.' : endFor < endingLength(ENDING) + 5 ? 'Playing now, on every phone and the projector.' : 'It has played. The red moon is on the projector and every phone, and stays there until you press Reset session (step 1).'}</p>
        <p class="explain">Takes everyone at once, wherever they are, even in the middle of a maze: about ${Math.round(endingLength(ENDING))} seconds, ending on the red moon over the stone maze, which the next group starts from. Wait until people are back in their seats. It can't be stopped once it starts, and only Reset session clears it, so don't press that until the next group has taken over.</p>
      </li>
      ${!config.battleEnabled ? '' : `<li><div class="step-head"><span class="step-name">Finale</span>${ses?.showFinale
        ? '<button class="big" data-act="hidefinale">Hide finale</button>'
        : '<button class="big" data-act="showfinale">Show finale</button>'}</div><p class="status">${esc(finaleText)}</p></li>`}
    </ol>

    <div class="toolbar">
      <span class="toolbar-title">If something goes wrong:</span>
      <button data-act="pair"   ${sel.canPair ? '' : 'disabled'}>Pair these two people</button>
      <button data-act="merge"  ${sel.canMerge ? '' : 'disabled'}>Join these two pairs</button>
      ${config.battleEnabled ? `<button data-act="battle" ${sel.canBattle ? '' : 'disabled'}>Battle now</button>` : ''}
      <button data-act="move"   ${sel.canMove ? '' : 'disabled'}>Put them in this group</button>
      <span class="hint">${picked.length ? `Ticked: ${esc(picked.join(', '))}` :
        'Tick boxes in the lists below first. Two people → pair them. Two pairs → join them into a group of four. One person + a group → put them in it.'}</span>
    </div>
    <p class="note">${esc(S.note)}</p>

    <h2>Lobby</h2>
    <div class="lobby">
      <div>
        <h3>Scanned in after Start (normally let in by themselves)</h3>
        <div class="list">${list(ppl.holding, p => personRow(p, `<button data-act="letin" data-uid="${esc(p.uid)}">Let in</button>`))}</div>
        ${ppl.holding.length ? '<p style="margin-top:8px"><button data-act="letall">Let everyone in</button></p>' : ''}
        ${ses?.open ? '' : `<h3>At the gate (waiting for Start)</h3><div class="list">${list(ppl.gate, p => personRow(p))}</div>`}
        <h3>Waiting for a partner (after 45 s, joins a group by themselves)</h3>
        <div class="list">${w ? `<div class="row"><label>${box(`w:${w.uid}`)}${esc(w.name)}</label></div>` : '<span class="empty">No one.</span>'}</div>
        <h3>Alone (their partner or group left)</h3>
        <div class="list">${list(ppl.alone, p => personRow(p))}</div>
      </div>
      <div>
        <h3>Pairs waiting for another pair (after 60 s they carry on as two)</h3>
        <div class="list">${queueRows('groups')}</div>
        <h3>Teams waiting for a battle</h3>
        <div class="list">${queueRows('battles')}</div>
      </div>
    </div>

    <h2>Rooms</h2>
    ${roomRows ? `<table>
      <tr><th></th><th>Players (● connected, ○ dropped out)</th><th>Round</th><th>Status</th><th>In round</th><th></th></tr>
      ${roomRows}
    </table>` : '<p class="empty">No rooms yet.</p>'}
  `
}

// ── Actions ───────────────────────────────────────────────────────────

function onTick(e) {
  const key = e.target.dataset?.key
  if (!key) return
  S.sel = S.sel.filter(k => k !== key)
  if (e.target.checked) S.sel.push(key)
  render()
}

async function onClick(e) {
  const btn = e.target.closest('button[data-act]')
  if (!btn || btn.disabled) return
  const { act, id, uid, queue } = btn.dataset
  const sel = selection()

  const run = async (label, fn) => {
    S.note = `${label}…`
    render()
    try {
      await fn()
      S.note = `${label}: done.`
      S.sel = []
    } catch (err) {
      console.error(err)
      S.note = `${label}: ${err.message || 'something went wrong.'}`
    }
    render()
  }

  switch (act) {
    case 'start':  return run('Start', admin.startSession)
    case 'colour':     return run('Move them on', () => admin.chooseColour(id))
    case 'openfinal':  return run('Send everyone into the night', admin.openFinal)
    case 'closefinal': return run('Put the QR code back', admin.closeFinal)
    case 'home':       return run('Everyone rises as stars', () => admin.bringHome(true))
    case 'proj':       return run('Projector', () => admin.projectorCommand(btn.dataset.cmd))
    case 'showfinale': return run('Show finale', () => admin.showFinale(true))
    case 'hidefinale': return run('Hide finale', () => admin.showFinale(false))
    case 'reset':
      if (Date.now() < S.confirmUntil) {
        S.confirmUntil = 0
        return run('Reset', () => admin.resetSession([...Object.keys(S.lobby.rooms || {}), ...(session()?.final?.roomId ? [session().final.roomId] : [])]))
      }
      S.confirmUntil = Date.now() + config.confirmSeconds * 1000
      return render()
    case 'ending':
      if (session()?.ending) return
      if (Date.now() < S.confirmEnding) { S.confirmEnding = 0; return run('Play the ending', admin.playEnding) }
      S.confirmEnding = Date.now() + config.confirmSeconds * 1000
      return render()
    case 'letin':  return run('Let in', () => admin.letIn(uid))
    case 'letall': return run('Let everyone in', () => Promise.all(people().holding.map(p => admin.letIn(p.uid))))
    case 'pair':   return sel.canPair && run('Pair now', () => admin.pairNow(sel.persons[0], sel.persons[1]))
    case 'merge':  return sel.canMerge && run('Merge now', () => admin.mergeNow(sel.rooms[0].id, sel.rooms[1].id))
    case 'battle': return sel.canBattle && run('Battle now', () => admin.battleNow(sel.rooms[0].id, sel.rooms[1].id))
    case 'move':   return sel.canMove && run('Move here', () => admin.moveInto(sel.persons[0], sel.rooms[0].id))
    case 'sendon': return run('Send on now', () => admin.sendOn(queue, id))
    case 'end':    return run('End round', () => admin.endRound(id))
    case 'remove': return run('Remove', () => admin.removePlayer(id, uid))
  }
}
