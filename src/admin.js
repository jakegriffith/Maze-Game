// Backstage operations (backstage.html). Each one changes the database the
// same way the phones themselves would, so the phones simply react.

import {
  ref, get, set, update, remove, push, runTransaction, serverTimestamp
} from 'firebase/database'
import { db } from './firebase.js'
import { config, gridFor } from './config.js'
import {
  newPlayer, presentPlayers, createRoom, leaveQueue, advanceStage,
  endPeacefully, writeFound, battlePlayer, carryPlayer, forwardDropped
} from './multiplayer.js'

const roomRef   = (id)  => ref(db, `rooms/${id}`)
const personRef = (uid) => ref(db, `lobby/people/${uid}`)

// ── The projector's film ──────────────────────────────────────────────

// play | pause | back | forward | qr | title — the projector page follows it
export function projectorCommand(name) {
  return set(ref(db, 'lobby/projector/cmd'), { name, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` })
}

// How loud everything is (0–1). The projector page and the dashboard both follow it.
export function setVolume(level) {
  return set(ref(db, 'lobby/projector/volume'), level)
}

// ── Session ───────────────────────────────────────────────────────────

// Open the gate. Everyone already waiting is let in (by sweepGate, once the
// server's start time is known).
export async function startSession() {
  await update(ref(db, 'lobby/session'), { open: true, startedAt: serverTimestamp() })
}

// The finale on the laptop page (index.html): show or hide it
export function showFinale(on) {
  return update(ref(db, 'lobby/session'), { showFinale: !!on })
}

// The ending: every phone, wherever it is, and the projector walk out into the
// stone maze under the red moon, and hold there until Reset
export function playEnding() {
  return update(ref(db, 'lobby/session'), {
    ending: { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: serverTimestamp() },
  })
}

// Let in everyone who arrived before Start (and hasn't been let in yet)
export function sweepGate(session, people) {
  if (!session?.open || !session.startedAt) return
  for (const [uid, p] of Object.entries(people || {})) {
    if (p && p.name && !p.alone && !p.let && !p.room && p.since <= session.startedAt) letIn(uid)
  }
}

export function letIn(uid) {
  // Only if they're still there (don't leave a half-made entry behind)
  return runTransaction(personRef(uid), (p) => (p ? { ...p, let: true } : undefined))
}

// The way back (the end): everyone on one road to the light, shown on the
// laptop page. Opening it again after closing reuses the same road.
export async function openFinal() {
  const cur = (await get(ref(db, 'lobby/session/final'))).val()
  if (cur?.roomId) return update(ref(db, 'lobby/session/final'), { open: true })
  const id = push(ref(db, 'rooms')).key
  await set(ref(db, 'lobby/session/final'), {
    open: true, roomId: id, seed: id, grid: config.finalGrid, at: serverTimestamp(),
  })
}

export function closeFinal() {
  return update(ref(db, 'lobby/session/final'), { open: false })
}

// The way back: everyone is home. Phones and the projector play the ending
// (everyone rises into the sky as stars, then "Go back to your seat.").
export function bringHome(on = true) {
  return update(ref(db, 'lobby/session/final'), { home: on ? true : null })
}

// Clear every room and queue; phones go back to the gate.
// (roomIds should include the big maze's room)
export async function resetSession(roomIds) {
  const changes = {
    'lobby/waiting': null,
    'lobby/groups': null,
    'lobby/battles': null,
    'lobby/people': null,
    'lobby/rooms': null,
    'lobby/finale': null,
    'lobby/finished': null,
    'lobby/moves': null,
    'lobby/session': { open: false, epoch: Date.now() },
  }
  for (const id of roomIds) changes[`rooms/${id}`] = null
  await update(ref(db), changes)
  // Clear the rooms once more a moment later: positions that phones sent
  // just before they heard about the reset can land after the first pass
  const again = {}
  for (const id of roomIds) again[`rooms/${id}`] = null
  setTimeout(() => update(ref(db), again).catch(console.error), 3000)
}

// ── Pairing and moving people ─────────────────────────────────────────

// a, b: { uid, name, kind: 'person' | 'waiting', roomId? }
export async function pairNow(a, b) {
  let roomId = push(ref(db, 'rooms')).key

  // Both people still there?
  for (const x of [a, b]) {
    if (x.kind === 'person' && !(await get(personRef(x.uid))).exists()) {
      throw new Error(`${x.name} has gone.`)
    }
  }

  // Someone in the partner slot: build the room where their phone is
  // already looking, and take them out of the slot.
  const w = [a, b].find(x => x.kind === 'waiting')
  if (w) {
    let ok = false
    await runTransaction(ref(db, 'lobby/waiting'), (cur) => {
      ok = !!cur && cur.uid === w.uid
      return ok ? null : cur
    })
    if (!ok) throw new Error(`${w.name} is no longer waiting.`)
    roomId = w.roomId
  }

  await createRoom(roomId, {
    stage: 1,
    grid: gridFor(2),
    createdAt: Date.now(),
    stageAt: Date.now(),
    players: {
      [a.uid]: newPlayer(a.name, 0),
      [b.uid]: newPlayer(b.name, 1),
    },
  })
  for (const x of [a, b]) {
    if (x.kind === 'person') await update(personRef(x.uid), { room: roomId })
  }
}

// Put someone who isn't in a room into an existing pair or group: alone, a
// late arrival, or the odd one out still waiting for a partner
export async function moveInto(person, roomId) {
  const room = (await get(roomRef(roomId))).val()
  if (!room) throw new Error('That room has gone.')
  if (person.kind === 'waiting') {
    // take them out of the partner slot (unless someone just claimed them)
    let ok = false
    await runTransaction(ref(db, 'lobby/waiting'), (cur) => {
      ok = !!cur && cur.uid === person.uid
      return ok ? null : cur
    })
    if (!ok) throw new Error(`${person.name} was just paired.`)
  } else if (!(await get(personRef(person.uid))).exists()) throw new Error(`${person.name} has gone.`)

  const slots = Object.values(room.players || {}).map(p => p.slot ?? 0)
  const slot = slots.length ? Math.max(...slots) + 1 : 0
  const size = Object.keys(presentPlayers(room)).length + 1

  await update(roomRef(roomId), {
    [`players/${person.uid}`]: { ...newPlayer(person.name, slot), ready: room.stage },
  })
  // Keep any queue entry's size right, so merges stay within maxGroup
  for (const q of ['groups', 'battles']) {
    await runTransaction(ref(db, `lobby/${q}/${roomId}`), (e) => (e ? { ...e, size } : undefined))
  }
  if (person.kind === 'waiting') await set(ref(db, `lobby/moves/${person.uid}`), roomId)
  else await update(personRef(person.uid), { room: roomId })
}

// A pair stuck finding each other in the room, or choosing a colour: give them
// one now (a colour neither picked, as the phones themselves would).
// (Phones follow the verdict straight away, whatever they were reading.)
export async function chooseColour(roomId) {
  const room = (await get(roomRef(roomId))).val()
  if (!room) throw new Error('That room has gone.')
  if (room.verdict) return
  const picks = Object.values(presentPlayers(room)).map(p => p.pick)
  const free = config.pairColours.filter(c => !picks.includes(c))
  const verdict = { colour: free[Math.floor(Math.random() * free.length)], kind: 'taken', winner: null }
  await runTransaction(ref(db, `rooms/${roomId}/verdict`), (cur) => cur || verdict)
}

// ── Groups and battles ────────────────────────────────────────────────

async function takeOutOfQueues(roomId) {
  await remove(ref(db, `lobby/groups/${roomId}`))
  await remove(ref(db, `lobby/battles/${roomId}`))
}

// Two pairs → one group, straight into the maze for four
export async function mergeNow(idA, idB) {
  const [a, b] = await Promise.all([get(roomRef(idA)), get(roomRef(idB))]).then(s => s.map(x => x.val()))
  if (!a || !b) throw new Error('One of those rooms has gone.')
  const everyone = [...Object.entries(presentPlayers(a)), ...Object.entries(presentPlayers(b))]

  const newId = push(ref(db, 'rooms')).key
  const players = {}
  everyone.forEach(([uid, p], i) => { players[uid] = carryPlayer(p, i, presentPlayers(a)[uid] ? idA : idB) })

  await takeOutOfQueues(idA)
  await takeOutOfQueues(idB)
  await createRoom(newId, {
    stage: config.lastLinkRound,
    grid: gridFor(everyone.length),
    createdAt: Date.now(),
    stageAt: Date.now(),
    players,
  })
  await forwardDropped([a, b], newId)
  await update(roomRef(idA), { next: newId })
  await update(roomRef(idB), { next: newId })
}

// Two groups → a battle. The first is Red.
export async function battleNow(redId, blueId) {
  const [r, b] = await Promise.all([get(roomRef(redId)), get(roomRef(blueId))]).then(s => s.map(x => x.val()))
  if (!r || !b) throw new Error('One of those rooms has gone.')
  const red  = Object.entries(presentPlayers(r))
  const blue = Object.entries(presentPlayers(b))

  const newId = push(ref(db, 'rooms')).key
  const players = {}
  red.forEach(([uid, p], i)  => { players[uid] = battlePlayer(p.name, i, 'red',  red.length) })
  blue.forEach(([uid, p], i) => { players[uid] = battlePlayer(p.name, i, 'blue', blue.length) })

  await takeOutOfQueues(redId)
  await takeOutOfQueues(blueId)
  await createRoom(newId, {
    mode: 'battle',
    stage: config.battleRound,
    grid: gridFor(red.length + blue.length),
    createdAt: Date.now(),
    stageAt: Date.now(),
    players,
  })
  await update(roomRef(redId), { next: newId })
  await update(roomRef(blueId), { next: newId })
}

// Skip the rest of the 60-second wait: groups carry on, teams end peacefully
export async function sendOn(queue, roomId) {
  const entry = (await get(ref(db, `lobby/${queue}/${roomId}`))).val()
  const stillWaiting = await leaveQueue(queue, roomId)
  if (!stillWaiting) throw new Error('They were just matched.')
  if (queue === 'battles') await endPeacefully(roomId)
  else await advanceStage(roomId, entry.stage)
}

// Battle standings: connected players on each team right now
export function standings(room) {
  const count = { red: 0, blue: 0 }
  for (const p of Object.values(presentPlayers(room))) {
    if (count[p.team] !== undefined) count[p.team]++
  }
  return count
}

// End a stuck round: finding rounds count as found; battles end as they stand
export async function endRound(roomId) {
  const room = (await get(roomRef(roomId))).val()
  if (!room) throw new Error('That room has gone.')
  if (room.mode === 'battle') {
    const { red, blue } = standings(room)
    await update(roomRef(roomId), { winner: red > blue ? 'red' : blue > red ? 'blue' : 'tie' })
  } else {
    await writeFound(roomId, room.stage)
  }
}

// Take a (disconnected) player out of their room for good
export async function removePlayer(roomId, uid) {
  await update(roomRef(roomId), { [`players/${uid}`]: null, [`removed/${uid}`]: true })
  const room = (await get(roomRef(roomId))).val()
  if (!room || Object.keys(presentPlayers(room)).length === 0) {
    await remove(roomRef(roomId))
    await remove(ref(db, `lobby/rooms/${roomId}`))
    await takeOutOfQueues(roomId)
  }
}

// Forget a room that's already gone (clean the index)
export function forgetRoom(roomId) {
  return remove(ref(db, `lobby/rooms/${roomId}`))
}

