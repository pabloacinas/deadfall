import type { Box, Level, Point } from '../contracts'

export function distanceSquared(a: Point, b: Point): number {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

export function unit(x: number, z: number): Point {
  const length = Math.hypot(x, z)
  return length > 0 ? { x: x / length, z: z / length } : { x: 0, z: 0 }
}

// Delta need not be normalized: distance is measured in units of delta.
export function rayBox(origin: Point, delta: Point, box: Box): number {
  let enter = 0, exit = Infinity
  for (const axis of ['x', 'z'] as const) {
    const min = axis === 'x' ? box.minX : box.minZ
    const max = axis === 'x' ? box.maxX : box.maxZ
    if (delta[axis] === 0) {
      if (origin[axis] < min || origin[axis] > max) return Infinity
      continue
    }
    const a = (min - origin[axis]) / delta[axis], b = (max - origin[axis]) / delta[axis]
    enter = Math.max(enter, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
    if (enter > exit) return Infinity
  }
  return enter
}

export function rayCircle(origin: Point, direction: Point, center: Point, radius: number): number {
  const x = center.x - origin.x, z = center.z - origin.z
  const forward = x * direction.x + z * direction.z
  const offset = radius * radius - (x * x + z * z - forward * forward)
  if (offset < 0 || forward + Math.sqrt(offset) < 0) return Infinity
  return Math.max(0, forward - Math.sqrt(offset))
}

export function clearLine(walls: readonly Box[], from: Point, to: Point): boolean {
  const delta = { x: to.x - from.x, z: to.z - from.z }
  return walls.every(wall => rayBox(from, delta, wall) > 1)
}

export function createClearance(level: Level, radius: number) {
  // A box expanded by a circle is the union of two strips and four corner disks.
  // Cache these shapes once and use a cheap segment bounding-box rejection first.
  const shapes = level.walls.map(({ minX, maxX, minZ, maxZ }) => ({
    outer: { minX: minX - radius, maxX: maxX + radius, minZ: minZ - radius, maxZ: maxZ + radius },
    xStrip: { minX: minX - radius, maxX: maxX + radius, minZ, maxZ },
    zStrip: { minX, maxX, minZ: minZ - radius, maxZ: maxZ + radius },
    corners: [{ x: minX, z: minZ }, { x: minX, z: maxZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }],
  }))
  const bounds = level.bounds
  function inside(p: Point) {
    return p.x >= bounds.minX + radius && p.x <= bounds.maxX - radius &&
      p.z >= bounds.minZ + radius && p.z <= bounds.maxZ - radius
  }

  return (from: Point, to: Point): boolean => {
    if (!inside(from) || !inside(to)) return false
    const minX = Math.min(from.x, to.x), maxX = Math.max(from.x, to.x)
    const minZ = Math.min(from.z, to.z), maxZ = Math.max(from.z, to.z)
    const dx = to.x - from.x, dz = to.z - from.z
    const lengthSq = dx * dx + dz * dz
    const delta = { x: dx, z: dz }
    for (const { outer, xStrip, zStrip, corners } of shapes) {
      if (minX > outer.maxX || maxX < outer.minX || minZ > outer.maxZ || maxZ < outer.minZ) continue
      if (rayBox(from, delta, xStrip) <= 1 || rayBox(from, delta, zStrip) <= 1) return false
      for (const corner of corners) {
        const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1,
          ((corner.x - from.x) * dx + (corner.z - from.z) * dz) / lengthSq))
        if ((from.x + dx * t - corner.x) ** 2 + (from.z + dz * t - corner.z) ** 2 <= radius ** 2) {
          return false
        }
      }
    }
    return true
  }
}
