import {
  ref, set, get, update, remove, onValue, onDisconnect,
  runTransaction, push, serverTimestamp
} from 'firebase/database'
import { db } from './firebase.js'
import { config, gridFor } from './config.js'

// ── Paths ─────────────────────────────────────────────────────────────
//
// /lobby/waiting            one slot: the person waiting for a Round 1 partner
// /lobby/groups/{roomId}    groups waiting to grow after Round 1
// /lobby/battles/{roomId}   teams waiting for an opponent after Round 2
// /rooms/{roomId}           one room per group (2–6 people) or battle (up to 12)
//   stage                   current round (1: pair, 2: group)
//   grid                    maze size for the current round
//   mode                    'battle' for the battle room (switched off)
//   ended                   'peace' if no opponent ever arrived
//   changes/{pushId}        battle: every team change {uid, from, to, by, at}
//   bounces/{uid}           battle: latest bounce for that player {x, y, id} (where to land)
//   next                    set when this group has merged into another room
//   players/{uid}           name, slot, x, y, vx, vy, stage, ready
//                           (+ battle: team (current), startTeam, teamSize, convertedAt)
//   links/{stage}/{a__b}    true once those two balls have touched this round
//   found/{stage}           true once everyone is linked into one group
//   stageAt                 when the current round began (for backstage)
//   players/{uid}/gone      set when that phone disconnects (group carries on)
//   removed/{uid}           backstage removed this player (no rejoining)
//   winner                  backstage ended the battle: 'red' | 'blue' | 'tie'
//
// /lobby/session            { open, startedAt, epoch } — backstage start gate
// /lobby/people/{uid}       people not in a room yet: { name, since, alone?, let?, room? }
// /lobby/finished/{uid}     people who have reached the results: { name, at }
// /lobby/moves/{uid}        backstage moved someone waiting for a partner: roomId
// /lobby/rooms/{roomId}     index of rooms (createdAt), so backstage can list them
//                           (the rules let anyone read one room, not the whole list)
//
// Each round's maze seed is `${roomId}-${stage}`, so nothing needs storing.
// (Everything lives under /lobby and /rooms, which the existing rules allow.)

const lobbyRef  = ()          => ref(db, 'lobby/waiting')
const groupsRef = ()          => ref(db, 'lobby/groups')
const roomRef   = (id)        => ref(db, `rooms/${id}`)
const playerRef = (id, uid)   => ref(db, `rooms/${id}/players/${uid}`)

// Create a room and list it in the backstage index
export async function createRoom(id, data) {
  await set(roomRef(id), data)
  await set(ref(db, `lobby/rooms/${id}`), data.createdAt || Date.now())
}

export function newPlayer(name, slot) {
  return { name, slot, x: 0, y: 0, stage: 0, ready: 0 }
}

// Players that are really present (a stray position write can leave a
// half-made node behind; anything without a name doesn't count).
export function presentPlayers(room) {
  const out = {}
  for (const [uid, p] of Object.entries(room?.players || {})) {
    if (p && p.name && !p.gone) out[uid] = p
  }
  return out
}

export function seedFor(roomId, stage) {
  return `${roomId}-${stage}`
}

// ── Round 1 matchmaking ───────────────────────────────────────────────
//
//   Player A arrives → picks a fresh roomId → writes {uid, name, roomId}
//                      to lobby/waiting → watches rooms/{roomId}
//   Player B arrives → transaction claims the slot (clears it)
//                      → creates the room with both players
//   Player A sees the room appear → paired
//
// Returns { matched: Promise<roomId>, cancel() }

export function joinLobby(uid, name) {
  const myRoomId = push(ref(db, 'rooms')).key
  let role = null
  let stopWatching = () => {}

  const matched = (async () => {
    let partner = null

    const result = await runTransaction(lobbyRef(), (current) => {
      if (current === null || current.uid === uid) {
        role = 'a'
        partner = null
        return { uid, name, roomId: myRoomId }
      }
      role = 'b'
      partner = current
      return null  // clears the slot
    })

    if (!result.committed) throw new Error('Could not join the lobby.')

    // ── Player B: build the room ──
    if (role === 'b') {
      const roomId = partner.roomId
      await registerPresence(roomId, uid)
      await createRoom(roomId, {
        stage: 1,
        grid: gridFor(2),
        createdAt: Date.now(),
        stageAt: Date.now(),
        players: {
          [partner.uid]: newPlayer(partner.name, 0),
          [uid]:         newPlayer(name, 1),
        },
      })
      return roomId
    }

    // ── Player A: wait for B to build the room ──
    // (marked gone from the start: if this phone drops just as it's claimed,
    // the partner hears about it instead of waiting for someone who isn't there)
    await onDisconnect(lobbyRef()).remove()
    await onDisconnect(playerRef(myRoomId, uid)).update({ gone: serverTimestamp() })

    return new Promise((resolve, reject) => {
      let done = false
      const unsub = onValue(roomRef(myRoomId), (snap) => {
        const room = snap.val()
        if (done || Object.keys(presentPlayers(room)).length < 2) return
        done = true
        stopWatching()
        // We're out of the lobby now — don't wipe whoever waits there next
        onDisconnect(lobbyRef()).cancel()
        resolve(myRoomId)
      }, reject)
      stopWatching = () => { done = true; unsub() }
    })
  })()

  async function cancel() {
    stopWatching()

    // Remove the slot only if it's still ours
    let claimed = false
    await runTransaction(lobbyRef(), (current) => {
      if (current && current.uid === uid) { claimed = false; return null }
      claimed = true
      return current ?? null
    })

    if (role === 'a') {
      onDisconnect(lobbyRef()).cancel()
      onDisconnect(playerRef(myRoomId, uid)).cancel()
      // Someone grabbed our slot just as we left: delete the room they make,
      // so they get "The other person left." instead of waiting forever.
      if (claimed) {
        const r = roomRef(myRoomId)
        let stop = null
        stop = onValue(r, (snap) => {
          if (snap.exists()) { remove(r); if (stop) stop() }
        })
        setTimeout(() => stop && stop(), 15000)
      }
    }
  }

  return { matched, cancel, role: () => role, roomId: myRoomId }
}

// ── Queues between rounds ─────────────────────────────────────────────
//
// Two queues, both under /lobby (so the existing rules cover them):
//   lobby/groups/{roomId}   groups waiting to grow after Round 1
//                           (pair + pair → 4)
//   lobby/battles/{roomId}  teams waiting for an opponent after Round 2
//                           (any two teams)
//
// A group's leader calls joinQueue(). In one transaction it either claims
// the longest-waiting compatible entry (removing it) → { partnerRoomId,
// partnerStage }, or adds itself → { waiting: true }.

export async function joinQueue(queue, roomId, size, stage, compatible) {
  let claimed = null
  const qRef = ref(db, `lobby/${queue}`)

  const result = await runTransaction(qRef, (current) => {
    const entries = current || {}
    claimed = null

    // Already queued (e.g. a new leader taking over) — keep waiting
    if (entries[roomId]) return entries

    const candidates = Object.entries(entries)
      .filter(([id, e]) => id !== roomId && e && compatible(e.size, size))
      .sort((x, y) => x[1].since - y[1].since)

    if (candidates.length) {
      const [id, e] = candidates[0]
      claimed = { partnerRoomId: id, partnerStage: e.stage }
      delete entries[id]
      return entries
    }

    entries[roomId] = { size, stage, since: Date.now() }
    return entries
  })

  if (!result.committed) throw new Error('Could not join the queue.')
  if (claimed) return claimed

  // If this phone drops while queued, take the group out of the queue
  onDisconnect(ref(db, `lobby/${queue}/${roomId}`)).remove()
  return { waiting: true }
}

// Leave the queue if still in it. Returns true if we were still waiting,
// false if another group claimed us in the meantime.
export async function leaveQueue(queue, roomId) {
  let wasWaiting = false
  await runTransaction(ref(db, `lobby/${queue}/${roomId}`), (current) => {
    wasWaiting = !!current
    return null
  })
  onDisconnect(ref(db, `lobby/${queue}/${roomId}`)).cancel()
  return wasWaiting
}

// Growth: the claimer builds the merged room and points both old rooms at it.
export async function createMergedRoom(myRoomId, myRoom, partnerRoomId, partnerStage) {
  const partnerRoom = (await get(roomRef(partnerRoomId))).val()
  const fresh = await readRoom(myRoomId).catch(() => null)
  if (Object.keys(presentPlayers(fresh)).length) myRoom = fresh
  const everyone = [
    ...Object.entries(presentPlayers(myRoom)),
    ...Object.entries(presentPlayers(partnerRoom)),
  ]

  const newId = push(ref(db, 'rooms')).key
  const players = {}
  everyone.forEach(([uid, p], i) => { players[uid] = carryPlayer(p, i, presentPlayers(myRoom)[uid] ? myRoomId : partnerRoomId) })

  await createRoom(newId, {
    stage: Math.max(myRoom.stage || 0, partnerStage || 0) + 1,
    grid: gridFor(everyone.length),
    createdAt: Date.now(),
    stageAt: Date.now(),
    players,
  })
  await forwardDropped([myRoom, partnerRoom], newId)
  await update(roomRef(myRoomId), { next: newId })
  if (partnerRoom) await update(roomRef(partnerRoomId), { next: newId })
  return newId
}

// Anyone whose phone had dropped out when their pair was joined to another:
// leave word of where the group went (their old room may be gone by the time
// they're back)
export async function forwardDropped(rooms, newId) {
  const changes = {}
  for (const room of rooms) {
    for (const [uid, p] of Object.entries(room?.players || {})) if (p?.name && p.gone) changes[uid] = newId
  }
  if (Object.keys(changes).length) await update(ref(db, 'lobby/moves'), changes)
}
export async function takeForward(uid) {
  const room = (await get(ref(db, `lobby/moves/${uid}`))).val()
  if (room) await clearMove(uid)
  return room
}

// Battle: the claiming team is Red, the waiting team is Blue.
export async function createBattleRoom(myRoomId, myRoom, partnerRoomId) {
  const partnerRoom = (await get(roomRef(partnerRoomId))).val()
  const red  = Object.entries(presentPlayers(myRoom))
  const blue = Object.entries(presentPlayers(partnerRoom))

  const newId = push(ref(db, 'rooms')).key
  const players = {}
  red.forEach(([uid, p], i)  => { players[uid] = battlePlayer(p.name, i, 'red',  red.length) })
  blue.forEach(([uid, p], i) => { players[uid] = battlePlayer(p.name, i, 'blue', blue.length) })

  await createRoom(newId, {
    mode: 'battle',
    stage: config.battleRound,
    grid: gridFor(red.length + blue.length),
    createdAt: Date.now(),
    stageAt: Date.now(),
    players,
  })
  await update(roomRef(myRoomId), { next: newId })
  if (partnerRoom) await update(roomRef(partnerRoomId), { next: newId })
  return newId
}

// A player moving into a merged group keeps their pair colour and pair
// (no colour yet, if backstage joined them early: still a pair, by their old room)
export function carryPlayer(p, slot, fromRoomId = null) {
  return {
    ...newPlayer(p.name, slot),
    ...(p.colour ? { colour: p.colour } : {}),
    ...(p.pair || fromRoomId ? { pair: p.pair || fromRoomId } : {}),
  }
}

// A player in the battle room. startTeam never changes; team does.
export function battlePlayer(name, slot, team, teamSize) {
  return { ...newPlayer(name, slot), team, startTeam: team, teamSize }
}

// Move the room on to the next round (only if it's still on `fromStage`),
// sizing the maze for whoever is still there. Nobody is writing positions
// between rounds, so a whole-room transaction is cheap here.
export async function advanceStage(roomId, fromStage) {
  await runTransaction(roomRef(roomId), (room) => {
    if (!room || room.stage !== fromStage) return room
    room.stage = fromStage + 1
    room.grid = gridFor(Object.keys(presentPlayers(room)).length)
    room.stageAt = Date.now()
    return room
  })
}

// No opponent turned up: end this group's game peacefully.
export function endPeacefully(roomId) {
  return update(roomRef(roomId), { ended: 'peace' })
}

// ── Room membership ───────────────────────────────────────────────────

// Calls onUpdate(snapshot) on every change. Returns an unsubscribe function.
export function watchRoom(roomId, onUpdate) {
  return onValue(roomRef(roomId), onUpdate)
}

// Register "mark me gone if my phone drops" for this room. The record stays
// (so backstage can show who dropped out), but presentPlayers() skips it.
export function registerPresence(roomId, uid) {
  return onDisconnect(playerRef(roomId, uid)).update({ gone: serverTimestamp() })
}

// Put my player record back after a brief connection drop. If the record is
// still there (marked gone), just clear the mark so team/ready are kept.
export async function rejoin(roomId, uid, player, existing) {
  await registerPresence(roomId, uid)
  if (existing && existing.name) await update(playerRef(roomId, uid), { gone: null })
  else await set(playerRef(roomId, uid), newPlayer(player.name, player.slot))
}

// A room I was on my way to doesn't list me (I'd dropped out just as it was
// made): add myself. Counts as ready, so nobody waits for me.
export async function addSelf(roomId, uid, room, { name, colour, pair }) {
  const slots = Object.values(room.players || {}).map(p => p?.slot ?? 0)
  await update(playerRef(roomId, uid), {
    ...newPlayer(name, slots.length ? Math.max(...slots) + 1 : 0),
    ready: room.stage, gone: null,
    ...(colour ? { colour } : {}), ...(pair ? { pair } : {}),
  })
}

// Calls cb(true | false) as this phone's connection comes and goes
export function watchConnection(cb) {
  return onValue(ref(db, '.info/connected'), (snap) => cb(!!snap.val()))
}

// Who's in the partner slot (so someone waiting notices if they've lost it)
export function watchWaiting(cb) {
  return onValue(lobbyRef(), (snap) => cb(snap.val()))
}

export async function readRoom(roomId) {
  return (await get(roomRef(roomId))).val()
}

// Somewhere for the odd one out: a pair waiting for another pair, or else the
// smallest group still playing Round 2 with room for one more. null = nowhere yet.
export async function findGroupFor() {
  const queue = (await get(groupsRef())).val() || {}
  for (const [id, e] of Object.entries(queue).sort((a, b) => a[1].since - b[1].since)) {
    if (e?.size !== 2) continue
    const room = await readRoom(id)
    if (room && !room.next && Object.keys(presentPlayers(room)).length === 2) return id
  }
  const ids = Object.keys((await get(ref(db, 'lobby/rooms'))).val() || {})
  const rooms = await Promise.all(ids.map(async (id) => ({ id, room: await readRoom(id) })))
  const open = rooms.filter(({ room }) => room && !room.next && !room.ended && room.mode !== 'battle' &&
      room.stage === config.lastLinkRound && !room.found?.[room.stage])
    .map(({ id, room }) => ({ id, size: Object.keys(presentPlayers(room)).length }))
    .filter(r => r.size >= 2 && r.size < config.maxGroupByHand)
    .sort((a, b) => a.size - b.size)
  return open[0]?.id || null
}

// Leave a room: drop my record; if nobody's left, delete the room.
export async function leaveRoom(roomId, uid) {
  await onDisconnect(playerRef(roomId, uid)).cancel()
  await remove(playerRef(roomId, uid))
  const room = (await get(roomRef(roomId))).val()
  if (!room || Object.keys(presentPlayers(room)).length === 0) {
    await remove(roomRef(roomId))
    await remove(ref(db, `lobby/rooms/${roomId}`))
    await remove(ref(db, `lobby/groups/${roomId}`))
    await remove(ref(db, `lobby/battles/${roomId}`))
  }
}

// ── Writes during play ────────────────────────────────────────────────

// Position (cells) and velocity (cells/s), tagged with the round
export function writePosition(roomId, uid, stage, x, y, vx, vy) {
  update(playerRef(roomId, uid), { x, y, vx, vy, stage })
}

export function writeReady(roomId, uid, stage) {
  set(ref(db, `rooms/${roomId}/players/${uid}/ready`), stage)
}

export function linkKey(a, b) {
  return a < b ? `${a}__${b}` : `${b}__${a}`
}

export function writeLink(roomId, stage, a, b) {
  set(ref(db, `rooms/${roomId}/links/${stage}/${linkKey(a, b)}`), true)
}

export function writeFound(roomId, stage) {
  set(ref(db, `rooms/${roomId}/found/${stage}`), true)
}

// Battle: `uid` lost a collision and joins team `to`. Only happens if they
// are still on `from` (so two phones can't both flip the same player).
// Every change is logged for the ending (and a later finale).
export async function convertPlayer(roomId, uid, from, to, by) {
  const res = await runTransaction(ref(db, `rooms/${roomId}/players/${uid}/team`),
    (team) => (team === from ? to : undefined))
  if (!res.committed) return false
  await update(roomRef(roomId), {
    [`players/${uid}/convertedAt`]: serverTimestamp(),
    [`changes/${push(ref(db, 'rooms')).key}`]: { uid, from, to, by, at: serverTimestamp() },
  })
  return true
}

// Battle: a head-on tie bounces both apart. `uid` moves straight to (x, y)
// (in cells), stopping at walls. Absolute spots, so the bounce still comes
// out right if the two rolled past each other while it was on its way.
// Returns the bounce id.
export function writeBounce(roomId, uid, x, y) {
  const id = push(ref(db, 'rooms')).key
  set(ref(db, `rooms/${roomId}/bounces/${uid}`), { x, y, id })
  return id
}

// Server time (for conversion immunity, which compares server timestamps)
let serverOffset = 0
onValue(ref(db, '.info/serverTimeOffset'), (snap) => { serverOffset = snap.val() || 0 })
export const serverNow = () => Date.now() + serverOffset

// ── Start gate, holding, left alone (backstage) ──────────────────────

const sessionRef = ()    => ref(db, 'lobby/session')
const personRef  = (uid) => ref(db, `lobby/people/${uid}`)

// Calls onUpdate(session or null) on every change. Returns unsubscribe.
export function watchSession(onUpdate) {
  return onValue(sessionRef(), (snap) => onUpdate(snap.val()))
}

// Put myself on the backstage list (gate / holding, or alone after a
// partner left). Removed automatically if my phone drops.
export async function joinPeople(uid, name, alone = false) {
  await onDisconnect(personRef(uid)).remove()
  await set(personRef(uid), { name, since: serverTimestamp(), ...(alone ? { alone: true } : {}) })
}

export async function leavePeople(uid) {
  await onDisconnect(personRef(uid)).cancel()
  await remove(personRef(uid))
}

// Calls onUpdate(person or null) whenever backstage changes my entry.
export function watchPerson(uid, onUpdate) {
  return onValue(personRef(uid), (snap) => onUpdate(snap.val()))
}

// Finished (got to the results at the end): kept for the whole session, so
// backstage can count them even after a phone is put away. Reset clears it.
export function writeFinished(uid, name) {
  return set(ref(db, `lobby/finished/${uid}`), { name, at: serverTimestamp() })
}
export function clearFinished(uid) {
  return remove(ref(db, `lobby/finished/${uid}`))
}

// Backstage put me in a group while I was waiting for a partner:
// /lobby/moves/{uid} = the room to go to
export function watchMove(uid, onMove) {
  return onValue(ref(db, `lobby/moves/${uid}`), (snap) => { if (snap.val()) onMove(snap.val()) })
}
export function clearMove(uid) {
  return remove(ref(db, `lobby/moves/${uid}`))
}

export async function readSession() {
  return (await get(sessionRef())).val()
}

// ── Finale recordings ─────────────────────────────────────────────────
//
// /lobby/finale/{gameId}      one recorded game (gameId = its room id);
//                             kept for the whole session (rooms get deleted),
//                             cleared by Reset
//   kind                      'battle' | 'peace'
//   seed, grid                to redraw the maze
//   at                        when it started (server time)
//   result                    the closing line ("Everyone is Blue." …)
//   players/{uid}
//     name, startTeam         (startTeam absent for a peaceful group)
//     path/{c0000…}           chunks of [t, x, y, t, x, y, …]: t in tenths of a
//                             second since the round began, x/y in tenths of a cell
//     switches                [t, x, y, team, …] each time they changed team
//
// Each phone writes only its own player record, a chunk at a time.

const finaleRef = (gameId, rest = '') => ref(db, `lobby/finale/${gameId}${rest}`)

export function writeGameInfo(gameId, info) {
  return update(finaleRef(gameId), { ...info, at: serverTimestamp() })
}

export function writeGameResult(gameId, result) {
  return update(finaleRef(gameId), { result })
}

export function writeRecordedPlayer(gameId, uid, name, startTeam) {
  return update(finaleRef(gameId, `/players/${uid}`), { name, ...(startTeam ? { startTeam } : {}) })
}

export function writePathChunk(gameId, uid, index, numbers) {
  return set(finaleRef(gameId, `/players/${uid}/path/c${String(index).padStart(4, '0')}`), numbers)
}

export function writeSwitches(gameId, uid, numbers) {
  return set(finaleRef(gameId, `/players/${uid}/switches`), numbers)
}

// ── Pair colour, the group question ───────────────────────────────────
//
// rooms/{roomId}/colour              the colour the pair is choosing (either can tap)
// rooms/{roomId}/players/{uid}       colour, pair (the pair's room id), colourReady,
//                                    together ("I found my partner"), pick, travelled (cells rolled),
//                                    discussed (old question screen)

export function writeRoomColour(roomId, colour) {
  return set(ref(db, `rooms/${roomId}/colour`), colour)
}

export function writeColourReady(roomId, uid, colour, pair = roomId) {
  return update(playerRef(roomId, uid), { colour, pair, colourReady: true })
}

// "I found my partner": sitting together in the room (after Round 1)
export function writeTogether(roomId, uid) {
  return set(ref(db, `rooms/${roomId}/players/${uid}/together`), true)
}

// How far my dot rolled in the last round, in cells (for the share of the work)
export function writeTravelled(roomId, uid, cells) {
  return set(ref(db, `rooms/${roomId}/players/${uid}/travelled`), Math.round(cells * 10) / 10)
}

// The private colour pick (after Round 1)
export function writePick(roomId, uid, colour) {
  return set(ref(db, `rooms/${roomId}/players/${uid}/pick`), colour)
}

// The pair leader writes the colour verdict once (first one wins)
export function writeVerdict(roomId, verdict) {
  return runTransaction(ref(db, `rooms/${roomId}/verdict`), (cur) => cur || verdict)
}

// Read the secret message and went to the middle of the room
export function writeLeft(roomId, uid) {
  return set(ref(db, `rooms/${roomId}/players/${uid}/left`), true)
}

export function writeDiscussed(roomId, uid) {
  return set(ref(db, `rooms/${roomId}/players/${uid}/discussed`), true)
}

// ── The big maze ──────────────────────────────────────────────────────
//
// /lobby/session/final               { open, roomId, seed, grid, at } (backstage)
// /rooms/{finalRoomId}/players/{uid} name, colour, x, y, done, gone
//
// Each phone writes only its own record; only the projector reads them all.

export async function joinFinal(roomId, uid, name, colour, x, y) {
  const r = ref(db, `rooms/${roomId}/players/${uid}`)
  await onDisconnect(r).update({ gone: serverTimestamp() })
  await set(r, { name, colour: colour || null, x, y, done: false })
}

// Everyone on the way back (each phone draws the others)
export function watchFinalPlayers(roomId, cb) {
  return onValue(ref(db, `rooms/${roomId}/players`), (snap) => cb(snap.val()))
}

export function writeFinalPosition(roomId, uid, x, y) {
  update(ref(db, `rooms/${roomId}/players/${uid}`), { x, y, gone: null })
}

// Reset: stop "mark me gone" for the big maze (its room is being cleared)
export function leaveFinal(roomId, uid) {
  return onDisconnect(ref(db, `rooms/${roomId}/players/${uid}`)).cancel()
}

export function writeFinalDone(roomId, uid) {
  return update(ref(db, `rooms/${roomId}/players/${uid}`), { done: true, doneAt: serverTimestamp(), gone: null })
}
