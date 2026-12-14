// The QR screen on the projector, on the 1920×1080 stage.
// The QR code in the middle, with two corners of the film's office beside it:
// one dot alone in its cubicle (left), three at the water cooler (right).
// Everyone who has scanned and typed their name rolls in from the side and
// goes to sleep in a row along the bottom, with their name under them.
// When they're let into the game they wake, hop and go.

import { seg, hump } from './util.js'
import { drawOfficeCorners } from './opening-retraining.js'

const SCAN = 'Scan with your phone to begin your training.'
const LOCAL = 'This is a local test address. Phones can’t open it. Use the live site for phones.'

const ROLL_SPEED = 520       // px per second while rolling in
const ROW_Y = 1000           // where the sleeping arrivals rest (bottom of the dots)
const D = 30                 // arrival dot size
let warned = false

function ball(ctx, cx, bottom, d, sx = 1, sy = 1, alpha = 1) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(cx, bottom)
  ctx.scale(sx, sy)
  ctx.beginPath(); ctx.arc(0, -d / 2, d / 2, 0, Math.PI * 2); ctx.fillStyle = '#111'; ctx.fill()
  ctx.restore()
}
// qrImage: an <img> of the QR code. local: show the "local address" note.
export function createLobby(qrImage, local) {
  const arrivals = new Map()     // uid → { name, born, x, startX, target, leftAt }
  let order = []

  // Who's waiting right now: [{ uid, name }]. Newcomers roll in; anyone
  // who's gone wakes and leaves.
  function setWaiting(list, now) {
    const want = new Map(list.filter(p => p && p.uid && p.name).map(p => [p.uid, p.name]))
    for (const [uid, a] of arrivals) {
      if (!want.has(uid) && !a.leftAt) a.leftAt = now
      if (want.has(uid) && a.leftAt) a.leftAt = 0           // came back
    }
    for (const [uid, name] of want) {
      if (!arrivals.has(uid)) arrivals.set(uid, { name, born: now, seed: Math.random() * 6, x: null })
      else arrivals.get(uid).name = name
    }
    order = [...arrivals.keys()].filter(uid => !arrivals.get(uid).leftAt)
  }

  // Row positions: from the middle outwards (0, +1, −1, +2, −2…), closer
  // together as more people arrive
  function slotX(i, n) {
    const gap = Math.min(64, 1760 / Math.max(1, n))
    const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1)
    return 960 + k * gap
  }

  function draw(ctx, now, alpha = 1) {
    const t = now / 1000
    ctx.fillStyle = '#f5f0e8'
    ctx.fillRect(-2000, -2000, 6000, 6000)
    ctx.globalAlpha = alpha
    if (qrImage.complete && qrImage.naturalWidth) ctx.drawImage(qrImage, 660, 130, 600, 600)
    ctx.fillStyle = '#111'
    ctx.font = '44px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText(SCAN, 960, 800)
    if (local) { ctx.font = '18px Georgia, serif'; ctx.fillStyle = '#6b655c'; ctx.fillText(LOCAL, 960, 1066) }
    ctx.globalAlpha = 1
    try { drawOfficeCorners(ctx, t, alpha) } catch (err) { if (!warned) { warned = true; console.error(err) } }

    const n = order.length
    for (const [uid, a] of arrivals) {
      const i = order.indexOf(uid)
      if (i >= 0) a.target = slotX(i, n)
      if (a.x === null) {
        a.startX = a.target < 960 || (a.target === 960 && Math.random() < 0.5) ? -40 : 1960
        a.x = a.startX
        a.dur = Math.abs(a.target - a.startX) / ROLL_SPEED
      }
      const s = (now - a.born) / 1000
      // roll in, slowing down; later, shuffle along when the row changes
      const u = seg(s, 0, a.dur)
      if (u < 1) a.x = a.startX + (a.target - a.startX) * (1 - Math.pow(1 - u, 3))
      else {
        a.x += (a.target - a.x) * 0.08
        if (!a.stopAt) a.stopAt = a.born + a.dur * 1000
      }
      let sx = 1, sy = 1, y = ROW_Y
      const stop = a.stopAt ? (now - a.stopAt) / 1000 : -1
      if (stop > 0) {
        const land = hump(stop, 0, 0.3); sx *= 1 + 0.18 * land; sy *= 1 - 0.18 * land   // bumps to a stop
        y -= 14 * hump(stop, 0.6, 0.95)                                                 // one little hop hello
        const sleep = seg(stop, 1.5, 3)                                                 // then sleeps
        const b = Math.sin((t + a.seed) * 2 * Math.PI / 3.6)
        sx *= 1 + 0.05 * sleep + 0.04 * b * sleep; sy *= 1 - 0.07 * sleep + 0.04 * b * sleep
      }
      let fade = seg(s, 0, 0.4)
      if (a.leftAt) {
        // let in: wakes, hops up and fades away
        const l = (now - a.leftAt) / 1000
        y -= 60 * hump(l, 0, 0.7) + 120 * seg(l, 0.5, 1.4)
        fade *= 1 - seg(l, 0.4, 1.4)
        if (l > 1.5) { arrivals.delete(uid); continue }
      }
      ball(ctx, a.x, y, D, sx, sy, fade * alpha)
      if (stop > 0 && !a.leftAt) {
        ctx.globalAlpha = seg(stop, 0.6, 1.6) * alpha
        ctx.fillStyle = '#111'
        ctx.font = `${n > 40 ? 12 : 15}px Georgia, serif`
        ctx.textAlign = 'center'
        ctx.fillText(a.name, a.target, ROW_Y + 24 + (n > 26 && i % 2 ? 16 : 0))
        ctx.globalAlpha = 1
      }
    }
  }

  return { setWaiting, draw, count: () => order.length }
}
