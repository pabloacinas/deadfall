import type { Level, Point } from '../contracts'
import { createClearance, distanceSquared } from './geometry'

export const ZOMBIE_RADIUS = 0.30
const CELL = 0.5
const LOOK_AHEAD = 6

export function createNavigation(level: Level) {
  const { bounds } = level
  const columns = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / CELL))
  const rows = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / CELL))
  const dx = (bounds.maxX - bounds.minX) / columns
  const dz = (bounds.maxZ - bounds.minZ) / rows
  const clear = createClearance(level, ZOMBIE_RADIUS)
  const cells = Array.from({ length: columns * rows }, (_, i) => ({
    x: bounds.minX + (i % columns + 0.5) * dx,
    z: bounds.minZ + (Math.floor(i / columns) + 0.5) * dz,
  }))
  const open = cells.map(p => clear(p, p))
  const edges = cells.map((p, i) => {
    if (!open[i]) return []
    const x = i % columns, z = Math.floor(i / columns)
    const neighbors = []
    if (x > 0) neighbors.push(i - 1)
    if (x < columns - 1) neighbors.push(i + 1)
    if (z > 0) neighbors.push(i - columns)
    if (z < rows - 1) neighbors.push(i + columns)
    return neighbors.filter(j => open[j] && clear(p, cells[j]))
  })
  const next = new Int32Array(cells.length).fill(-1)
  const queue = new Int32Array(cells.length)
  let goal = -1
  const spawnIndices = cells.flatMap((_, i) =>
    open[i] && (i % columns) % 3 === 1 && Math.floor(i / columns) % 3 === 1 ? [i] : [])

  function anchor(p: Point, reachable: boolean): number {
    const x = Math.floor((p.x - bounds.minX) / dx)
    const z = Math.floor((p.z - bounds.minZ) / dz)
    let best = -1, bestDistance = Infinity
    for (let row = Math.max(0, z - 2); row <= Math.min(rows - 1, z + 2); row++) {
      for (let col = Math.max(0, x - 2); col <= Math.min(columns - 1, x + 2); col++) {
        const i = row * columns + col
        if (!open[i] || (reachable && next[i] < 0)) continue
        const distance = distanceSquared(p, cells[i])
        if (distance < bestDistance && clear(p, cells[i])) {
          best = i
          bestDistance = distance
        }
      }
    }
    return best
  }

  function update(player: Point) {
    const target = anchor(player, false)
    if (target === goal) return
    goal = target
    next.fill(-1)
    if (target < 0) return
    next[target] = target
    queue[0] = target
    let tail = 1
    for (let head = 0; head < tail; head++) {
      const current = queue[head]
      for (const neighbor of edges[current]) {
        if (next[neighbor] >= 0) continue
        next[neighbor] = current
        queue[tail++] = neighbor
      }
    }
  }

  function waypoint(from: Point, player: Point): Point {
    if (clear(from, player)) return player
    let i = anchor(from, true)
    if (i < 0) return from
    let target = cells[i]
    for (let step = 0; step < LOOK_AHEAD && next[i] !== i; step++) {
      i = next[i]
      if (!clear(from, cells[i])) break
      target = cells[i]
    }
    return target
  }

  function spawn(player: Point, enemies: readonly Point[], serial: number): Point | undefined {
    const minDistance = Math.min(5.5, Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.3)
    const angle = serial * 2.39996323
    const target = { x: player.x + 10 * Math.cos(angle), z: player.z + 10 * Math.sin(angle) }
    let choice: Point | undefined
    let score = Infinity
    function consider(i: number) {
      if (next[i] < 0) return
      const point = cells[i]
      if (distanceSquared(point, player) < minDistance ** 2) return
      const rank = distanceSquared(point, target)
      if (rank < score && enemies.every(enemy => distanceSquared(enemy, point) >= 1.3 ** 2)) {
        choice = point
        score = rank
      }
    }
    for (const i of spawnIndices) consider(i)
    if (!choice) for (let i = 0; i < cells.length; i++) consider(i)
    return choice
  }

  return { update, waypoint, spawn, clear }
}
