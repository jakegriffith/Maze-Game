import { config } from './config.js'
import { createGame, slotCell, teamCell } from './game.js'
import { createPadInput } from './input.js'
import { createTuningPanel } from './tuning.js'
import { showScreen, hideAllScreens } from './router.js'
import { keepScreenOn } from './wakelock.js'

// phone.html        → two-player game
// phone.html?solo   → solo tuning demo
// (The laptop QR screen is index.html — see display.js)

const isSolo = new URLSearchParams(window.location.search).has('solo')

keepScreenOn()   // after the first tap, the screen stays on (where supported)

if (isSolo) {
  runSolo()
} else {
  runMultiplayer()
}

// ── SOLO MODE ─────────────────────────────────────────────────────────

function runSolo() {
  const mazeCanvas = document.getElementById('maze-canvas')
  const padCanvas  = document.getElementById('pad-canvas')
  const winOverlay = document.getElementById('win-overlay')
  const newMazeBtn = document.getElementById('new-maze-btn')

  const sizeCanvases = () => sizeGameCanvases(mazeCanvas, padCanvas)

  sizeCanvases()

  const game  = createGame(mazeCanvas, () => winOverlay.classList.add('visible'), 'solo')
  const input = createPadInput(padCanvas)
  game.start(config.seed)

  window.addEventListener('resize', () => { sizeCanvases(); game.resize(); input.draw() })

  newMazeBtn.addEventListener('click', () => {
    config.seed = String(Math.random()).slice(2)
    winOverlay.classList.remove('visible')
    game.restart(config.seed)
  })

  let lastTs = null
  function loop(ts) {
    if (lastTs === null) lastTs = ts
    const dt = Math.min((ts - lastTs) / 1000, 0.05)
    lastTs = ts
    const { dx, dy } = input.getDirection()
    game.setDirection(dx, dy)
    game.step(dt)
    game.draw()
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  createTuningPanel((fullRebuild) => {
    if (fullRebuild) {
      winOverlay.classList.remove('visible')
      sizeCanvases()
      game.start(config.seed)
      input.draw()
    }
  })
}

// ── MULTIPLAYER MODE ──────────────────────────────────────────────────
//
// Phone journey:
//   name → "Waiting for someone." → ROUND 1 (pair, anonymous)
//   → "You found someone." → their name → "you took X to find them"
//   → "Call out Sam's name…" → both press "I found my partner"
//   → each picks a colour; neither is approved; they're given another
//   → "Waiting for another pair." (≤ 60 s) → ROUND 2 (the two pairs, 4)
//   → "You contributed 23.4% of your group's work" → let go from the company
//   → "Please return to your seat." → the ending (started from backstage)
//
// Touching someone links you. You only see the people you're linked with (and
// in Round 2, always your partner). A round ends when everyone is linked.
// If nobody is ready to join within config.mergeWaitSeconds, a pair carries on
// as it is. The maze grows with the number of players.
// (An old battle, Red vs Blue, follows Round 2 if config.battleEnabled.)
//
// Backstage (backstage.html) runs the session: after entering a name you wait
// at the gate ("Waiting for the game to begin.") until Start, or in Holding
// ("Waiting to be let in.") if you arrive later. Backstage can also pair,
// merge, start battles, end rounds, remove people and reset everything.

async function runMultiplayer() {
  const { mountEntry }        = await import('./screens/entry.js')
  const { mountWaiting }      = await import('./screens/waiting.js')
  const { mountInstructions } = await import('./screens/instructions.js')
  const { mountSeek, SEEK_WAIT } = await import('./screens/round2.js')
  const { mountGroup }       = await import('./screens/group.js')
  const { mountBattle, ENDING_ALL, ENDING_MOSTLY, ENDING_EVEN, ENDING_STARTED } = await import('./screens/battle.js')
  const { mountMessage }      = await import('./screens/message.js')
  const { mountColour, decideColour, VERDICT_TAKEN, VERDICT_GIVEN, VERDICT_WON, VERDICT_LOST, COLOUR_WAIT } = await import('./screens/colour.js')
  const { mountQuestion, WAIT_FOR_GROUP, QUESTION_TITLE, QUESTION_TEXT } = await import('./screens/question.js')
  const { FINAL_WAIT } = await import('./screens/final.js')
  // Animated moments between the rounds (src/scenes/). Each one has a plain
  // screen to fall back on, so a scene that fails can never stop the game.
  const arrive = await import('./scenes/arrive.js')
  const { meeting } = await import('./scenes/meeting.js')
  const { bloom } = await import('./scenes/bloom.js')
  const four = await import('./scenes/four.js')
  const { circle } = await import('./scenes/circle.js')
  const { light, LIGHT_START } = await import('./scenes/light.js')
  const { currentScene, joinNames } = await import('./scenes/kit.js')
  const { alone } = await import('./scenes/alone.js')
  const { rejected } = await import('./scenes/rejected.js')
  const W = await import('./whispers.js')
  const { playEnding } = await import('./ending.js')
  const { remember, forget, recall } = await import('./memory.js')
  const { setLost, setAway } = await import('./scenes/holding.js')
  const seatedLine = (names) => `You’ve been placed with ${joinNames(names)}. We’re finding the rest of your group.`
  const scene = (play, fallback) => {
    try { return play() } catch (err) { console.error(err); fallback(); return null }
  }

  const screen = (id) => document.getElementById(`screen-${id}`)

  // Words on the resting screens before Round 1 (under your sleeping dot)
  const REST_GATE    = 'Please rest here while we admit everyone.'
  const REST_LET_IN  = 'Please rest here. You’ll be admitted shortly.'
  const REST_PAIRING = 'Please rest here. We’re finding someone for you.'

  // No connection at all
  const OFFICE_LABEL = 'We can’t reach head office.'
  const OFFICE_BODY  = 'Check your Wi-Fi or cell signal, then try again.'

  function showMessage(opts) {
    screen('message').classList.toggle('screen-dark', !!opts.dark)   // white on black (the ending)
    mountMessage(screen('message'), opts)
    showScreen('message')
  }

  // ── Firebase not set up yet? Say so instead of crashing ────────────
  const { firebaseConfig } = await import('./firebase-config.js')
  if (!firebaseConfig.apiKey || String(firebaseConfig.apiKey).startsWith('PASTE')) {
    showMessage({
      label: 'Not connected yet.',
      body: 'Firebase hasn’t been set up.\nSee the README.',
    })
    return
  }

  let signIn, mp
  try {
    ({ signIn } = await import('./firebase.js'))
    mp = await import('./multiplayer.js')
  } catch (err) {
    console.error(err)
    showMessage({
      label: OFFICE_LABEL,
      body: OFFICE_BODY,
      button: 'Try again',
      onButton: () => location.reload(),
    })
    return
  }

  // ── State ──────────────────────────────────────────────────────────
  const S = {
    uid: null,
    name: null,
    roomId: null,
    room: null,          // latest room snapshot
    unsubRoom: null,
    lobby: null,
    mySlot: undefined,   // start spot in the current room
    otherNames: [],      // names of everyone else in the room
    phase: 'entry',      // entry | signing-in | lobby | joining | intro | ready-wait
                         // | playing | found | seek | seek-wait | colour | colour-wait
                         // | bloom | merge-wait | rejected | ended | finished | left
    stage: 0,            // round this phone is on
    linked: new Set(),   // people I've already written a link with this round
    foundWritten: 0,
    mergeKey: null,      // the merge this phone is running as group leader
    mergeTimers: [],
    battle: false,       // this round is the Red vs Blue battle
    decided: new Set(),  // battle: players I'm touching and have already judged
    myTeam: null,        // battle: my team as last seen (to notice a change)
    lastBounce: null,    // battle: id of the last bounce I applied
    noticeTimer: null,
    notice: null,        // battle: the line shown above the pad, if any
    travelled: null,     // how far my dot rolled in Round 2 (cells)
    trail: null,         // Round 1: { start, pts: { uid: [{ t, x, y }] } } (see partnerTrails)
    colour: null,        // my pair's colour, once chosen
    rec: null,           // finale recording of this round (battle, or the last round in case it ends peacefully)
    battlePlayers: {},   // battle: latest player records
    session: null,       // /lobby/session (backstage start gate)
    unsubSession: null,
    epoch: undefined,    // session epoch first seen; a change means Reset
    pair: null,          // the pair I belong to (its room's id)
    odd: false,          // placed into a group on my own (no partner of my own)
    done: false,         // let go: on the offboarding screen
    addedTo: null,       // a room I've added myself to (see onRoom)
    roster: null,        // Round 2: who's in the maze with me, to notice someone new
    readyTimer: null,    // goes ahead if I never tap Ready
    replaceTimer: null,  // asks for a new partner if I don't
    oddTimer: null,      // no partner yet: look for a group to join
    unsubSlot: null,     // watching my place in the partner slot
    gen: 0,              // bumps on every Reset
    inPeople: false,     // listed in /lobby/people (gate, holding, alone)
    unsubPerson: null,
    digTimer: null,      // the small dig above the pad (Round 1)
    secretTimer: null,   // the secret "wrong group" message (switched off)
    remindTimer: null,   // "now's a good time" in the circle (got it in the maze)
    secretGot: null,     // 'maze' | 'circle' once it has come
    stayer: false,       // the one in the group who never gets the secret
    whisperSeen: null,   // last /lobby/session/whisperNow seen (backstage "send now")
    circle: null,        // the circle scene, while the group talks
    ending: null,        // the ending, once it's playing (then the red moon, until Reset)
    endingId: undefined, // last /lobby/session/ending seen
  }

  const debug = new URLSearchParams(location.search).has('debug')
  const mazeCanvas = document.getElementById('maze-canvas')
  const padCanvas  = document.getElementById('pad-canvas')
  let game  = null
  let input = null
  let loopId = 0
  let posWriteTs = 0
  if (debug) window.__room = () => ({ id: S.roomId, uid: S.uid, room: S.room, phase: S.phase, notice: S.notice, bounced: S.lastBounce })
  if (debug) window.__trails = () => partnerTrails(performance.now())

  // ── Coming back after a reload ─────────────────────────────────────

  // What to remember (see memory.js). Called whenever any of it changes.
  function note() {
    if (!S.uid || !S.name || !S.epoch) return
    remember({ uid: S.uid, name: S.name, wish: S.wish, epoch: S.epoch, roomId: S.roomId, colour: S.colour, pair: S.pair, done: S.done })
  }

  const patient = (promise, seconds) => Promise.race([promise,
    new Promise((_, no) => setTimeout(() => no(new Error('Took too long.')), seconds * 1000))])

  async function comeBack(me) {
    S.phase = 'returning'
    mountWaiting(screen('waiting'), `Welcome back, ${me.name}. We’ve kept your place.`)
    showScreen('waiting')
    try {
      const uid = await patient(signIn(), 15)
      const session = await patient(mp.readSession(), 15)
      if (uid !== me.uid || session?.epoch !== me.epoch) { forget(); return goToEntry() }
      Object.assign(S, { uid, name: me.name, wish: me.wish || '', epoch: me.epoch, session, colour: me.colour || null, pair: me.pair || null })
      watchConnection()
      S.endingId = null                                      // so an ending is news to this page: straight to the moon
      let room = !session.ending && !me.done && me.roomId ? await patient(mp.readRoom(me.roomId), 15) : null
      if (!room && !session.ending && !me.done) {               // the group may have moved on without me
        const went = await patient(mp.takeForward(uid), 15)
        if (went) { me.roomId = went; room = await patient(mp.readRoom(went), 15) }
      }
      S.phase = 'joining'
      if (me.done && !session.ending) holdAgain()
      else if (room && !room.removed?.[uid]) {
        S.mySlot = room.players?.[uid]?.slot
        enterRoom(me.roomId)
      } else if (!session.ending) enterGate()
      S.unsubSession = mp.watchSession(onSession)
    } catch (err) {
      console.error(err)
      S.phase = 'entry'
      showMessage({ label: OFFICE_LABEL, body: OFFICE_BODY, button: 'Try again', onButton: () => location.reload() })
    }
  }

  // Already let go: back to the twirling dots
  function holdAgain() {
    S.phase = 'rejected'
    S.done = true
    note()
    mp.writeFinished(S.uid, S.name).catch(console.error)
    scene(() => rejected({
      colour: S.colour || config.ink, label: W.REJECT_LABEL, text: '',
      hold: { title: W.SEAT, note: W.OFFBOARDING }, holdNow: true,
    }), () => showMessage({ label: W.SEAT, body: W.OFFBOARDING }))
  }

  // ── This phone's own connection ────────────────────────────────────

  let connection = null
  function watchConnection() {
    if (connection) return
    connection = { up: null, timer: null }
    mp.watchConnection((up) => {
      const was = connection.up
      connection.up = up
      clearTimeout(connection.timer)
      if (up) {
        setLost(false)
        // back: our place in the queue for another pair was lost, so take a new one
        if (was === false && S.phase === 'merge-wait') {
          S.mergeTimers.forEach(clearTimeout)
          S.mergeTimers = []
          S.mergeKey = null
          recheck()
        }
        return
      }
      if (S.ending) return                                   // never over the last picture
      connection.timer = setTimeout(() => {
        if (!connection.up && !S.ending && !['entry', 'signing-in'].includes(S.phase)) setLost(true)
      }, config.lostSeconds * 1000)
    })
  }

  // Opened again in the middle of things? Carry on where this phone left off
  const before = recall()
  if (before) comeBack(before)
  else goToEntry()

  // ── Entry ──────────────────────────────────────────────────────────

  function goToEntry() {
    forget()
    S.done = false
    S.pair = null
    clearWhispers()
    dropPerson()
    leaveCurrentRoom()
    S.phase = 'entry'
    mountEntry(screen('entry'), onNameSubmit)
    showScreen('entry')
  }

  async function onNameSubmit(name, wish) {
    if (S.phase !== 'entry') return   // ignore double-taps
    S.phase = 'signing-in'
    S.name = name
    S.wish = wish || ''
    mountWaiting(screen('waiting'), 'Checking you in…')
    showScreen('waiting')
    try {
      if (!S.uid) S.uid = await patient(signIn(), 15)
    } catch (err) {
      console.error(err)
      S.phase = 'entry'
      showMessage({
        label: OFFICE_LABEL,
        body: OFFICE_BODY,
        button: 'Try again',
        onButton: () => onNameSubmit(name, wish),
      })
      return
    }
    watchConnection()
    if (!S.unsubSession) S.unsubSession = mp.watchSession(onSession)
    enterGate()
  }

  // ── Start gate / holding (run from backstage) ──────────────────────

  function onSession(session) {
    S.session = session
    const epoch = session?.epoch ?? null
    if (S.epoch === undefined) S.epoch = epoch
    else if (epoch !== S.epoch) { S.epoch = epoch; onReset(); return }
    note()
    if (followEnding(session?.ending || null)) return
    if (S.phase === 'gate') { showGate(); admitMyself() }
    if (S.phase === 'final-wait' && session?.final?.open) finalIntro()
    // Backstage: "send everyone's secret message now" (within a few seconds each)
    const now = session?.whisperNow || null
    if (now && now !== S.whisperSeen) {
      S.whisperSeen = now
      if (S.secretTimer) { clearTimeout(S.secretTimer); S.secretTimer = setTimeout(fireSecret, Math.random() * 8000) }
    }
  }

  // Backstage started the ending: wherever this phone is, it plays it and
  // holds on the last picture until Reset. Returns true once it has.
  function followEnding(e) {
    const first = S.endingId === undefined
    const isNew = !!e?.id && e.id !== S.endingId
    S.endingId = e?.id || null
    if (S.ending) return true
    if (!isNew) return false
    const late = mp.serverNow() - (e.at || 0) > config.endingLateSeconds * 1000
    if (first && late) return false        // left over from earlier: someone new just arrived
    S.gen++
    clearWhispers()
    setLost(false)
    stopWaiting()
    if (S.unsubMove) { S.unsubMove(); S.unsubMove = null }
    if (S.lobby) { const l = S.lobby; S.lobby = null; l.cancel().catch(console.error) }
    dropPerson()
    leaveCurrentRoom()
    S.phase = 'ended'
    currentScene()?.stop()
    document.activeElement?.blur?.()       // put the keyboard away
    // a phone that was asleep goes straight to the last picture
    S.ending = playEnding(document.body, { buzz: true, late })
    return true
  }

  // Backstage pressed Reset: drop everything, wait at the gate again
  function onReset() {
    S.gen++
    if (S.ending) { S.ending.stop(); S.ending = null }
    S.endingId = null
    clearWhispers()
    if (S.finalRoomId) { mp.leaveFinal(S.finalRoomId, S.uid).catch(console.error); S.finalRoomId = null }
    if (['entry', 'signing-in'].includes(S.phase)) return
    stopWaiting()
    if (S.unsubMove) { S.unsubMove(); S.unsubMove = null }
    if (S.lobby) { const l = S.lobby; S.lobby = null; l.cancel().catch(console.error) }
    if (input) input.setDisabled(null)
    enterGate()
  }

  // Something vanished: was it a Reset? (Reads the session fresh.)
  async function checkReset() {
    const gen = S.gen
    let session = null
    try { session = await mp.readSession() } catch (err) { console.error(err) }
    if (S.gen !== gen) return true
    const epoch = session?.epoch ?? null
    if (S.epoch !== undefined && epoch !== S.epoch) { S.epoch = epoch; onReset(); return true }
    return false
  }

  function enterGate() {
    leaveCurrentRoom()
    setDark(false)
    mp.clearFinished(S.uid).catch(console.error)   // playing again: not finished any more
    S.colour = null
    S.pair = null
    S.odd = false
    S.done = false
    S.phase = 'gate'
    note()
    showGate()
    joinPerson(false)
    admitMyself()
  }

  // The game is on: go and find a partner (late arrivals too), whether or not
  // the dashboard is open to let me in
  function admitMyself() {
    if (S.phase !== 'gate' || !S.session?.open || S.session.ending) return
    dropPerson()
    findPartnerSoon()
  }

  // a little random pause, so a whole room let in at once doesn't all reach
  // for the pairing slot in the same instant
  function findPartnerSoon() {
    const gen = S.gen
    S.phase = 'lobby-soon'
    setTimeout(() => { if (S.gen === gen && S.phase === 'lobby-soon') findPartner() }, Math.random() * config.pairSpreadSeconds * 1000)
  }

  function showGate() {
    const label = S.session?.open ? REST_LET_IN : REST_GATE
    scene(() => arrive.rest({ name: S.name, label, onLeave: goToEntry }), () => {
      mountWaiting(screen('waiting'), label, goToEntry)
      showScreen('waiting')
    })
  }

  // List myself in /lobby/people so backstage can see me, and follow
  // what backstage decides: let me in, or put me straight into a room.
  async function joinPerson(alone) {
    dropPerson()
    S.inPeople = true
    const gen = S.gen
    try { await mp.joinPeople(S.uid, S.name, alone) } catch (err) { console.error(err) }
    if (!S.inPeople || S.gen !== gen) return
    S.unsubPerson = mp.watchPerson(S.uid, (p) => onPerson(p, alone))
  }

  async function onPerson(p, alone) {
    if (!p) {
      // Dropped off the list (connection blip or Reset): put myself back
      if (await checkReset()) return
      if (S.inPeople) mp.joinPeople(S.uid, S.name, alone).catch(console.error)
      return
    }
    if (p.room) {
      dropPerson()
      stopWaiting()
      S.odd = true      // (only matters if that room has already been through Round 1)
      enterRoom(p.room)
    } else if (p.let && !alone) {
      dropPerson()
      findPartnerSoon()
    }
  }

  function dropPerson() {
    if (S.unsubPerson) { S.unsubPerson(); S.unsubPerson = null }
    if (S.inPeople) { S.inPeople = false; mp.leavePeople(S.uid).catch(console.error) }
  }

  // ── Round 1 pairing ────────────────────────────────────────────────

  async function findPartner(attempt = 0) {
    if (typeof attempt !== 'number') attempt = 0   // called from a button (gets the click event)
    stopWaiting()
    dropPerson()
    leaveCurrentRoom()
    S.colour = null
    S.pair = null
    S.odd = false
    S.phase = 'lobby'
    note()
    const lobby = mp.joinLobby(S.uid, S.name)
    S.lobby = lobby

    // Backstage put me in a group instead (the odd one out)
    if (S.unsubMove) S.unsubMove()
    S.unsubMove = mp.watchMove(S.uid, (room) => {
      mp.clearMove(S.uid).catch(console.error)
      if (S.lobby !== lobby || S.phase !== 'lobby') return
      S.lobby = null
      stopWaiting()
      lobby.cancel().catch(console.error)
      S.odd = true
      enterRoom(room)
    })

    const leaveLobby = () => {
      stopWaiting()
      S.waitingSince = null
      S.lobby = null
      lobby.cancel().catch(console.error)
      goToEntry()
    }
    scene(() => arrive.rest({ name: S.name, label: REST_PAIRING, onLeave: leaveLobby }), () => {
      mountWaiting(screen('waiting'), REST_PAIRING, leaveLobby)
      showScreen('waiting')
    })

    waitForPartner(lobby)

    let roomId
    try {
      roomId = await lobby.matched
    } catch (err) {
      if (S.lobby !== lobby) return
      console.error(err)
      S.lobby = null
      // Busy moment (everyone pairing at once): try again by itself a few times
      if (attempt < 6) {
        const gen = S.gen
        setTimeout(() => { if (S.gen === gen && S.phase === 'lobby') findPartner(attempt + 1) }, 300 + Math.random() * 1200)
        return
      }
      showMessage({ label: OFFICE_LABEL, body: OFFICE_BODY, button: 'Try again', onButton: () => findPartner() })
      return
    }

    // Player left the waiting screen while the match was landing
    if (S.lobby !== lobby || S.phase !== 'lobby') {
      mp.leaveRoom(roomId, S.uid).catch(console.error)
      return
    }
    S.lobby = null
    stopWaiting()
    enterRoom(roomId)
  }

  // Still no partner: the dot gets up and looks around, and after a while this
  // phone looks for a group with room for one more. Also notices if its place
  // in the slot is lost (a dropped connection clears it) and takes it again.
  function waitForPartner(lobby) {
    const mine = () => S.lobby === lobby && S.phase === 'lobby'
    S.waitingSince ||= performance.now()
    const waited = () => (performance.now() - S.waitingSince) / 1000

    let lostTimer = null
    const unsub = mp.watchWaiting((w) => {
      clearTimeout(lostTimer)
      if (w?.uid === S.uid) return
      // (a few seconds' grace: normally this just means someone has claimed me)
      const check = async () => {
        if (!mine() || lobby.role() === 'b') return
        if (!lobby.role() || connection?.up === false) { lostTimer = setTimeout(check, 3000); return }
        const room = await mp.readRoom(lobby.roomId).catch(() => null)
        if (!mine() || (room && Object.keys(mp.presentPlayers(room)).length)) return
        S.lobby = null
        await lobby.cancel().catch(console.error)      // (finished first, or it would undo the new place)
        if (!S.lobby && S.phase === 'lobby') findPartner()
      }
      lostTimer = setTimeout(check, 5000 + Math.random() * 2000)
    })
    S.unsubSlot = () => { clearTimeout(lostTimer); unsub() }

    let busy = false
    S.oddTimer = setInterval(async () => {
      if (!mine()) return
      if (waited() > 12) { const sc = currentScene(); if (sc?.kind === 'arrive') sc.lookAround?.() }
      if (busy || waited() < config.oddOneOutSeconds || lobby.role() !== 'a' || connection?.up === false) return
      busy = true
      try {
        const id = await mp.findGroupFor()
        if (id && mine()) await (await import('./admin.js')).moveInto({ uid: S.uid, name: S.name, kind: 'waiting' }, id)
      } catch (err) { console.warn('No group yet:', err.message) }   // just been paired, or the group moved on
      busy = false
    }, 4000)
  }

  function stopWaiting() {
    clearInterval(S.oddTimer)
    S.oddTimer = null
    clearTimeout(S.replaceTimer)
    S.replaceTimer = null
    if (S.unsubSlot) { S.unsubSlot(); S.unsubSlot = null }
  }

  // ── Rooms ──────────────────────────────────────────────────────────

  function enterRoom(roomId) {
    if (S.unsubMove) { S.unsubMove(); S.unsubMove = null }
    S.roomId = roomId
    S.room = null
    S.phase = 'joining'
    S.waitingSince = null
    note()
    mp.registerPresence(roomId, S.uid).catch(console.error)
    S.unsubRoom = mp.watchRoom(roomId, onRoom)
  }

  function switchRoom(newRoomId) {
    leaveCurrentRoom()
    enterRoom(newRoomId)
  }

  function leaveCurrentRoom() {
    clearTimeout(S.readyTimer)
    clearGrace()
    stopLoop()
    S.mergeTimers.forEach(clearTimeout)
    S.mergeTimers = []
    S.mergeKey = null
    if (S.unsubRoom) { S.unsubRoom(); S.unsubRoom = null }
    if (S.roomId) { mp.leaveRoom(S.roomId, S.uid).catch(console.error); S.roomId = null }
    S.room = null
    S.roster = null
    S.stage = 0
    S.mySlot = undefined
  }

  // Fires whenever anything in the room changes
  function onRoom(snap) {
    if (['finished', 'left', 'entry', 'alone', 'rejected'].includes(S.phase)) return
    const room = snap.val()
    if (!room) return roomVanished()
    S.room = room

    // Backstage removed me from this room
    if (room.removed?.[S.uid]) return everyoneLeft('Your group has decided to proceed without you.')

    // This group has merged into a bigger one (or backstage moved it on)
    if (room.next) {
      if (['merge-wait', 'joining', 'playing', 'intro', 'ready-wait', 'seek', 'seek-wait', 'colour', 'colour-wait'].includes(S.phase)) switchRoom(room.next)
      return  // anyone still reading "You found…" follows when they tap Continue
    }

    const players = mp.presentPlayers(room)

    // My record vanished (a brief connection drop) — put it back
    if (!players[S.uid]) {
      if (S.mySlot !== undefined) {
        mp.rejoin(S.roomId, S.uid, { name: S.name, slot: S.mySlot }, room.players?.[S.uid]).catch(console.error)
      } else if (S.phase === 'joining' && S.addedTo !== S.roomId) {
        // Dropped out just as this group was made, so it was made without me
        S.addedTo = S.roomId
        mp.addSelf(S.roomId, S.uid, room, { name: S.name, colour: S.colour, pair: S.pair }).catch(console.error)
      }
      return
    }
    S.mySlot = players[S.uid].slot

    const ids = Object.keys(players)

    // Everyone who's still here has finished talking (checked before the
    // "alone" test: the others may already have gone on to the big maze)
    if (S.phase === 'question-wait' && ids.every(id => players[id].discussed)) return groupDone()

    // Talking in the circle: people who left fade out; the stayer stays
    if (S.phase === 'question' || S.phase === 'question-wait') return updateCircle(room, players)

    if (ids.length < 2) return partnerMissing(room)
    clearGrace()
    // (my own partner first; someone placed with us on their own has a '~' in their pair)
    const placed = (id) => String(players[id].pair || '').includes('~')
    const pairIds = ids.filter(id => !placed(id))
    S.otherNames = ids.filter(id => id !== S.uid).sort((a, b) => placed(a) - placed(b)).map(id => players[id].name)

    // Backstage ended the battle with the current standings
    if (room.winner && room.mode === 'battle') {
      return battleOver(room.winner === 'tie' ? ENDING_EVEN : ENDING_MOSTLY(cap(room.winner)), players[S.uid])
    }

    if (S.phase === 'joining') {
      // Moved into a group that has already finished this round: wait with them
      if (room.found?.[room.stage]) {
        S.stage = room.stage
        S.phase = 'found'
        if (room.stage === 1 && S.odd && !players[S.uid].colourReady) return joinThePair(room)
        return afterFound()
      }
      return goIntro(room.stage)
    }

    // Backstage ended the round before everyone tapped Ready
    if ((S.phase === 'intro' || S.phase === 'ready-wait') && room.mode !== 'battle' && room.found?.[S.stage]) {
      return onFound()
    }

    // Decided already (by backstage, if someone never picked): follow it
    if (room.verdict && S.stage === 1 && ['seek', 'seek-wait', 'colour', 'found'].includes(S.phase) && !players[S.uid].colourReady) {
      return goBloom(room.verdict, players)
    }
    if (S.phase === 'seek') {
      const keen = ids.find(id => id !== S.uid && players[id].together)
      if (keen) S.seek?.nudge(players[keen].name)
      return
    }
    if (S.phase === 'colour') return
    if (S.phase === 'seek-wait') {
      if (!players[S.uid].together) mp.writeTogether(S.roomId, S.uid).catch(console.error)   // lost in a connection drop
      else if (pairIds.every(id => players[id].together)) goColour()
      return
    }
    if (S.phase === 'colour-wait') {
      if (room.verdict) return goBloom(room.verdict, players)
      // Both have picked: the lower uid decides, once
      if (pairIds.every(id => players[id].pick) && S.uid === [...pairIds].sort()[0]) {
        const picks = Object.fromEntries(pairIds.map(id => [id, players[id].pick]))
        mp.writeVerdict(S.roomId, decideColour(S.roomId, picks)).catch(console.error)
      }
      return
    }

    if (S.phase === 'ready-wait') {
      const allReady = ids.every(id => players[id].ready === S.stage)
      if (room.stage === S.stage && allReady) startRound()
      return
    }

    if (S.phase === 'playing') {
      if (S.battle) return updateBattle(room, players)
      if (room.found?.[S.stage]) return onFound()
      updateLinks(room, players)
      return
    }

    if (S.phase === 'merge-wait' && room.ended === 'peace') return peacefulEnding()
    if (S.phase === 'merge-wait' && room.stage > S.stage) return goIntro(room.stage)

    // (also while the colour blooms: a leader who never taps Continue mustn't hold up the pair)
    if (['found', 'bloom', 'merge-wait'].includes(S.phase)) maybeLead(room, players)
  }

  // Look at the room again now, not only when something in it changes: the
  // others may all have been ready (or backstage ended the round) already
  function recheck() {
    const roomId = S.roomId
    setTimeout(() => { if (S.room && S.roomId === roomId) onRoom({ val: () => S.room }) }, 400)
  }

  // ── Round intro + ready ────────────────────────────────────────────

  function goIntro(stage) {
    stopLoop()
    S.stage = stage
    S.phase = 'intro'
    S.linked = new Set()
    S.foundWritten = 0
    S.roundStart = null
    S.travelled = null
    S.roster = new Set(Object.keys(mp.presentPlayers(S.room || {})))   // who this intro names
    const names = S.otherNames

    const label =
      stage === 1 ? 'Waiting for the other person.' : 'Waiting for everyone.'
    const leave = stage === 1 ? findPartner : null   // after Round 1 you can't walk out on your partner by accident
    const onReady = () => {
      if (S.phase !== 'intro') return
      clearTimeout(S.readyTimer)
      S.phase = 'ready-wait'
      mountWaiting(screen('waiting'), label, leave)
      showScreen('waiting')
      mp.writeReady(S.roomId, S.uid, stage)
      recheck()
    }
    // Ready inside a scene: the scene shows the waiting line itself
    const readyIn = (sc) => () => {
      if (S.phase !== 'intro') return
      clearTimeout(S.readyTimer)
      S.phase = 'ready-wait'
      if (sc && !sc.stopped && sc.setWaiting) sc.setWaiting(label)
      else { mountWaiting(screen('waiting'), label, leave); showScreen('waiting') }
      mp.writeReady(S.roomId, S.uid, stage)
      recheck()
    }

    // Never taps Ready: go ahead anyway, so nobody is kept waiting
    clearTimeout(S.readyTimer)
    let goAhead = onReady
    const roomId = S.roomId
    S.readyTimer = setTimeout(() => {
      if (S.phase === 'intro' && S.roomId === roomId && S.stage === stage) goAhead()
    }, config.autoReadySeconds * 1000)

    if (S.room.mode === 'battle') {
      const players = mp.presentPlayers(S.room)
      const myTeam = players[S.uid].team
      const mates = Object.entries(players)
        .filter(([id, p]) => id !== S.uid && p.team === myTeam).map(([, p]) => p.name)
      const opponents = Object.values(players).filter(p => p.team !== myTeam).length
      mountBattle(screen('group'), stage, myTeam, mates, opponents, onReady)
      showScreen('group')
    } else if (stage === 1) {
      // The resting dot wakes up and goes to find a friend
      let sc = null
      sc = scene(() => arrive.wake({ name: S.name, onReady: () => readyIn(sc)(), onLeave: findPartner }), () => {
        mountInstructions(screen('instructions'), S.name, onReady)
        showScreen('instructions')
      })
      if (sc) goAhead = () => readyIn(sc)()
    } else {
      // Becoming four: the other pair rolls in, the maze grows around you
      const g = groupLooks()
      const plain = () => { mountGroup(screen('group'), stage, names, onReady, g.partner?.name); showScreen('group') }
      if (!g.partner || g.others.length > 2) return plain()
      let sc = null
      sc = scene(() => four.becomeFour({
        colour: g.colour, partner: g.partner.name, myName: S.name,
        others: g.others, round: stage, onReady: () => readyIn(sc)(),
      }), plain)
      if (sc) goAhead = () => readyIn(sc)()
    }
  }

  // Who's who in my group: my colour, my partner, everyone else
  function groupLooks() {
    const players = mp.presentPlayers(S.room || {})
    const me = players[S.uid] || {}
    const ids = Object.keys(players).filter(id => id !== S.uid)
    const pid = ids.find(id => me.pair && players[id].pair === me.pair)
    const colour = me.colour || S.colour || config.ink
    return {
      colour,
      partner: pid ? { id: pid, name: players[pid].name, colour: players[pid].colour || colour } : null,
      others: ids.filter(id => id !== pid).map(id => ({ id, name: players[id].name, colour: players[id].colour || config.ink })),
    }
  }

  // ── Playing ────────────────────────────────────────────────────────

  function startRound() {
    S.phase = 'playing'
    setUpPad()
    setDark(false)

    const players = mp.presentPlayers(S.room)
    const me = players[S.uid]
    const grid = S.room.grid || config.gridSize
    S.battle = S.room.mode === 'battle'
    S.decided = new Set()
    S.myTeam = me.team || null
    S.colour = me.colour || S.colour
    S.lastBounce = S.room.bounces?.[S.uid]?.id || null
    input.setDisabled(null)
    setNotice(null)
    if (!S.battle) {
      scheduleDig()   // (the secret 'wrong group' messages are off: scheduleSecret isn't called)
    }

    // Start spot: corners/edges in finding rounds; your team's edge in the battle
    const start = S.battle
      ? teamCell(me.team, me.slot, me.teamSize, grid)
      : slotCell(me.slot, grid, grid)
    game = createGame(mazeCanvas, () => {}, start)
    game.start(mp.seedFor(S.roomId, S.stage), grid)
    game.setAccelerate(S.battle || config.accelerateAllRounds)
    S.trail = S.stage === 1 && !S.battle ? { start: performance.now(), pts: {} } : null
    S.roster ||= new Set(Object.keys(players))
    S.roundStart = performance.now()   // for the review after Round 1
    S.travelled = 0
    startRecording(me, grid)
    if (debug) window.__maze = game

    hideAllScreens()  // reveals the maze behind the overlays
    startLoop()
    if (S.battle) updateBattle(S.room, players)
    else updateLinks(S.room, players)
  }

  // Night colours for the whole phone during the big maze (pad + page behind)
  function setDark(on) {
    if (input) input.setTheme(on)
    document.documentElement.style.background = on ? config.ink : ''
    document.body.style.background = on ? config.ink : ''
  }

  // Direction pad + canvas sizes (set up once, resized every time)
  function setUpPad() {
    if (!input) {
      // One-time setup: direction pad + resize handling
      sizeGameCanvases(mazeCanvas, padCanvas)
      input = createPadInput(padCanvas)
      window.addEventListener('resize', () => {
        sizeGameCanvases(mazeCanvas, padCanvas)
        if (game) game.resize()
        input.draw()
      })
    }

    sizeGameCanvases(mazeCanvas, padCanvas)
    input.draw()
  }

  // Positions of everyone else, who I'm linked with, and whether we're done
  function updateLinks(room, players) {
    if (!game) return
    const others = {}
    for (const [id, p] of Object.entries(players)) {
      if (id !== S.uid && p.stage === S.stage) others[id] = { mx: p.x, my: p.y }
    }
    game.setOthers(others)
    if (S.trail) bufferTrail(others)
    // Someone's been added to the group: say so, or nobody would look for them
    for (const id of Object.keys(players)) {
      if (!S.roster || S.roster.has(id)) continue
      S.roster.add(id)
      setNotice(`${players[id].name} has been assigned to your group. Find them too.`, 8)
    }

    const links = Object.keys(room.links?.[S.stage] || {})
      .map(key => key.split('__'))
      .filter(([a, b]) => players[a] && players[b])
    const cluster = clusterOf(S.uid, links)

    // Draw my original partner (always, from Round 2 on: same pair) as a
    // solid ball in our colour, and anyone else I'm linked with as a thin
    // ring in their colour, joined by thin lines. Everyone else stays hidden.
    const me = players[S.uid]
    const partner = (id) => me.pair && players[id]?.pair === me.pair
    const meOr = (id) => (id === S.uid ? 'me' : id)
    const balls = []
    for (const id of Object.keys(players)) {
      if (id === S.uid) continue
      if (partner(id)) balls.push({ id, filled: true, color: players[id].colour || config.ink })
      else if (cluster.has(id)) balls.push({ id, filled: false, color: players[id].colour || config.ink })
    }
    game.setScene({
      balls,
      lines: links.filter(([a, b]) => cluster.has(a) && cluster.has(b)).map(([a, b]) => [meOr(a), meOr(b)]),
      me: { color: me.colour || config.ink },
    })

    // Everyone is in my linked group → round found (any phone may announce it)
    if (cluster.size === Object.keys(players).length && S.foundWritten !== S.stage) {
      S.foundWritten = S.stage
      mp.writeFound(S.roomId, S.stage)
    }
  }

  // Battle: everyone drawn in their current team colour. Notice my own team
  // changing, apply any bounce, and end when everyone is on one team.
  function updateBattle(room, players) {
    if (!game) return
    const me = players[S.uid]
    S.battlePlayers = players

    if (S.myTeam && me.team !== S.myTeam) {
      setNotice(`You\u2019re on ${cap(me.team)} now.`)
      recordSwitch(me.team)
    }
    S.myTeam = me.team

    const bounce = room.bounces?.[S.uid]
    if (bounce && bounce.id !== S.lastBounce) {
      S.lastBounce = bounce.id
      bounceTo(bounce.x, bounce.y)
    }

    const others = {}
    const balls = []
    for (const [id, p] of Object.entries(players)) {
      if (id === S.uid || p.stage !== S.stage) continue
      others[id] = { mx: p.x, my: p.y }
      balls.push({ id, color: config[p.team], filled: true })
    }
    game.setOthers(others)
    game.setScene({ balls, me: { color: config[me.team], ring: true } })

    // Everyone still here is on one team → it's over
    const teams = new Set(Object.values(players).map(p => p.team))
    if (teams.size === 1) battleOver(ENDING_ALL(cap(me.team)), me)
  }

  // Battle: when I touch someone from the other team, the lower uid of the
  // two judges (so phones never disagree), in this order:
  //   1. more teammates within allyRadius (counting yourself) wins
  //   2. equal: whoever is moving harder toward the other wins
  //   3. within tieMargin: no change, both bounce apart
  // The loser joins the winner's team — unless they changed team in the last
  // conversionImmunitySeconds, in which case the two just bounce apart.
  function judgeCollisions() {
    const players = S.battlePlayers
    const me = players[S.uid]
    if (!me) return
    const { mx, my } = game.getPosition()
    const { vx, vy } = game.getVelocity()
    const touching = new Set(game.touching())

    // Forget anyone I've moved apart from, so a new touch is judged afresh
    for (const id of S.decided) if (!touching.has(id)) S.decided.delete(id)

    const posOf = (id) => (id === S.uid ? { x: mx, y: my } : players[id])
    const allies = (id) => {
      const team = players[id].team
      const a = posOf(id)
      return Object.keys(players).filter(other => {
        const p = players[other]
        if (p.team !== team || (other !== S.uid && p.stage !== S.stage)) return false
        const b = posOf(other)
        return Math.hypot(a.x - b.x, a.y - b.y) <= config.allyRadius
      }).length
    }
    const immune = (p) => p.convertedAt && mp.serverNow() - p.convertedAt < config.conversionImmunitySeconds * 1000

    for (const id of touching) {
      const p = players[id]
      if (!p || p.team === me.team || S.decided.has(id) || S.uid > id) continue
      S.decided.add(id)

      const dx = p.x - mx
      const dy = p.y - my
      const d = Math.hypot(dx, dy) || 1

      let winner = null   // the uid that wins, or null for a tie
      const mineN = allies(S.uid)
      const theirN = allies(id)
      if (mineN !== theirN) {
        winner = mineN > theirN ? S.uid : id
      } else {
        const mine   = (vx * dx + vy * dy) / d                       // my speed toward them
        const theirs = ((p.vx || 0) * -dx + (p.vy || 0) * -dy) / d    // their speed toward me
        if (Math.abs(mine - theirs) >= config.tieMargin) winner = mine > theirs ? S.uid : id
      }

      const loser = winner === null ? null : winner === S.uid ? id : S.uid
      if (loser && !immune(players[loser])) {
        mp.convertPlayer(S.roomId, loser, players[loser].team, players[winner].team, winner).catch(console.error)
      } else {
        // Bounce apart: each lands bounceCells from where we met, along
        // the line between us. I move straight away; the other phone moves
        // when the bounce reaches it.
        const ux = dx / d
        const uy = dy / d
        const cx = (mx + p.x) / 2
        const cy = (my + p.y) / 2
        const b = config.bounceCells
        S.lastBounce = mp.writeBounce(S.roomId, S.uid, cx - ux * b, cy - uy * b)
        bounceTo(cx - ux * b, cy - uy * b)
        mp.writeBounce(S.roomId, id, cx + ux * b, cy + uy * b)
      }
    }
  }

  // Move straight to a spot (cells), stopping at walls
  function bounceTo(x, y) {
    const { mx, my } = game.getPosition()
    game.push(x - mx, y - my)
  }

  // A short line above the pad ("You're on Blue now."); play carries on
  function setNotice(text, seconds = config.conversionNoticeSeconds) {
    clearTimeout(S.noticeTimer)
    S.notice = text
    if (!input) return
    input.setNotice(text)
    if (text) S.noticeTimer = setTimeout(() => { S.notice = null; input.setNotice(null) }, seconds * 1000)
  }

  // ── Round 1 trails ─────────────────────────────────────────────────
  //
  // Each phone keeps a short history of where its partner has been, from
  // the positions already being shared (no extra database writes), stamped
  // with when they arrived here. Each frame it draws the part of that path
  // from (now − lag − length) to (now − lag). When the partner stops, no new
  // points arrive, so the window slides onto the spot where they stopped
  // and the trail shrinks away to nothing: it only ever shows movement.

  function bufferTrail(others) {
    const now = performance.now()
    const keep = (config.trailLagSeconds + config.trailLengthSeconds + 2) * 1000
    for (const [id, o] of Object.entries(others)) {
      const pts = (S.trail.pts[id] ||= [])
      const last = pts[pts.length - 1]
      if (last && last.x === o.mx && last.y === o.my) continue
      // They'd been still: hold the old spot until just before this move,
      // so the trail doesn't drift slowly across the time they stood still
      if (last && now - last.t > 250) pts.push({ t: now - 100, x: last.x, y: last.y })
      pts.push({ t: now, x: o.mx, y: o.my })
      // Forget what's too old to draw (keeping one point before the window)
      while (pts.length > 2 && pts[1].t < now - keep) pts.shift()
    }
  }

  function partnerTrails(now) {
    if (!S.trail || now - S.trail.start < config.trailDelaySeconds * 1000) return []
    const head = now - config.trailLagSeconds * 1000
    const span = config.trailLengthSeconds * 1000
    const tail = head - span
    const out = []
    for (const pts of Object.values(S.trail.pts)) {
      if (!pts.length || pts[0].t > head) continue
      // Where they were at time t (straight between the points we have)
      const at = (t) => {
        if (t >= pts[pts.length - 1].t) return pts[pts.length - 1]
        let i = 0
        while (pts[i + 1].t < t) i++
        const a = pts[i]
        const b = pts[i + 1]
        const k = (t - a.t) / (b.t - a.t || 1)
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
      }
      const start = Math.max(tail, pts[0].t)
      const line = [{ ...at(head), f: 0 }]
      for (let i = pts.length - 1; i >= 0; i--) {
        if (pts[i].t < head && pts[i].t > start) line.push({ x: pts[i].x, y: pts[i].y, f: (head - pts[i].t) / span })
      }
      line.push({ ...at(start), f: (head - start) / span })
      out.push(line)
    }
    return out
  }

  // ── Finale recording ───────────────────────────────────────────────
  //
  // Battles are recorded as they're played (a chunk every few seconds, so a
  // phone that drops keeps what it sent). Round 3 is recorded on the phone
  // and only written if the group ends peacefully. Each phone writes its own
  // path; see multiplayer.js for the layout.

  const SAMPLE_MS = 250
  const FLUSH_MS = 5000

  function startRecording(me, grid) {
    S.rec = null
    const battle = S.battle
    if (!battle && (S.stage !== config.lastLinkRound || !config.battleEnabled)) return
    S.rec = {
      gameId: S.roomId,
      kind: battle ? 'battle' : 'peace',
      seed: mp.seedFor(S.roomId, S.stage),
      grid,
      startTeam: battle ? (me.startTeam || me.team) : null,
      start: performance.now(),
      lastSample: -Infinity,
      lastFlush: performance.now(),
      pending: [],
      chunk: 0,
      switches: [],
      live: battle,
    }
    if (battle) {
      const r = S.rec
      mp.writeGameInfo(r.gameId, { kind: r.kind, seed: r.seed, grid: r.grid }).catch(console.error)
      mp.writeRecordedPlayer(r.gameId, S.uid, S.name, r.startTeam).catch(console.error)
    }
  }

  // Tenths of a second since the round began, and my position in tenths of a cell
  function recPoint(ts = performance.now()) {
    const { mx, my } = game.getPosition()
    return [Math.round((ts - S.rec.start) / 100), Math.round(mx * 10), Math.round(my * 10)]
  }

  function recordSample(ts) {
    const r = S.rec
    if (ts - r.lastSample < SAMPLE_MS) return
    r.lastSample = ts
    r.pending.push(...recPoint(ts))
    if (r.live && ts - r.lastFlush >= FLUSH_MS) flushRecording(r)
  }

  function recordSwitch(team) {
    const r = S.rec
    if (!r || r.kind !== 'battle' || !game) return
    const p = recPoint()
    r.pending.push(...p)   // so the path reaches the exact switch point
    r.switches.push(...p, team)
    mp.writeSwitches(r.gameId, S.uid, r.switches).catch(console.error)
  }

  function flushRecording(r) {
    r.lastFlush = performance.now()
    if (!r.pending.length) return
    mp.writePathChunk(r.gameId, S.uid, r.chunk++, r.pending).catch(console.error)
    r.pending = []
  }

  // The game is over: send the rest, and the closing line
  function finishRecording(kind, result) {
    const r = S.rec
    S.rec = null
    if (!r || r.kind !== kind || r.gameId !== S.roomId) return
    if (!r.live) {
      mp.writeGameInfo(r.gameId, { kind: r.kind, seed: r.seed, grid: r.grid }).catch(console.error)
      mp.writeRecordedPlayer(r.gameId, S.uid, S.name, null).catch(console.error)
    }
    flushRecording(r)
    mp.writeGameResult(r.gameId, result).catch(console.error)
  }

  function startLoop() {
    const myLoop = ++loopId
    let lastTs = null

    function frame(ts) {
      if (myLoop !== loopId) return  // a newer loop (or stopLoop) replaced this one
      if (lastTs === null) lastTs = ts
      const dt = Math.min((ts - lastTs) / 1000, 0.05)
      lastTs = ts

      const { dx, dy } = input.getDirection()
      game.setDirection(dx, dy)
      const from = game.getPosition()
      game.step(dt)
      const to = game.getPosition()
      S.travelled += Math.hypot(to.mx - from.mx, to.my - from.my)
      // (guarded: a problem in the trail or the finale recording must never stop the game)
      if (S.trail) { try { game.setTrails(partnerTrails(performance.now())) } catch (err) { console.error(err); S.trail = null } }
      game.draw()
      if (S.rec) { try { recordSample(ts) } catch (err) { console.error(err); S.rec = null } }

      // Share position + velocity ~12 times a second
      if (ts - posWriteTs > 83) {
        posWriteTs = ts
        const { mx, my } = game.getPosition()
        const { vx, vy } = game.getVelocity()
        mp.writePosition(S.roomId, S.uid, S.stage, mx, my, vx, vy)
      }

      if (S.battle) {
        judgeCollisions()
      } else {
        // Touching someone new? Link up.
        for (const other of game.touching()) {
          if (!S.linked.has(other)) {
            S.linked.add(other)
            mp.writeLink(S.roomId, S.stage, S.uid, other)
          }
        }
      }

      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  function stopLoop() {
    loopId++
    posWriteTs = 0
  }

  // ── End of a round ─────────────────────────────────────────────────

  function onFound() {
    stopLoop()
    const k = S.stage
    const names = S.otherNames

    S.phase = 'found'
    S.r1Seconds = k === 1 && S.roundStart ? (performance.now() - S.roundStart) / 1000 : null

    // Round 1: the moment you meet, then their name
    if (k === 1 && game && !S.battle && playMeeting()) {
      maybeLead(S.room, mp.presentPlayers(S.room))
      return
    }

    // Round 2: tell the others how far I rolled, for everyone's share of the work
    if (k === config.lastLinkRound) mp.writeTravelled(S.roomId, S.uid, S.travelled || 0).catch(console.error)

    showMessage({
      label: k === 1 ? 'You found someone! Well done!' : 'You found each other! Well done, team!',
      body: k === 1 && names[0] ? `Their name is ${joinNames(names)}.` : '',
      button: 'Continue',
      onButton: k === 1 ? goCheckin : afterFound,
    })
    maybeLead(S.room, mp.presentPlayers(S.room))
  }

  // A review from The Maze™: your dot rolls in with it, then Continue
  function review(text, next) {
    const on = () => { if (S.phase === 'found') next() }
    scene(() => rejected({
      colour: S.colour || config.ink, label: W.REJECT_LABEL, text,
      button: W.CHECKIN_BUTTON, onButton: on, delay: 0.8,
    }), () => showMessage({ label: W.REJECT_LABEL, body: text, button: W.CHECKIN_BUTTON, onButton: on }))
  }

  // After Round 1: "you took X to find your partner" (everyone)
  function goCheckin() {
    if (S.phase !== 'found' || S.r1Seconds == null) return afterFound()
    const text = W.checkinText(S.r1Seconds)
    S.r1Seconds = null
    review(text, afterFound)
  }

  // After Round 2: "you contributed 23.4% of your group's work". The number is
  // real: how far my dot rolled, out of everyone's. (Gives the others' numbers
  // a moment to arrive; one that never does is counted as average.)
  function goWork(tries = 0) {
    if (S.phase !== 'found') return
    if (S.travelled === null) {                  // moved in after the round: no work at all (or reloaded since: it's saved)
      const saved = S.room?.players?.[S.uid]?.travelled
      S.travelled = typeof saved === 'number' ? saved : 0
      if (typeof saved !== 'number') mp.writeTravelled(S.roomId, S.uid, 0).catch(console.error)
    }
    const roomId = S.roomId
    const others = Object.entries(mp.presentPlayers(S.room || {})).filter(([id]) => id !== S.uid).map(([, p]) => p.travelled)
    if (tries < 6 && others.some(d => typeof d !== 'number')) {
      setTimeout(() => { if (S.roomId === roomId) goWork(tries + 1) }, 500)
      return
    }
    const mine = Math.round(S.travelled * 10) / 10
    review(W.workText(W.workShare(mine, [mine, ...others], W.rand(S.uid, `work|${roomId}`))), goRejected)
  }

  // The two dots meet: starts from what the phone showed at the touch
  function playMeeting() {
    try {
      const players = mp.presentPlayers(S.room)
      const pid = Object.keys(players).find(id => id !== S.uid)
      if (!pid) return false
      const { mx, my } = game.getPosition()
      const p = players[pid]
      const them = p.stage === S.stage && typeof p.x === 'number' ? [p.x, p.y] : [mx + config.ballSize * 2, my]
      const rect = mazeCanvas.getBoundingClientRect()
      const view = { ox: rect.left, oy: rect.top, cell: rect.width / game.grid }
      meeting({ maze: game.maze, view, me: [mx, my], them, partner: p.name, myName: S.name, onContinue: goCheckin })
      return true
    } catch (err) {
      console.error(err)
      return false
    }
  }

  // Both have picked and the game has decided: the colour blooms, with
  // each phone's own verdict, then on to the next part
  function goBloom(verdict, players) {
    if (!['seek', 'seek-wait', 'colour-wait', 'colour', 'found'].includes(S.phase)) return
    S.phase = 'bloom'
    const colour = verdict.colour
    const pid = Object.keys(players).find(id => id !== S.uid && !String(players[id].pair || '').includes('~'))
    const partner = S.otherNames[0] || ''
    const text = verdict.kind === 'taken' ? (players[S.uid]?.pick ? VERDICT_TAKEN : VERDICT_GIVEN)
      : verdict.winner === S.uid ? VERDICT_WON(partner) : VERDICT_LOST(partner)
    S.colour = colour
    S.pair = S.roomId
    note()
    mp.writeColourReady(S.roomId, S.uid, colour).catch(console.error)
    const next = () => {
      if (S.phase !== 'bloom') return
      S.phase = 'found'
      afterFound()
    }
    scene(() => bloom({
      colour, partner, myName: S.name, onContinue: next,
      verdict: text, myPick: players[S.uid]?.pick, theirPick: pid ? players[pid]?.pick : null,
    }), () => showMessage({ label: text, body: '', button: 'Continue', onButton: next }))
  }

  function afterFound() {
    const room = S.room
    if (room?.next) return switchRoom(room.next)
    if (room?.ended === 'peace') return peacefulEnding()
    if (room && room.stage > S.stage) return goIntro(room.stage)
    // After Round 1: find each other in the room, then choose a colour (before the group grows)
    if (S.stage === 1 && room?.verdict && !room.players?.[S.uid]?.colourReady) return goBloom(room.verdict, mp.presentPlayers(room))
    if (S.stage === 1 && !room?.players?.[S.uid]?.colourReady && !room?.verdict) return goSeek()
    // After Round 2: each person's review, then they're let go (goQuestion kept, unused)
    if (S.stage === config.lastLinkRound && !config.battleEnabled) return goWork()
    S.phase = 'merge-wait'
    const waitPlain = () => {
      mountWaiting(screen('waiting'),
        S.stage === config.lastLinkRound ? 'Waiting for another team.' :
                                           'Waiting for others to join you.')
      showScreen('waiting')
    }
    // After the colour: the two of you wait for another pair
    const g = S.stage === 1 && !config.battleEnabled ? groupLooks() : null
    if (g?.partner) scene(() => four.pairWait({ colour: g.colour, partner: g.partner.name, myName: S.name }), waitPlain)
    else waitPlain()
    if (S.room) maybeLead(S.room, mp.presentPlayers(S.room))   // look for another pair now
  }

  // The odd one out, placed with a pair that already has each other: wears
  // their colour, but is nobody's partner
  function joinThePair(room) {
    const colour = room.verdict?.colour || config.ink
    S.colour = colour
    S.pair = `${S.roomId}~${S.uid}`
    S.phase = 'merge-wait'
    note()
    mountWaiting(screen('waiting'), seatedLine(S.otherNames))
    showScreen('waiting')
    mp.writeColourReady(S.roomId, S.uid, colour, S.pair).catch(console.error)
  }

  // ── Finding each other in the room (after Round 1) ─────────────────

  function goSeek() {
    if (S.room?.players?.[S.uid]?.together) {        // already said so (before a reload)
      S.phase = 'seek-wait'
      mountWaiting(screen('waiting'), SEEK_WAIT(S.otherNames))
      showScreen('waiting')
      return recheck()
    }
    S.phase = 'seek'
    S.seek = mountSeek(screen('round2'), S.otherNames, () => {
      if (S.phase !== 'seek') return
      S.phase = 'seek-wait'
      mountWaiting(screen('waiting'), SEEK_WAIT(S.otherNames))
      showScreen('waiting')
      mp.writeTogether(S.roomId, S.uid).catch(console.error)
      recheck()
    })
    showScreen('round2')
    recheck()
  }

  // ── Pair colour (after that) ───────────────────────────────────────

  function goColour() {
    if (S.room?.players?.[S.uid]?.pick) {            // already picked (before a reload)
      S.phase = 'colour-wait'
      mountWaiting(screen('waiting'), COLOUR_WAIT(S.otherNames[0] || 'the other person'))
      showScreen('waiting')
      return recheck()
    }
    S.phase = 'colour'
    mountColour(screen('group'), S.otherNames[0] || '',
      (colour) => {
        if (S.phase !== 'colour') return
        S.phase = 'colour-wait'
        // Show the waiting screen first: saving can move us on straight away
        mountWaiting(screen('waiting'), COLOUR_WAIT(S.otherNames[0] || 'the other person'))
        showScreen('waiting')
        mp.writePick(S.roomId, S.uid, colour).catch(console.error)
        recheck()
      }, S.name)
    showScreen('group')
  }

  // ── The question (old, unused) ───────────────────────────────────

  function goQuestion() {
    S.phase = 'question'
    const plain = () => {
      mountQuestion(screen('group'), null)   // no done button: people leave instead
      showScreen('group')
    }
    // The group sits in a small circle while they talk
    const g = groupLooks()
    const people = [{ id: S.uid, colour: g.colour, kind: 'me' }]
    if (g.partner) people.push({ id: g.partner.id, colour: g.partner.colour, kind: 'fill' })
    for (const o of g.others) people.push({ id: o.id, colour: o.colour, kind: 'ring' })
    S.circle = scene(() => circle({ people, title: QUESTION_TITLE, question: QUESTION_TEXT }), plain)
    S.circlePeople = people.slice(1).map(p => p.id)
    // Got the secret in the maze: a nudge, once they've sat down for a bit
    if (S.secretGot === 'maze' && !S.stayer) remindLater(15 + Math.random() * 20)
    // Never got it yet (no Round 3 maze on this phone, e.g. moved in late)
    if (!S.secretGot && !S.secretTimer) scheduleSecret()
    if (S.room) updateCircle(S.room, mp.presentPlayers(S.room))
  }

  // Who has left the circle (read the secret, or closed their phone)
  function updateCircle(room, players) {
    const ids = S.circlePeople || []
    const gone = new Set(ids.filter(id => !players[id] || room.players?.[id]?.left))
    if (S.circle && !S.circle.stopped) {
      S.circle.setGone(gone)
      if (ids.length && gone.size === ids.length) S.circle.setWait(W.STAYER_LAST)
    }
  }

  // ── Private messages (src/whispers.js) ─────────────────────────────

  function clearWhispers() {
    clearTimeout(S.digTimer); clearTimeout(S.secretTimer); clearTimeout(S.remindTimer)
    S.digTimer = S.secretTimer = S.remindTimer = null
    S.secretGot = null
    S.stayer = false
    S.circle = null
    W.closeWhisper()
  }

  // A small dig above the pad, partway through Round 1 (not everyone)
  function scheduleDig() {
    clearTimeout(S.digTimer)
    const stage = S.stage
    if (stage !== 1) return
    const line = W.digFor(S.uid, config.digChance)
    if (!line) return
    const at = 12 + W.rand(S.uid, 'digAt1') * 25
    S.digTimer = setTimeout(() => {
      if (S.phase === 'playing' && S.stage === stage) setNotice(line, 6)
    }, at * 1000)
  }

  // Round 3 begins: each phone picks its own moment for the secret
  function scheduleSecret() {
    clearTimeout(S.secretTimer)
    if (S.secretGot) return
    const ids = Object.keys(mp.presentPlayers(S.room || {}))
    S.stayer = ids.length > 1 && W.stayerOf(S.roomId, ids) === S.uid
    S.whisperSeen = S.session?.whisperNow || null
    const wait = config.whisperStartSeconds + W.rand(S.uid, `secret|${S.roomId}`) * config.whisperSpreadSeconds
    S.secretTimer = setTimeout(fireSecret, wait * 1000)
  }

  function fireSecret() {
    S.secretTimer = null
    if (S.secretGot) return
    const inMaze = S.phase === 'playing' && S.stage === config.lastLinkRound
    const inCircle = S.phase === 'question' || S.phase === 'question-wait'
    if (!inMaze && !inCircle) {
      // In between (found screen, intro…): try again in a moment
      if (S.stage === config.lastLinkRound && ['found', 'intro', 'ready-wait', 'merge-wait'].includes(S.phase)) {
        S.secretTimer = setTimeout(fireSecret, 5000)
      }
      return
    }
    S.secretGot = inMaze ? 'maze' : 'circle'
    if (inMaze && input) input.setDisabled(null)   // let go of the pad
    if (S.stayer) return W.showWhisper(W.STAYER, null)
    if (inMaze) return W.showWhisper(W.SECRET_MAZE, null)
    W.showWhisper(W.SECRET_CIRCLE, goAlone)
  }

  // "Now's a good time": for those who got the secret in the maze
  function remindLater(seconds) {
    clearTimeout(S.remindTimer)
    S.remindTimer = setTimeout(() => {
      if (S.phase !== 'question' && S.phase !== 'question-wait') return
      if (W.whisperOpen()) return remindLater(10)
      W.showWhisper(W.SECRET_NOW, goAlone)
    }, seconds * 1000)
  }

  // Let go: your dot rolls in with a message quoting what you wanted in a
  // friend, then "Please return to your seat." and the twirling dots. Each phone at its own moment (seeded), a few seconds apart. There's
  // no way out of it: people hold here until backstage moves everyone on.
  // Listed as finished, so backstage can see who has got to the end.
  function goRejected() {
    if (S.phase === 'rejected') return
    clearWhispers()
    stopLoop()
    S.phase = 'rejected'
    S.done = true
    setAway(null)
    note()
    const text = W.rejectText(S.name, S.wish)
    const delay = 2 + W.rand(S.uid, `reject|${S.roomId}`) * 6
    if (input) input.setDisabled(null)
    mp.writeFinished(S.uid, S.name).catch(console.error)
    scene(() => rejected({
      colour: S.colour || config.ink, label: W.REJECT_LABEL, text,
      hold: { title: W.SEAT, note: W.OFFBOARDING }, delay,
    }), () => showMessage({ label: W.REJECT_LABEL, body: `${text}\n\n${W.SEAT}\n\n${W.OFFBOARDING}` }))
  }

  // Read the secret: off to the middle of the room, to wait forever
  function goAlone() {
    if (S.phase === 'alone') return
    clearTimeout(S.remindTimer); clearTimeout(S.secretTimer)
    stopLoop()
    S.phase = 'alone'
    S.circle = null
    if (S.roomId) mp.writeLeft(S.roomId, S.uid).catch(console.error)
    scene(() => alone({ colour: S.colour || config.ink, lines: W.ALONE_LINES }), () => {
      mountWaiting(screen('waiting'), W.ALONE_LINES[0])
      showScreen('waiting')
    })
  }

  // Everyone has talked: leave the group and wait for (or enter) the big maze
  function groupDone() {
    leaveCurrentRoom()
    if (S.session?.final?.open) return finalIntro()
    S.phase = 'final-wait'
    // Still sitting in the circle: night begins to fall while we wait
    const sc = currentScene()
    if (sc && sc.kind === 'circle' && sc.setWait) return sc.setWait(FINAL_WAIT, { night: true })
    mountWaiting(screen('waiting'), FINAL_WAIT)
    showScreen('waiting')
  }

  // ── The way back (the end) ─────────────────────────────────────────
  //
  // Opened from backstage (/lobby/session/final). Night falls; everyone rolls
  // on their own toward the light (src/scenes/light.js). Each phone writes
  // its own place on the road; the projector shows everyone. When backstage
  // says everyone is home (final.home), everyone rises as stars.

  function finalIntro() {
    const f = S.session?.final
    if (!f?.open) return groupDone()   // closed meanwhile: wait again
    stopLoop()
    S.phase = 'final'
    setDark(false)
    S.finalRoomId = f.roomId
    const roomId = f.roomId
    mp.joinFinal(roomId, S.uid, S.name, S.colour, LIGHT_START, 0).catch(console.error)
    let sc = null
    sc = light({
      others: (cb) => mp.watchFinalPlayers(roomId, (all) => {
        const rest = { ...(all || {}) }
        const mine = rest[S.uid]
        delete rest[S.uid]
        if (mine?.doneAt && sc) sc.setDoneAt(mine.doneAt)
        cb(rest)
      }),
      write: (x) => mp.writeFinalPosition(roomId, S.uid, x, 0),
      arrived: () => {
        if (S.phase === 'final') S.phase = 'out'
        mp.writeFinalDone(roomId, S.uid).catch(console.error)
      },
      home: () => !!S.session?.final?.home,
    })
    if (debug) window.__light = sc
  }

  // ── Endings ────────────────────────────────────────────────────────

  // Stop listening, and leave the room a moment later (so everyone's phone
  // sees the final result before the room disappears)
  function finishRoom() {
    stopLoop()
    S.phase = 'finished'
    const roomId = S.roomId
    if (S.unsubRoom) { S.unsubRoom(); S.unsubRoom = null }
    S.roomId = null
    if (roomId) setTimeout(() => mp.leaveRoom(roomId, S.uid).catch(console.error), 2000)
  }

  // No other team arrived: the game ends with the group you found
  function peacefulEnding() {
    const n = S.otherNames.length + 1
    finishRecording('peace', 'Found each other.')
    finishRoom()
    showMessage({
      label: 'You found each other.',
      body: n > 2 ? `All ${n} of you.` : '',
      button: 'Begin again',
      onButton: goToEntry,
    })
  }

  // "Everyone is Blue." / "You started on Red."
  function battleOver(label, me) {
    if (S.phase === 'finished') return
    finishRecording('battle', label)
    finishRoom()
    if (input) input.setDisabled(null)
    setNotice(null)
    showMessage({
      label,
      body: ENDING_STARTED(cap(me.startTeam || me.team)),
      button: 'Begin again',
      onButton: goToEntry,
    })
  }

  // ── Growing the group (the group's leader does this) ───────────────

  function maybeLead(room, players) {
    const k = room.stage
    if (!room.found?.[k] || room.next) return
    if (k < 1 || k > config.lastLinkRound || room.ended) return
    if (k === config.lastLinkRound && !config.battleEnabled) return
    // After Round 1, grow only once the pair has its colour
    if (k === 1 && !Object.values(players).every(p => p.colourReady)) return
    const leader = Object.keys(players).sort()[0]
    if (leader !== S.uid) return
    const key = `${S.roomId}:${k}`
    if (S.mergeKey === key) return
    S.mergeKey = key
    // After Round 1: grow by a pair. After Round 2: find a team to battle (off).
    const queue = k === config.lastLinkRound ? 'battles' : 'groups'
    runMerge(queue, S.roomId, room, Object.keys(players).length, k)
  }

  async function runMerge(queue, roomId, room, size, k) {
    const compatible = queue === 'battles'
      ? () => true                                                     // any two teams
      : (a, b) => (a === 2 || b === 2) && a + b <= config.maxGroupByHand     // pair + pair, or a pair that took in the odd one out + pair
    // If nobody comes: groups carry on as they are; teams end peacefully
    const carryOn = () => (queue === 'battles' ? mp.endPeacefully(roomId) : mp.advanceStage(roomId, k))

    try {
      const res = await mp.joinQueue(queue, roomId, size, k, compatible)

      if (res.partnerRoomId) {
        // Found a match: build the new room (bigger group, or the battle)
        if (queue === 'battles') await mp.createBattleRoom(roomId, room, res.partnerRoomId)
        else await mp.createMergedRoom(roomId, room, res.partnerRoomId, res.partnerStage)
        return
      }

      // Nobody ready yet — wait, then carry on
      S.mergeTimers.push(setTimeout(async () => {
        if (S.roomId !== roomId) return
        const stillWaiting = await mp.leaveQueue(queue, roomId)
        if (stillWaiting) {
          await carryOn()
        } else {
          // Claimed at the last second; give them time to build the new
          // room, then carry on anyway if it never appears.
          S.mergeTimers.push(setTimeout(() => {
            if (S.roomId === roomId && !S.room?.next && S.room?.stage === k) carryOn()
          }, 15000))
        }
      }, config.mergeWaitSeconds * 1000))
    } catch (err) {
      console.error(err)
      S.mergeKey = null
      // too busy just then: try again shortly
      S.mergeTimers.push(setTimeout(() => {
        if (S.roomId === roomId && S.room) maybeLead(S.room, mp.presentPlayers(S.room))
      }, 1000 + Math.random() * 2000))
    }
  }

  // ── Everyone else dropped out ──────────────────────────────────────

  function everyoneLeft(why = null) {
    // In the last round you've got to the end anyway: results, like everyone else
    if (!why && S.stage >= config.lastLinkRound && !config.battleEnabled) return goRejected()
    const label = why ||
      (S.stage > 1             ? 'Your group has chosen to discontinue.' :
       !S.room?.found?.[1]     ? 'Your friend has chosen to discontinue.' :   // you don't know their name yet
                                 `${joinNames(S.otherNames)} has chosen to discontinue.`)
    leaveCurrentRoom()
    if (input) input.setDisabled(null)
    S.phase = 'left'
    S.waitingSince = null
    showMessage({ label, button: 'Request a replacement', onButton: findPartner })
    // …or it's requested for you (not if backstage took you out of the group)
    clearTimeout(S.replaceTimer)
    const gen = S.gen
    if (!why) S.replaceTimer = setTimeout(() => { if (S.gen === gen && S.phase === 'left') findPartner() }, config.replacementSeconds * 1000)
    joinPerson(true)   // listed as "alone" so backstage can move me into a group
  }

  // Fewer than 2 here. Left on purpose (record removed) → at once. Phone
  // dropped (record marked gone: screen locked, wifi blip) → give them
  // config.reconnectGraceSeconds to come back before giving up.
  function partnerMissing(room) {
    const missing = Object.entries(room.players || {})
      .filter(([id, p]) => id !== S.uid && p && p.name && p.gone)
    if (!missing.length) { clearGrace(); return everyoneLeft() }
    if (S.graceTimer) return
    const roomId = S.roomId
    const name = missing[0][1].name
    // (a blip of a second or two doesn't need a screen of its own. Before you've
    // met, you don't know their name)
    const known = S.stage > 1 || !!room.found?.[1]
    S.awayTimer = setTimeout(() => setAway(known ? name : 'Your friend'), 1500)
    S.graceTimer = setTimeout(() => {
      S.graceTimer = null
      setAway(null)
      if (S.roomId !== roomId || ['finished', 'left', 'entry', 'gate', 'alone', 'rejected'].includes(S.phase)) return
      if (Object.keys(mp.presentPlayers(S.room)).length < 2) everyoneLeft()
    }, config.reconnectGraceSeconds * 1000)
  }

  function clearGrace() {
    clearTimeout(S.awayTimer)
    setAway(null)
    if (!S.graceTimer) return
    clearTimeout(S.graceTimer)
    S.graceTimer = null
  }

  // The whole room disappeared: a Reset, or everyone else is gone
  async function roomVanished() {
    const roomId = S.roomId
    if (await checkReset()) return
    // my pair was joined to another while this phone was away: follow them
    const went = await mp.takeForward(S.uid).catch(() => null)
    if (went && S.roomId === roomId && !['ended', 'rejected'].includes(S.phase)) { S.roomId = null; return switchRoom(went) }
    if (S.roomId === roomId && !['ended', 'rejected', 'finished', 'left', 'entry', 'gate'].includes(S.phase)) everyoneLeft()
  }

}

// 'red' → 'Red'
function cap(team) {
  return team === 'red' ? 'Red' : 'Blue'
}

// Everyone connected to `start` through links (a chain of hands)
function clusterOf(start, links) {
  const seen = new Set([start])
  let grew = true
  while (grew) {
    grew = false
    for (const [a, b] of links) {
      if (seen.has(a) && !seen.has(b)) { seen.add(b); grew = true }
      if (seen.has(b) && !seen.has(a)) { seen.add(a); grew = true }
    }
  }
  return seen
}

// ── Canvas sizing (solo + multiplayer) ────────────────────────────────
//
// Maze: square, as wide as the screen (leaving at least MIN_PAD for buttons).
// Direction pad: fills all the space left underneath.

function sizeGameCanvases(mazeCanvas, padCanvas) {
  const MIN_PAD = 200
  const W = window.innerWidth
  const H = window.innerHeight
  const mazeSize = Math.max(100, Math.min(W, H - MIN_PAD))
  const padHeight = Math.max(MIN_PAD, H - mazeSize)

  mazeCanvas.width  = mazeSize
  mazeCanvas.height = mazeSize
  mazeCanvas.style.width  = mazeSize + 'px'
  mazeCanvas.style.height = mazeSize + 'px'

  padCanvas.width  = W
  padCanvas.height = padHeight
  padCanvas.style.width  = W + 'px'
  padCanvas.style.height = padHeight + 'px'
}
