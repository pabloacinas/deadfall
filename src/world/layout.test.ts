import { describe, expect, it } from 'vitest'
import { LEVEL, OPERATOR_RADIUS, isPointBlocked } from './layout'

function isReachable(startX: number, startZ: number, targetX: number, targetZ: number): boolean {
  const step = 0.5
  const minX = LEVEL.bounds.minX
  const maxX = LEVEL.bounds.maxX
  const minZ = LEVEL.bounds.minZ
  const maxZ = LEVEL.bounds.maxZ
  const cols = Math.floor((maxX - minX) / step) + 1
  const rows = Math.floor((maxZ - minZ) / step) + 1
  const toCell = (x: number, z: number) => [
    Math.round((x - minX) / step),
    Math.round((z - minZ) / step),
  ] as const

  const [sx, sz] = toCell(startX, startZ)
  const [tx, tz] = toCell(targetX, targetZ)
  const visited = new Uint8Array(cols * rows)
  const queue: number[] = [sz * cols + sx]
  visited[sz * cols + sx] = 1

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]

  let head = 0
  while (head < queue.length) {
    const idx = queue[head++]
    const cx = idx % cols
    const cz = (idx - cx) / cols
    if (cx === tx && cz === tz) return true

    for (const [dx, dz] of dirs) {
      const nx = cx + dx
      const nz = cz + dz
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue
      const nIdx = nz * cols + nx
      if (visited[nIdx]) continue
      const wx = minX + nx * step
      const wz = minZ + nz * step
      if (isPointBlocked(wx, wz, OPERATOR_RADIUS, LEVEL)) continue
      visited[nIdx] = 1
      queue.push(nIdx)
    }
  }
  return false
}

describe('Patio de trasiego layout', () => {
  it('defines valid bounds and non-degenerate walls', () => {
    expect(LEVEL.bounds.minX).toBeLessThan(LEVEL.bounds.maxX)
    expect(LEVEL.bounds.minZ).toBeLessThan(LEVEL.bounds.maxZ)
    expect(LEVEL.walls.length).toBeGreaterThanOrEqual(12)
    for (const w of LEVEL.walls) {
      expect(w.minX).toBeLessThan(w.maxX)
      expect(w.minZ).toBeLessThan(w.maxZ)
    }
  })

  it('places spawn in a clear open area with comfortable margin', () => {
    expect(isPointBlocked(LEVEL.spawn.x, LEVEL.spawn.z, OPERATOR_RADIUS + 0.8, LEVEL)).toBe(false)
  })

  it('connects spawn to both West and East loops, partial hangar interior, and central crossing', () => {
    const waypoints: Array<[string, number, number]> = [
      ['Hangar interior west', -13.0, -7.5],
      ['Hangar interior east', -4.5, -7.5],
      ['West outer alley', -14.0, 1.0],
      ['West SW forklift pass', -9.0, 6.0],
      ['Central gap shortcut', 0.0, -0.5],
      ['North central plaza', -0.5, -8.5],
      ['North east rear lane', 7.0, -11.5],
      ['East quarry outer alley', 15.0, -1.5],
      ['East inner plaza', 8.8, 3.0],
      ['South east rear lane', 9.0, 10.5],
    ]
    for (const [name, x, z] of waypoints) {
      expect(isPointBlocked(x, z, OPERATOR_RADIUS, LEVEL), `${name} should be walkable`).toBe(false)
      expect(
        isReachable(LEVEL.spawn.x, LEVEL.spawn.z, x, z),
        `${name} should be reachable from spawn`
      ).toBe(true)
    }
  })
})
