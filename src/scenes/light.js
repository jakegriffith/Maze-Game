// The way back (the end of the game, replacing the big maze).
//
// Night falls and you roll on your own toward a distant light: hold anywhere
// to roll. No maze: an open landscape, side on, the same world as the
// opening's playground. You pass the playground, empty now: your friends
// seem to be gone. Everyone else is on the same road (thin grey rings, no
// names): you don't recognize anyone. Each person who reaches the light makes
// it a little brighter. You can't get stuck or lose.
//
// When backstage says everyone is home (final.home), the light flares and,
// one by one, everyone rises into the sky as a star. Then: go back to your seat.
//
// Sync: each phone writes only its own x along the road (and done); every
// phone reads everyone's, to draw the others.

import { startScene, clamp, seg, io, buzz } from './kit.js'

// ── Words ─────────────────────────────────────────────────────────────
const SAY = [
  { at: 'time', v: 0.3, text: 'It’s getting dark out.' },
  { at: 'time', v: 7.5, text: 'Find your way to the light.' },
  { at: 'x', v: 1350, text: 'Your friends seem to be gone.' },
  { at: 'x', v: 2450, text: 'You don’t recognize anyone around you anymore.' },
  { at: 'x', v: 3150, text: 'That’s all right. Keep going toward the light.' },
]
const HINT = 'Hold anywhere to roll.'
const ARRIVE = ['You made it.', 'Your light helps the others find their way.']
const ALL_HOME = 'Everyone made it back.'
const SEAT = 'Go back to your seat.'
const LOOK = 'Look around. Who is next to you now?'

// ── Tuning ────────────────────────────────────────────────────────────
export const LIGHT_END = 4000   // where the light is (road units; also what phones write)
export const LIGHT_START = 60
const SPEED = 190               // road units per second while holding
const GRAVITY = 1400
const BOUNCE = 760              // trampoline launch speed
const R = 11                    // dot radius
const DUSK = [1.6, 8]           // day to night (seconds)
const WRITE_HZ = 4              // how often your position is sent

// ── The landscape ─────────────────────────────────────────────────────
const TRAMP = { a: 1080, b: 1300, h: 44 }
const SEE = { x: 1820, h: 50, half: 230 }
const MAX_TILT = Math.asin(SEE.h / SEE.half)

// opts: {
//   others(cb) → unsubscribe        cb({ uid: { x, done, doneAt, gone, name } })
//   write(x), arrived()             send my position / that I've arrived
//   home() → bool                   backstage: everyone is home
// }
export function light(opts) {
  const s = startScene({ kind: 'light', dark: true })
  const { ctx } = s
  const line = s.word('', 'sw-line sw-light-line')
  const hint = s.word(HINT, 'sw-note sw-light-hint')
  const look = s.word(LOOK, 'sw-note sw-light-look')
  let G = 0
  s.layout = (W, H) => {
    G = H * 0.72
    line.style.top = (H * 0.12) + 'px'
    hint.style.top = 'auto'
    hint.style.bottom = '64px'
    look.style.top = 'auto'
    look.style.bottom = '64px'
  }
  s.resize()

  let tilt = -MAX_TILT
  function hill(x) {
    let y = 0
    if (x > 480 && x < 880) y -= 55 * Math.sin(Math.PI * (x - 480) / 400)
    if (x > 2600 && x < 3000) y -= 35 * Math.sin(Math.PI * (x - 2600) / 400)
    if (x > TRAMP.a - 70 && x < TRAMP.a) y -= TRAMP.h * (x - TRAMP.a + 70) / 70
    if (x >= TRAMP.a && x <= TRAMP.b) y -= TRAMP.h
    if (x > TRAMP.b && x < TRAMP.b + 70) y -= TRAMP.h * (1 - (x - TRAMP.b) / 70)
    return G + y
  }
  const plankY = (x) => G - SEE.h + (x - SEE.x) * Math.tan(tilt)
  function ground(x) {
    const c = Math.cos(tilt) * SEE.half
    if (x > SEE.x - c && x < SEE.x + c) return Math.min(hill(x), plankY(x))
    return hill(x)
  }
  // Arrivals gather in a little mound in the light, in the order they came
  function spot(k) {
    let row = 0, n = 13
    while (k >= n && n > 1) { k -= n; row++; n-- }
    return [LIGHT_END - 40 - (n - 1) * 11 + k * 22, row * 20]
  }

  // ── Me ──────────────────────────────────────────────────────────────
  const me = { x: LIGHT_START, y: 0, vy: 0, air: false, home: false, homeAt: 0, spot: -1 }
  me.y = ground(me.x) - R

  // ── Everyone else (from the database) ──────────────────────────────
  const people = {}          // uid → { x (shown), target, done, doneAt, gone, phase }
  const unsub = opts.others((all) => {
    for (const [uid, p] of Object.entries(all || {})) {
      if (!p || !p.name) continue
      const o = people[uid] || (people[uid] = { x: p.x ?? LIGHT_START, phase: Math.random() * 6 })
      o.target = typeof p.x === 'number' ? p.x : LIGHT_START
      o.done = !!p.done
      o.doneAt = p.doneAt || 0
      o.gone = !!p.gone && !p.done
    }
    for (const uid of Object.keys(people)) if (!all?.[uid]) delete people[uid]
  })
  s.onStop(() => { try { unsub && unsub() } catch (err) { console.error(err) } })

  // ── Input: hold anywhere ───────────────────────────────────────────
  let holding = false
  const el = document.getElementById('screen-scene')
  const down = (e) => { holding = true; e.preventDefault?.() }
  const up = () => { holding = false }
  const key = (on) => (e) => { if (['ArrowRight', ' ', 'ArrowUp'].includes(e.key)) holding = on }
  const kd = key(true), ku = key(false)
  el.addEventListener('pointerdown', down)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  window.addEventListener('keydown', kd)
  window.addEventListener('keyup', ku)
  s.onStop(() => {
    el.removeEventListener('pointerdown', down)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    window.removeEventListener('keydown', kd)
    window.removeEventListener('keyup', ku)
  })

  // ── Words: one line at a time, each held a few seconds ─────────────
  const said = new Set()
  const queue = []
  let saying = 0
  const say = (text) => queue.push(text)
  function words(t) {
    if (queue.length && t > saying) {
      const text = queue.shift()
      s.show(line, false)
      setTimeout(() => { if (s.stopped) return; line.textContent = text; s.show(line, true) }, 900)
      saying = t + 4.2
    }
  }

  let camX = 0, glow = 0.18, lastWrite = -1, lastSent = null, allAt = -1
  const stars = {}           // uid → [x, y, twinkle phase] in screen px
  const starOf = (id) => stars[id] || (stars[id] = [20 + Math.random() * (s.W - 40), s.H * 0.18 + Math.random() * (G - 160 - s.H * 0.18), Math.random() * 6])

  s.draw = (t, dt) => {
    const W = s.W, H = s.H
    const dusk = io(seg(t, ...DUSK))
    const ink = dusk > 0.5 ? '#f5f0e8' : '#111'
    line.style.color = ink
    hint.style.color = dusk > 0.5 ? '#8a8378' : '#555'
    look.style.color = '#8a8378'

    // words by time and by place
    for (const w of SAY) {
      if (!said.has(w.text) && ((w.at === 'time' && t > w.v) || (w.at === 'x' && me.x > w.v))) { said.add(w.text); say(w.text) }
    }
    if (t > 9 && !said.has('hint') && me.x < 200) { said.add('hint'); s.show(hint, true) }
    if (me.x > 260) s.show(hint, false)

    // everyone is home (backstage): the ending begins
    if (allAt < 0 && opts.home()) {
      allAt = t
      queue.length = 0
      say(ALL_HOME)
      buzz(40)
      s.show(hint, false)
    }
    const end = allAt < 0 ? -1 : t - allAt
    if (end > 9 && !said.has('seat')) { said.add('seat'); say(SEAT) }
    if (end > 14 && !said.has('look')) { said.add('look'); s.show(look, true) }
    words(t)

    // me: roll while holding (once it's dark), bounce on the trampoline, ride the seesaw
    const canMove = t > DUSK[1] - 0.5 && !me.home
    let vx = canMove && holding ? SPEED : 0
    if (allAt >= 0 && !me.home) vx = SPEED * 6          // the ending came first: hurry home
    me.x = Math.min(me.x + vx * dt, LIGHT_END)
    const want = me.x > SEE.x ? MAX_TILT : -MAX_TILT
    tilt += (want - tilt) * Math.min(1, dt * 5)
    const gy = ground(me.x) - R
    if (me.air || me.y < gy - 1) {
      me.vy += GRAVITY * dt
      me.y += me.vy * dt
      me.air = true
      if (me.y >= gy && me.vy > 0) {
        me.y = gy
        if (me.x >= TRAMP.a && me.x <= TRAMP.b) { me.vy = -BOUNCE; buzz(12) } else { me.vy = 0; me.air = false }
      }
    } else {
      me.y = gy
      if (me.x >= TRAMP.a + 10 && me.x <= TRAMP.b - 10) { me.vy = -BOUNCE * 0.6; me.air = true }
    }
    if (!me.home && me.x >= LIGHT_END - 80) {
      me.home = true
      me.homeAt = t
      buzz([30, 60, 30])
      if (allAt < 0) ARRIVE.forEach(say)
      try { opts.arrived(Math.round(me.x)) } catch (err) { console.error(err) }
    }

    // send my position now and then
    if (t - lastWrite > 1 / WRITE_HZ && Math.round(me.x) !== lastSent) {
      lastWrite = t
      lastSent = Math.round(me.x)
      try { opts.write(lastSent) } catch (err) { console.error(err) }
    }

    // arrival order: everyone who's home, by when they got there (me by my own clock)
    const ids = Object.keys(people)
    const homeIds = ids.filter(id => people[id].done).sort((a, b) => people[a].doneAt - people[b].doneAt)
    let order = homeIds
    if (me.home) {
      const before = homeIds.filter(id => people[id].doneAt && people[id].doneAt < (me.doneAtServer || Infinity)).length
      order = [...homeIds.slice(0, before), '__me', ...homeIds.slice(before)]
    }
    const present = ids.filter(id => !people[id].gone).length + 1
    const arrivals = order.length
    const glowTarget = clamp(0.18 + 0.82 * arrivals / Math.max(1, present), 0.18, 1)
    glow += (glowTarget - glow) * Math.min(1, dt * 1.5)
    if (me.home) {
      const k = order.indexOf('__me')
      const [hx] = spot(k)
      me.x += (hx - me.x) * Math.min(1, dt * 2)
      me.y = ground(me.x) - R - spot(k)[1]
    }

    // the ending: the light flares, then gives itself away as everyone rises
    const flare = end < 0 ? 1 : (1 + 0.6 * Math.sin(Math.PI * seg(end, 1.2, 2.8))) * (1 - 0.8 * io(seg(end, 3.5, 10)))
    const fadeLand = end < 0 ? 1 : 1 - io(seg(end, 5, 10))
    const rise = (k) => (end < 0 ? null : seg(end, 3 + Math.min(k, 30) * 0.12, 7.5 + Math.min(k, 30) * 0.12))

    // camera follows me
    camX += (clamp(me.x - W * 0.35, 0, LIGHT_END + 140 - W) - camX) * Math.min(1, dt * 4)
    const sx = (x) => x - camX

    // sky: day to night
    const c = (a, b) => Math.round(a + (b - a) * dusk)
    ctx.fillStyle = `rgb(${c(245, 12)}, ${c(240, 12)}, ${c(232, 14)})`
    ctx.fillRect(0, 0, W, H)

    // the light, far ahead: always shows at the right edge while it's off screen
    const edge = Math.min(sx(LIGHT_END), W + 40), gyL = G - 70
    const reach = (140 + 260 * glow) * Math.min(1.3, flare + 0.2)
    const grad = ctx.createRadialGradient(edge, gyL, 0, edge, gyL, reach)
    grad.addColorStop(0, `rgba(255, 244, 214, ${Math.min(0.95, (0.15 + 0.6 * glow * dusk) * flare)})`)
    grad.addColorStop(1, 'rgba(255, 244, 214, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)

    // my own small light
    const mg = ctx.createRadialGradient(sx(me.x), me.y, 0, sx(me.x), me.y, 90)
    mg.addColorStop(0, `rgba(245, 240, 232, ${0.16 * dusk * fadeLand})`)
    mg.addColorStop(1, 'rgba(245, 240, 232, 0)')
    ctx.fillStyle = mg
    ctx.fillRect(0, 0, W, H)

    // the ground and the empty playground, in thin lines
    ctx.strokeStyle = dusk > 0.5 ? `rgba(245,240,232,${0.55 * fadeLand})` : '#111'
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    const x0 = Math.floor(camX / 6) * 6 - 6
    for (let x = x0; x < camX + W + 12; x += 6) {
      const y = (x >= TRAMP.a - 70 && x <= TRAMP.b + 70) ? G : hill(x)
      x === x0 ? ctx.moveTo(sx(x), y) : ctx.lineTo(sx(x), y)
    }
    ctx.stroke()
    const dip = me.air && me.x >= TRAMP.a && me.x <= TRAMP.b ? Math.max(0, 14 - Math.abs(ground(me.x) - R - me.y) / 3) : 0
    ctx.beginPath()
    ctx.moveTo(sx(TRAMP.a + 20), G - TRAMP.h); ctx.lineTo(sx(TRAMP.a + 20), G)
    ctx.moveTo(sx(TRAMP.b - 20), G - TRAMP.h); ctx.lineTo(sx(TRAMP.b - 20), G)
    ctx.moveTo(sx(TRAMP.a - 70), G); ctx.lineTo(sx(TRAMP.a), G - TRAMP.h)
    ctx.moveTo(sx(TRAMP.b + 70), G); ctx.lineTo(sx(TRAMP.b), G - TRAMP.h)
    ctx.stroke()
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(sx(TRAMP.a), G - TRAMP.h); ctx.quadraticCurveTo(sx(me.x), G - TRAMP.h + 2 * dip, sx(TRAMP.b), G - TRAMP.h)
    ctx.stroke()
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(sx(SEE.x - 34), G); ctx.lineTo(sx(SEE.x), G - SEE.h); ctx.lineTo(sx(SEE.x + 34), G); ctx.closePath()
    ctx.stroke()
    const px = Math.cos(tilt) * SEE.half, py = Math.sin(tilt) * SEE.half
    ctx.lineWidth = 3.5
    ctx.beginPath(); ctx.moveTo(sx(SEE.x - px), G - SEE.h - py); ctx.lineTo(sx(SEE.x + px), G - SEE.h + py); ctx.stroke()

    // everyone else: thin grey rings, no names; warm once they're home
    ctx.lineWidth = 1.5
    for (const id of ids) {
      const o = people[id]
      if (o.gone) continue
      const k = order.indexOf(id)
      let wx, lift = 0
      if (o.done && k >= 0) { const [hx, hy] = spot(k); wx = hx; lift = hy }
      else wx = o.target
      o.x += (wx - o.x) * Math.min(1, dt * 2.5)
      let x = sx(o.x)
      let y = ground(o.x) - R - lift - (o.done ? 0 : 3 * Math.abs(Math.sin(t * 3 + o.phase)))
      const u = o.done || end >= 0 ? rise(k >= 0 ? k : arrivals) : null
      if (u !== null && u > 0) {
        const st = starOf(id), kk = io(u)
        x += (st[0] - x) * kk
        y += (st[1] - y) * kk
        ctx.globalAlpha = u >= 1 ? 0.6 + 0.4 * Math.sin(t * 1.7 + st[2] * 3) : 1
        ctx.fillStyle = '#fff6dc'
        ctx.beginPath(); ctx.arc(x, y, R + (2.4 - R) * kk, 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = 1
        continue
      }
      if (x < -20 || x > W + 20) continue
      ctx.strokeStyle = o.done ? 'rgba(255,244,214,0.9)' : 'rgba(200,194,184,0.6)'
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke()
    }

    // me (a little brighter than the other stars, so you can find yourself)
    let mx = sx(me.x), my = me.y, mr = R
    const mu = end >= 0 ? rise(Math.max(0, order.indexOf('__me'))) : null
    if (mu !== null && mu > 0 && me.home) {
      const st = starOf('__me'), kk = io(mu)
      mx += (st[0] - mx) * kk
      my += (st[1] - my) * kk
      mr = R + (3.6 - R) * kk
    }
    ctx.fillStyle = dusk > 0.5 ? '#f5f0e8' : '#111'
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill()
  }

  // The server's time of my arrival (to sort me among the others), once known
  s.setDoneAt = (ts) => { me.doneAtServer = ts }
  return s
}
