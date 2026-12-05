// Backstage dashboard (backstage.html): start the session, let late arrivals
// in, watch every room and queue, and step in when something gets stuck.
// Rounds still run by themselves inside each group; this page only changes
// the database, and the phones react.

import { ref, onValue } from 'firebase/database'
import { db, signIn } from './firebase.js'
import { config } from './config.js'
import { presentPlayers } from './multiplayer.js'
import * as admin from './admin.js'

const root = document.getElementById('backstage')

const S = {
  lobby: {},           // /lobby
  rooms: {},           // roomId → room (null once deleted)
  roomUnsubs: {},      // roomId → unsubscribe
  offset: 0,           // server clock − this laptop's clock
  sel: [],             // selected keys, in the order ticked: p:uid, w:uid, r:roomId
  confirmUntil: 0,     // Reset asks for a second click until then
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

  onValue(ref(db, '.info/serverTimeOffset'), (snap) => { S.offset = snap.val() || 0 })
  // Each part of /lobby separately, leaving out the finale recordings
  // (only their count is needed here)
  for (const part of ['session', 'people', 'waiting', 'groups', 'battles', 'rooms']) {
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
  const pair = (r) => notBattle(r) && presentCount(r.room) === 2 && r.room.stage >= 2
  const team = (r) => notBattle(r) && presentCount(r.room) >= 1 && r.room.stage >= 2

  return {
    persons, rooms,
    canPair:   persons.length === 2 && rooms.length === 0,
    canMerge:  persons.length === 0 && rooms.length === 2 && rooms.every(pair) &&
               presentCount(rooms[0].room) + presentCount(rooms[1].room) <= config.maxGroup,
    canBattle: persons.length === 0 && rooms.length === 2 && rooms.every(team),
    canMove:   persons.length === 1 && persons[0].alone && rooms.length === 1 &&
               notBattle(rooms[0]) && presentCount(rooms[0].room) < config.maxGroup,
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

  const sessionText = ses?.open
    ? `Open since ${ses.startedAt ? timeOfDay(ses.startedAt) : '…'}.`
    : 'Not started. People who scan wait at the gate.'
  const fin = ses?.final
  const bigMazeText = fin?.roomId
    ? `The way back is ${fin.open ? 'open' : 'closed'}: ${S.bigMaze.in} on the road, ${S.bigMaze.out} home.` +
      (fin.home ? ' Everyone is home: the ending is playing.' : '')
    : 'The way back is not open yet. Open it when the first groups have finished talking.'
  autoHome(fin)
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
        <button data-act="sendon" data-queue="${queue}" data-id="${esc(id)}">Send on now</button>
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
        room.found?.[room.stage] && room.stage === 2 && ids.some(u => !present[u].colourReady)
                                         ? `Choosing a color (${ids.filter(u => present[u].colourReady).length}/${ids.length} ready)` :
        room.found?.[room.stage] && room.stage === config.lastLinkRound && !config.battleEnabled
                                         ? `Talking (${ids.filter(u => present[u].discussed).length}/${ids.length} done)` :
        room.found?.[room.stage]         ? (S.lobby.groups?.[id] ? 'Found · waiting to merge' :
                                            S.lobby.battles?.[id] ? 'Found · waiting for a team' : 'Found') :
        ready < ids.length               ? `Getting ready (${ready}/${ids.length})` :
                                           'Playing'
    }
    const finished = room.winner || room.ended || (!battle && room.found?.[room.stage])
    const since = room.stageAt || room.createdAt

    return `<tr>
      <td>${box(`r:${id}`)}</td>
      <td><div class="names">${names || '<span class="empty">(empty)</span>'}</div></td>
      <td>${round}</td>
      <td>${status}</td>
      <td class="num">${since ? clock(Date.now() - since) : ''}</td>
      <td>${finished ? '' : `<button data-act="end" data-id="${esc(id)}">End round</button>`}</td>
    </tr>`
  }).join('')

  const picked = [...sel.persons.map(p => p.name), ...sel.rooms.map(r => `(${roomLabel(r.room)})`)]

  root.innerHTML = `
    ${S.staleVersion ? `<p class="stale">A newer version is live. Reload this page and the projector page with Cmd+Shift+R (Ctrl+Shift+R on Windows).</p>` : ''}
    <header>
      <h1>Backstage</h1>
      <span class="version">Version ${esc(config.version)}</span>
      <p class="session">${esc(sessionText)}<br>${esc(config.battleEnabled ? finaleText : bigMazeText)}</p>
      ${ses?.open ? '' : '<button class="big" data-act="start">Start</button>'}
      ${fin?.open
        ? '<button class="big" data-act="closefinal">Close the way back</button>'
        : '<button class="big" data-act="openfinal">Open the way back</button>'}
      ${fin?.open && !fin.home && S.bigMaze.out > 0 ? '<button class="big" data-act="home">Everyone is home</button>' : ''}
      ${!config.battleEnabled ? '' : ses?.showFinale
        ? '<button class="big" data-act="hidefinale">Hide finale</button>'
        : '<button class="big" data-act="showfinale">Show finale</button>'}
      <button class="big" data-act="reset">${confirming ? 'Confirm reset' : 'Reset session'}</button>
    </header>

    <div class="toolbar">
      <button data-act="pair"   ${sel.canPair ? '' : 'disabled'}>Pair now</button>
      <button data-act="merge"  ${sel.canMerge ? '' : 'disabled'}>Merge now</button>
      ${config.battleEnabled ? `<button data-act="battle" ${sel.canBattle ? '' : 'disabled'}>Battle now</button>` : ''}
      <button data-act="move"   ${sel.canMove ? '' : 'disabled'}>Move here</button>
      <span class="hint">${picked.length ? `Selected: ${esc(picked.join(', '))}` :
        (config.battleEnabled
          ? 'Tick two people to pair them, two pairs to merge, two groups to battle, or someone alone and a room to move them.'
          : 'Tick two people to pair them, two pairs to merge, or someone alone and a room to move them.')}</span>
    </div>
    <p class="note">${esc(S.note)}</p>

    <h2>Lobby</h2>
    <div class="lobby">
      <div>
        <h3>Holding (arrived after Start)</h3>
        <div class="list">${list(ppl.holding, p => personRow(p, `<button data-act="letin" data-uid="${esc(p.uid)}">Let in</button>`))}</div>
        ${ppl.holding.length ? '<p style="margin-top:8px"><button data-act="letall">Let everyone in</button></p>' : ''}
        ${ses?.open ? '' : `<h3>At the gate (waiting for Start)</h3><div class="list">${list(ppl.gate, p => personRow(p))}</div>`}
        <h3>Waiting for a partner</h3>
        <div class="list">${w ? `<div class="row"><label>${box(`w:${w.uid}`)}${esc(w.name)}</label></div>` : '<span class="empty">No one.</span>'}</div>
        <h3>Alone (partner left)</h3>
        <div class="list">${list(ppl.alone, p => personRow(p))}</div>
      </div>
      <div>
        <h3>Pairs waiting to merge</h3>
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
    case 'openfinal':  return run('Open the way back', admin.openFinal)
    case 'closefinal': return run('Close the way back', admin.closeFinal)
    case 'home':       return run('Everyone is home', () => admin.bringHome(true))
    case 'showfinale': return run('Show finale', () => admin.showFinale(true))
    case 'hidefinale': return run('Hide finale', () => admin.showFinale(false))
    case 'reset':
      if (Date.now() < S.confirmUntil) {
        S.confirmUntil = 0
        return run('Reset', () => admin.resetSession([...Object.keys(S.lobby.rooms || {}), ...(session()?.final?.roomId ? [session().final.roomId] : [])]))
      }
      S.confirmUntil = Date.now() + config.confirmSeconds * 1000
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
