import { config } from './config.js'
import { generateMaze } from './maze.js'

// ── Start positions ───────────────────────────────────────────────────

// Finding rounds: corners first, then edge midpoints, so up to 8 people
// start spread out.
//   0 top-left · 1 bottom-right · 2 top-right · 3 bottom-left
//   4 top-middle · 5 bottom-middle · 6 left-middle · 7 right-middle
export function slotCell(slot, cols, rows) {
  const mc = Math.floor(cols / 2)
  const mr = Math.floor(rows / 2)
  const cells = [
    [0, 0], [cols - 1, rows - 1], [cols - 1, 0], [0, rows - 1],
    [mc, 0], [mc, rows - 1], [0, mr], [cols - 1, mr],
  ]
  return cells[slot % cells.length]
}

// Battle: Red spread down the left edge, Blue down the right edge.
export function teamCell(team, index, teamSize, grid) {
  const col = team === 'red' ? 0 : grid - 1
  const row = Math.min(grid - 1, Math.floor(((index + 0.5) * grid) / Math.max(1, teamSize)))
  return [col, row]
}

// role: 'solo' | [col, row] start cell (multiplayer)
// opts.view: show only this many cells across, following the ball (big maze)
// opts.hole: draw the hole in the centre cell (big maze)
// opts.dark: night colours (big maze): black ground, off-white walls, ball and centre
export function createGame(mazeCanvas, onWin, role = 'solo', opts = {}) {
  const ctx = mazeCanvas.getContext('2d')

  // Colours: normal, or swapped for the dark big maze
  const BG  = opts.dark ? config.ink : config.bg
  const INK = opts.dark ? config.bg : config.ink

  let maze = null
  let cols = 0
  let rows = 0
  let cellSize = 0

  // Ball state in pixel coords
  let ballX = 0
  let ballY = 0
  let velX = 0
  let velY = 0

  // Acceleration (battle, or every round if config.accelerateAllRounds):
  // holding a direction builds speed over config.accelSeconds
  let accelerate = false
  let held = null   // unit direction being held, or null

  // Goal cell (bottom-right corner) — solo only
  let goalX = 0
  let goalY = 0

  // Other players (multiplayer only), in maze coords: id → { mx, my }
  let others = {}
  // What to draw for other players (see setScene)
  let scene = { balls: [], lines: [], me: {} }
  // Round 1 trails: lists of { x, y, f } in cells, newest first; f = 0 at
  // the newest end … 1 at the oldest (where the line has thinned away)
  let trails = []

  let won = false

  // Ball radius and speed scale with the cell, so they fit any maze size
  const radius = () => config.ballSize * cellSize

  function init(seed, grid) {
    won = false
    cols = grid || config.gridSize
    rows = cols
    maze = generateMaze(seed, cols, rows)
    layout()
    velX = 0
    velY = 0
    held = null
    others = {}
    scene = { balls: [], lines: [], me: {} }
    trails = []

    if (role === 'solo') {
      // Solo: start top-left, goal bottom-right
      ballX = cellSize * 0.5
      ballY = cellSize * 0.5
      goalX = cellSize * (cols - 0.5)
      goalY = cellSize * (rows - 0.5)
    } else {
      const [c, r] = role
      ballX = cellSize * (c + 0.5)
      ballY = cellSize * (r + 0.5)
    }
  }

  function layout() {
    const size = mazeCanvas.width  // square canvas
    cellSize = size / (opts.view || cols)
  }

  // Zoomed view: the top-left corner of what's shown, keeping the ball in
  // the middle but not scrolling past the maze's edges
  function camera() {
    if (!opts.view) return [0, 0]
    const size = mazeCanvas.width
    const span = cols * cellSize
    const clamp = (v) => Math.max(0, Math.min(span - size, v))
    return [clamp(ballX - size / 2), clamp(ballY - size / 2)]
  }

  // ── Collision helpers ──────────────────────────────────────────────

  function cellOf(px, py) {
    return {
      c: Math.floor(px / cellSize),
      r: Math.floor(py / cellSize),
    }
  }

  // Returns true if wall exists between adjacent cells in direction d from (r,c)
  // d: 0=top,1=right,2=bottom,3=left
  function hasWall(r, c, d) {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return true
    return maze[r][c].walls[d]
  }

  // Check if a circle at (cx,cy) with given radius overlaps a wall segment and push it out.
  // Returns { x, y, hitX, hitY } where hitX/hitY indicate which axes were blocked.
  function resolveWalls(cx, cy, radius) {
    let hitX = false
    let hitY = false
    const half = config.wallThickness / 2

    // We test the four walls of the cell the ball center is in,
    // plus neighboring cells the ball's footprint might overlap.
    const minC = Math.max(0, Math.floor((cx - radius) / cellSize))
    const maxC = Math.min(cols - 1, Math.floor((cx + radius) / cellSize))
    const minR = Math.max(0, Math.floor((cy - radius) / cellSize))
    const maxR = Math.min(rows - 1, Math.floor((cy + radius) / cellSize))

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const left   = c * cellSize
        const top    = r * cellSize
        const right  = left + cellSize
        const bottom = top + cellSize

        // Top wall of this cell
        if (hasWall(r, c, 0)) {
          const wallY = top
          if (cy - radius < wallY + half && cy > wallY - half) {
            // Ball is too close to this horizontal wall from below
            if (cx > left - half && cx < right + half) {
              cy = wallY + half + radius
              hitY = true
            }
          }
        }

        // Bottom wall of this cell
        if (hasWall(r, c, 2)) {
          const wallY = bottom
          if (cy + radius > wallY - half && cy < wallY + half) {
            if (cx > left - half && cx < right + half) {
              cy = wallY - half - radius
              hitY = true
            }
          }
        }

        // Left wall of this cell
        if (hasWall(r, c, 3)) {
          const wallX = left
          if (cx - radius < wallX + half && cx > wallX - half) {
            if (cy > top - half && cy < bottom + half) {
              cx = wallX + half + radius
              hitX = true
            }
          }
        }

        // Right wall of this cell
        if (hasWall(r, c, 1)) {
          const wallX = right
          if (cx + radius > wallX - half && cx < wallX + half) {
            if (cy > top - half && cy < bottom + half) {
              cx = wallX - half - radius
              hitX = true
            }
          }
        }
      }
    }

    // Keep ball inside outer border
    const border = half + radius
    if (cx < border) { cx = border; hitX = true }
    if (cx > cols * cellSize - border) { cx = cols * cellSize - border; hitX = true }
    if (cy < border) { cy = border; hitY = true }
    if (cy > rows * cellSize - border) { cy = rows * cellSize - border; hitY = true }

    return { x: cx, y: cy, hitX, hitY }
  }

  // ── Game loop ──────────────────────────────────────────────────────

  function update(dt) {
    if (won) return

    if (accelerate && held) {
      // Build speed toward the top speed (the same top speed as the
      // non-accelerating rounds), keeping it through turns
      const top = config.speed * config.friction * cellSize
      const gain = config.accelSeconds > 0 ? (top / config.accelSeconds) * dt : top
      const s = Math.min(top, Math.hypot(velX, velY) + gain)
      velX = held.x * s
      velY = held.y * s
    } else {
      // Apply friction every frame regardless of input — caller overlays input direction
      // (when accelerating and nothing is held, this is the coast to a stop)
      velX *= config.friction
      velY *= config.friction
    }

    // Sub-step to prevent tunneling at high speeds or low frame rates
    const r = radius()
    const steps = Math.ceil((Math.hypot(velX, velY) * dt) / (r * 0.5)) + 1
    const subDt = dt / steps

    for (let i = 0; i < steps; i++) {
      ballX += velX * subDt
      ballY += velY * subDt

      const result = resolveWalls(ballX, ballY, r)
      ballX = result.x
      ballY = result.y
      if (result.hitX) velX = 0
      if (result.hitY) velY = 0
    }

    // Win condition — solo only. Multiplayer meetings are detected in main.js.
    if (role === 'solo') {
      const dx = ballX - goalX
      const dy = ballY - goalY
      if (Math.hypot(dx, dy) < r * 2.5) {
        won = true
        onWin()
      }
    }
  }

  function draw() {
    const size = mazeCanvas.width
    ctx.clearRect(0, 0, size, size)

    // Background
    ctx.fillStyle = BG
    ctx.fillRect(0, 0, size, size)

    const [camX, camY] = camera()
    ctx.save()
    ctx.translate(-camX, -camY)

    // Fog of war clip
    const vis = config.visibleRadius
    if (vis > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(ballX, ballY, vis, 0, Math.PI * 2)
      ctx.clip()
    }

    drawMaze(camX, camY)
    if (role === 'solo') drawGoal()
    else { drawTrails(); drawOthers() }
    if (opts.hole) drawHole()

    if (vis > 0) ctx.restore()

    drawBall()
    ctx.restore()
  }

  // Big maze: a solid black square in the centre cell
  function drawHole() {
    const c = Math.floor(cols / 2) + 0.5
    const h = config.finalHoleRadius * cellSize
    ctx.fillStyle = INK
    ctx.fillRect(c * cellSize - h, c * cellSize - h, 2 * h, 2 * h)
  }

  // Thin black line, thinning to nothing toward its oldest end
  function drawTrails() {
    if (!trails.length) return
    const MAX_WIDTH = 1.5
    ctx.save()
    ctx.strokeStyle = INK
    ctx.lineCap = 'round'
    for (const pts of trails) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]
        const b = pts[i + 1]
        const w = MAX_WIDTH * (1 - (a.f + b.f) / 2)
        if (w < 0.15) continue
        ctx.lineWidth = w
        ctx.beginPath()
        ctx.moveTo(a.x * cellSize, a.y * cellSize)
        ctx.lineTo(b.x * cellSize, b.y * cellSize)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  // Other players, as described by setScene():
  //   lines: pairs of ids ('me' = this ball) joined by a thin line
  //   balls: { id, color, filled } — filled disc, or a thin hollow ring
  function drawOthers() {
    const pos = (id) => {
      if (id === 'me') return [ballX, ballY]
      const o = others[id]
      return o ? [o.mx * cellSize, o.my * cellSize] : null
    }
    const r = radius()

    ctx.lineWidth = 1
    ctx.strokeStyle = INK
    for (const [a, b] of scene.lines) {
      const pa = pos(a)
      const pb = pos(b)
      if (!pa || !pb) continue
      ctx.beginPath()
      ctx.moveTo(pa[0], pa[1])
      ctx.lineTo(pb[0], pb[1])
      ctx.stroke()
    }

    for (const ball of scene.balls) {
      const p = pos(ball.id)
      if (!p) continue
      ctx.beginPath()
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2)
      if (ball.filled) {
        ctx.fillStyle = ball.color || INK
        ctx.fill()
      } else {
        // Fill with background first so link lines don't show through the ring
        ctx.fillStyle = BG
        ctx.fill()
        ctx.strokeStyle = ball.color || INK
        ctx.stroke()
      }
    }
  }

  // (camX, camY: only the cells in view are drawn)
  function drawMaze(camX = 0, camY = 0) {
    ctx.strokeStyle = INK
    ctx.lineWidth = config.wallThickness
    ctx.lineCap = 'square'

    const size = mazeCanvas.width
    const r0 = Math.max(0, Math.floor(camY / cellSize) - 1)
    const r1 = Math.min(rows, Math.ceil((camY + size) / cellSize) + 1)
    const c0 = Math.max(0, Math.floor(camX / cellSize) - 1)
    const c1 = Math.min(cols, Math.ceil((camX + size) / cellSize) + 1)
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        const x = c * cellSize
        const y = r * cellSize
        const walls = maze[r][c].walls

        ctx.beginPath()
        // Top
        if (walls[0]) {
          ctx.moveTo(x, y)
          ctx.lineTo(x + cellSize, y)
        }
        // Right
        if (walls[1]) {
          ctx.moveTo(x + cellSize, y)
          ctx.lineTo(x + cellSize, y + cellSize)
        }
        // Bottom
        if (walls[2]) {
          ctx.moveTo(x, y + cellSize)
          ctx.lineTo(x + cellSize, y + cellSize)
        }
        // Left
        if (walls[3]) {
          ctx.moveTo(x, y)
          ctx.lineTo(x, y + cellSize)
        }
        ctx.stroke()
      }
    }
  }

  function drawGoal() {
    ctx.beginPath()
    ctx.arc(goalX, goalY, radius() * 1.4, 0, Math.PI * 2)
    ctx.strokeStyle = INK
    ctx.lineWidth = config.wallThickness
    ctx.stroke()
  }

  // My ball: solid (ink, or my team colour). In the battle it also gets a
  // thin ink ring so I can pick myself out from my teammates.
  function drawBall() {
    const me = scene.me
    const r = radius()
    ctx.beginPath()
    ctx.arc(ballX, ballY, r, 0, Math.PI * 2)
    ctx.fillStyle = me.color || INK
    ctx.fill()
    if (me.ring) {
      ctx.beginPath()
      ctx.arc(ballX, ballY, r + 3, 0, Math.PI * 2)
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  // Public API — main.js drives the loop, calling step() then draw() each frame
  return {
    start(seed, grid) {
      init(seed, grid)
    },

    restart(seed, grid) {
      init(seed, grid)
    },

    // Direction from the pad: (dx, dy) each -1…1. Speed is config.speed cells/s.
    setDirection(dx, dy) {
      if (won) return
      const mag = Math.hypot(dx, dy)
      if (accelerate) {
        held = mag > 0 ? { x: dx / mag, y: dy / mag } : null
        return
      }
      if (mag > 0) {
        const speed = config.speed * cellSize
        velX = (dx / mag) * speed
        velY = (dy / mag) * speed
      }
    },

    step(dt) {
      update(dt)
    },

    draw() {
      draw()
    },

    resize() {
      // Keep the ball in the same maze spot when the canvas changes size
      const mx = cellSize ? ballX / cellSize : 0.5
      const my = cellSize ? ballY / cellSize : 0.5
      layout()
      ballX = mx * cellSize
      ballY = my * cellSize
    },

    // Ball position in maze coordinates (cell units, e.g. 0.5 = center of cell 0)
    getPosition() {
      return { mx: ballX / cellSize, my: ballY / cellSize }
    },

    // Ball velocity in cells per second
    getVelocity() {
      return { vx: velX / cellSize, vy: velY / cellSize }
    },

    // Other players' positions this round (maze coords): { id: { mx, my } }
    setOthers(map) {
      others = map
    },

    // Round 1: partner trails to draw (see drawTrails)
    setTrails(list) {
      trails = list || []
    },

    // Gradual speed-up while a direction is held (true/false)
    setAccelerate(on) {
      accelerate = !!on
      held = null
    },

    // Move the ball by (dx, dy) cells straight away (a bounce), stopping at
    // walls, and come to rest
    push(dx, dy) {
      const r = radius()
      const tx = dx * cellSize
      const ty = dy * cellSize
      const steps = Math.ceil(Math.hypot(tx, ty) / (r * 0.5)) + 1
      for (let i = 0; i < steps; i++) {
        const res = resolveWalls(ballX + tx / steps, ballY + ty / steps, r)
        ballX = res.x
        ballY = res.y
      }
      velX = 0
      velY = 0
      held = null
    },

    // What to draw: { balls: [{id, color, filled}], lines: [[a, b]], me: {color, ring} }
    setScene(next) {
      scene = { balls: [], lines: [], me: {}, ...next }
    },

    // Ids of other players whose ball is touching mine right now
    touching() {
      const meetDist = config.ballSize * 2
      const mx = ballX / cellSize
      const my = ballY / cellSize
      return Object.entries(others)
        .filter(([, o]) => Math.hypot(mx - o.mx, my - o.my) < meetDist)
        .map(([id]) => id)
    },

    // Testing aid (phone.html?debug): jump the ball to a maze position
    teleport(mx, my) {
      ballX = mx * cellSize
      ballY = my * cellSize
      velX = 0
      velY = 0
    },

    get cellSize() { return cellSize },

    get grid() { return cols },

    // Testing aid: what's being drawn for other players
    get scene() { return scene },

    // Testing aid: the maze cells ([row][col].walls = [top, right, bottom, left])
    get maze() { return maze },

    get won() { return won },
  }
}
