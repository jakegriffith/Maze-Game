// The way back, on the projector: the whole night landscape at once.
// Every phone's dot appears at the left when that person sets off (groups
// finish talking at different times), rolls past the empty playground and
// gathers in the light on the right. Each arrival makes the light brighter.
// When backstage says everyone is home, the light flares and everyone rises
// into the sky as stars. Then: go back to your seat.
//
// Phones send their place along the road in their own units
// (LIGHT_START … LIGHT_END in src/scenes/light.js); here it's squeezed onto
// one screen.

import { seg, io } from './util.js'

const DUSK = 7.5                // seconds for day to fade to night (when it opens while watching)
const R = 8                     // dot radius
const G = 800                   // ground line
const LIGHT = 1780              // where the light is
const ROAD = 4000               // the phones' road length (LIGHT_END)
const toStage = (x) => 60 + (Math.max(0, Math.min(ROAD, x)) / ROAD) * 1700

// the same course as on the phones, squeezed
const TR = { a: toStage(1080), b: toStage(1300), h: 30 }
const SEE = { x: toStage(1820), h: 32, half: 100 }
const MAX_TILT = Math.asin(SEE.h / SEE.half)
const HILLS = [[toStage(480), toStage(880), 40], [toStage(2600), toStage(3000), 28]]

export function createLight() {
  let tilt = -MAX_TILT
  let glow = 0
  let openedAt = null          // page time the way back opened (null: was already open)
  let homeAt = null            // page time everyone was home
  const shown = {}             // uid → { x, hx, hy, star }

  function hill(x) {
    let y = 0
    for (const [a, b, h] of HILLS) if (x > a && x < b) y -= h * Math.sin(Math.PI * (x - a) / (b - a))
    if (x > TR.a - 30 && x < TR.a) y -= TR.h * (x - TR.a + 30) / 30
    if (x >= TR.a && x <= TR.b) y -= TR.h
    if (x > TR.b && x < TR.b + 30) y -= TR.h * (1 - (x - TR.b) / 30)
    return G + y
  }
  const plankY = (x) => G - SEE.h + (x - SEE.x) * Math.tan(tilt)
  function ground(x) {
    const c = Math.cos(tilt) * SEE.half
    return (x > SEE.x - c && x < SEE.x + c) ? Math.min(hill(x), plankY(x)) : hill(x)
  }
  // arrivals pile up in a little mound in the light, in the order they came
  function spot(k) {
    let row = 0, n = 13
    while (k >= n && n > 1) { k -= n; row++; n-- }
    return [LIGHT - (n - 1) * 9 + k * 18, G - R - row * 15]
  }

  // opened: true when the way back has just opened while this page watched
  function opened(now, animate) { openedAt = animate ? now : null }

  function text(ctx, s, x, y, px, col) {
    ctx.fillStyle = col; ctx.font = `${px}px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillText(s, x, y)
  }

  // players: { uid: { name, x, done, doneAt, gone } } · home: backstage said everyone's home
  function draw(ctx, now, dtSec, players, home) {
    const t = openedAt === null ? 1e6 : (now - openedAt) / 1000
    const dusk = openedAt === null ? 1 : io(seg(t, 1.5, 1.5 + DUSK))
    if (home && homeAt === null) homeAt = now
    if (!home) homeAt = null
    const end = homeAt === null ? -1 : (now - homeAt) / 1000

    const list = Object.entries(players || {}).filter(([, p]) => p && p.name && (!p.gone || p.done))
    const home_ = list.filter(([, p]) => p.done).sort((a, b) => (a[1].doneAt || 0) - (b[1].doneAt || 0))
    const order = home_.map(([id]) => id)
    const total = list.length
    const arrivals = order.length

    // the seesaw tips toward whichever side has more people on it
    let left = 0, right = 0
    for (const [, p] of list) {
      if (p.done) continue
      const x = toStage(p.x || 0)
      if (Math.abs(x - SEE.x) < SEE.half) x < SEE.x ? left++ : right++
    }
    const want = right > left ? MAX_TILT : left > right ? -MAX_TILT : tilt
    tilt += (want - tilt) * Math.min(1, dtSec * 3)
    glow += ((total ? arrivals / total : 0) - glow) * Math.min(1, dtSec * 1.2)

    // sky
    const c = (a, b) => Math.round(a + (b - a) * dusk)
    ctx.fillStyle = `rgb(${c(245, 12)}, ${c(240, 12)}, ${c(232, 14)})`
    ctx.fillRect(-2000, -2000, 6000, 6000)

    const flare = end < 0 ? 1 : (1 + 0.6 * Math.sin(Math.PI * seg(end, 1.2, 2.8))) * (1 - 0.8 * io(seg(end, 3.5, 10)))
    const fadeLand = end < 0 ? 1 : 1 - io(seg(end, 5, 10))

    // the light: grows with every arrival
    const reach = (160 + 900 * glow) * Math.min(1.3, flare + 0.2), ly = G - 60
    const g = ctx.createRadialGradient(LIGHT, ly, 0, LIGHT, ly, reach)
    g.addColorStop(0, `rgba(255, 244, 214, ${Math.min(0.95, (0.22 + 0.55 * glow) * dusk * flare)})`)
    g.addColorStop(1, 'rgba(255, 244, 214, 0)')
    ctx.fillStyle = g
    ctx.fillRect(-2000, -2000, 6000, 6000)

    // ground and the empty playground, thin lines
    ctx.strokeStyle = dusk > 0.5 ? `rgba(245,240,232,${0.55 * fadeLand})` : '#111'
    ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(40, G)
    for (let x = 40; x <= 1880; x += 4) ctx.lineTo(x, (x >= TR.a - 30 && x <= TR.b + 30) ? G : hill(x))
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(TR.a + 10, G - TR.h); ctx.lineTo(TR.a + 10, G); ctx.moveTo(TR.b - 10, G - TR.h); ctx.lineTo(TR.b - 10, G)
    ctx.moveTo(TR.a - 30, G); ctx.lineTo(TR.a, G - TR.h); ctx.moveTo(TR.b + 30, G); ctx.lineTo(TR.b, G - TR.h)
    ctx.moveTo(SEE.x - 22, G); ctx.lineTo(SEE.x, G - SEE.h); ctx.lineTo(SEE.x + 22, G); ctx.closePath()
    ctx.stroke()
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(TR.a, G - TR.h); ctx.lineTo(TR.b, G - TR.h); ctx.stroke()
    const px = Math.cos(tilt) * SEE.half, py = Math.sin(tilt) * SEE.half
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(SEE.x - px, G - SEE.h - py); ctx.lineTo(SEE.x + px, G - SEE.h + py); ctx.stroke()

    // everyone: white dots on the way (no names, no colours), resting in the light once home
    for (const [id, p] of list) {
      const s = shown[id] || (shown[id] = { x: toStage(p.x || 0), born: now, phase: Math.random() * 6 })
      let x, y, r = R, twinkle = 1
      const k = order.indexOf(id)
      if (p.done && k >= 0) {
        const [hx, hy] = spot(k)
        s.hx = s.hx === undefined ? s.x : s.hx + (hx - s.hx) * Math.min(1, dtSec * 2)
        s.hy = s.hy === undefined ? ground(s.x) - R : s.hy + (hy - s.hy) * Math.min(1, dtSec * 2)
        x = s.hx; y = s.hy
      } else {
        s.x += (toStage(p.x || 0) - s.x) * Math.min(1, dtSec * 3)
        x = s.x
        y = ground(x) - R
        if (x >= TR.a && x <= TR.b) y -= 50 * Math.abs(Math.sin(Math.PI * (x - TR.a) / ((TR.b - TR.a) / 2)))
        y -= 2 * Math.abs(Math.sin(now / 1000 * 4 + s.phase))
      }
      // everyone home: one by one they rise and become stars
      if (end > 0) {
        if (!s.star) s.star = [90 + Math.random() * 1740, 200 + Math.random() * 460, Math.random() * 6]
        const ord = k >= 0 ? total - 1 - k : 0
        const u = seg(end, 3 + Math.min(ord, 60) * 0.09, 8 + Math.min(ord, 60) * 0.09), kk = io(u)
        x = x + (s.star[0] - x) * kk + 14 * Math.sin(u * Math.PI * 2 + s.star[2]) * Math.sin(u * Math.PI)
        y = y + (s.star[1] - y) * kk
        r = R + (3.4 - R) * kk
        if (u >= 1) twinkle = 0.65 + 0.35 * Math.sin(now / 1000 * 1.7 + s.star[2] * 3)
      }
      ctx.globalAlpha = seg((now - s.born) / 1000, 0, 0.6) * (p.done ? 1 : 0.9) * twinkle
      ctx.fillStyle = dusk > 0.5 ? (p.done ? '#fff6dc' : '#f5f0e8') : '#111'
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = 1
    }
    for (const id of Object.keys(shown)) if (!players?.[id]) delete shown[id]

    // words (white on the night, fading in and out)
    const W = 'rgba(245,240,232,'
    if (openedAt !== null && t < 8) {
      const k = Math.min(seg(t, 0.3, 1.5), 1 - seg(t, 6.3, 7.5))
      text(ctx, 'It’s getting dark out.', 960, 200, 56, dusk > 0.5 ? W + k + ')' : `rgba(17,17,17,${k})`)
    }
    if (end < 0 && (openedAt === null || t > 8.5)) {
      const k = openedAt === null ? 1 : seg(t, 8.5, 9.7)
      text(ctx, 'Everyone is finding their way back to the light.', 960, 200, 48, W + (0.85 * k) + ')')
    }
    if (arrivals > 0 && end < 0) text(ctx, arrivals === 1 ? 'One person has found the light.' : `${arrivals} people have found the light.`, 960, 940, 32, W + '0.7)')
    if (end >= 0) {
      const k = (a, b) => Math.min(seg(end, a, a + 1.2), 1 - seg(end, b - 1.2, b))
      if (end < 7) text(ctx, 'Everyone made it back.', 960, 200, 56, W + k(0.5, 7) + ')')
      if (end > 9.5) text(ctx, 'Go back to your seat.', 960, 200, 56, W + seg(end, 9.5, 10.7) + ')')
      if (end > 14) text(ctx, 'Look around. Who is next to you now?', 960, 940, 36, W + (0.8 * seg(end, 14, 15.5)) + ')')
    }
  }

  return { draw, opened }
}
