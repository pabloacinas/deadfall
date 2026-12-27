import type { Box, Level, Point, Pose, Simulation } from '../contracts'

export const RUN_SPEED = 5.4
export const OPERATOR_RADIUS = 0.35
const ACCELERATION = 15.5
const FACE_SPEED = (20 / 22) * OPERATOR_RADIUS
const MAX_TRAVEL = OPERATOR_RADIUS / 2
const CONTACT_EPSILON = 1e-8
const CONTACT_PASSES = 8

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function overlaps(x: number, z: number, wall: Box): boolean {
  const dx = x - clamp(x, wall.minX, wall.maxX)
  const dz = z - clamp(z, wall.minZ, wall.maxZ)
  return dx * dx + dz * dz < (OPERATOR_RADIUS - CONTACT_EPSILON) ** 2
}

export function createSimulation(level: Level): Simulation {
  const area = {
    minX: level.bounds.minX + OPERATOR_RADIUS,
    maxX: level.bounds.maxX - OPERATOR_RADIUS,
    minZ: level.bounds.minZ + OPERATOR_RADIUS,
    maxZ: level.bounds.maxZ - OPERATOR_RADIUS,
  }
  const walls = level.walls
  let { x, z } = level.spawn
  function fits(px: number, pz: number): boolean {
    return px >= area.minX && px <= area.maxX && pz >= area.minZ && pz <= area.maxZ &&
      !walls.some(wall => overlaps(px, pz, wall))
  }
  if (!fits(x, z)) {
    throw new RangeError('Level.spawn must fit the operator circle inside bounds and outside solid walls')
  }

  let vx = 0, vz = 0
  let yaw = 0, speed = 0
  let previousX = x, previousZ = z, previousYaw = yaw, previousSpeed = speed

  function removeInwardVelocity(nx: number, nz: number) {
    const normalSpeed = vx * nx + vz * nz
    if (normalSpeed < 0) {
      vx -= normalSpeed * nx
      vz -= normalSpeed * nz
    }
  }

  function constrainToBounds(): boolean {
    const boundedX = clamp(x, area.minX, area.maxX)
    const boundedZ = clamp(z, area.minZ, area.maxZ)
    if (boundedX === x && boundedZ === z) return false
    if (boundedX !== x) removeInwardVelocity(Math.sign(boundedX - x), 0)
    if (boundedZ !== z) removeInwardVelocity(0, Math.sign(boundedZ - z))
    x = boundedX
    z = boundedZ
    return true
  }

  function resolveWall(wall: Box): boolean {
    const dx = x - clamp(x, wall.minX, wall.maxX)
    const dz = z - clamp(z, wall.minZ, wall.maxZ)
    const distanceSquared = dx * dx + dz * dz
    if (distanceSquared >= (OPERATOR_RADIUS - CONTACT_EPSILON) ** 2) return false

    // Another contact can push the center into a box at a wall junction.
    if (distanceSquared === 0) {
      const left = x - wall.minX, right = wall.maxX - x
      const near = z - wall.minZ, far = wall.maxZ - z
      const nearest = Math.min(left, right, near, far)
      if (nearest === left) {
        x = wall.minX - OPERATOR_RADIUS
        removeInwardVelocity(-1, 0)
      } else if (nearest === right) {
        x = wall.maxX + OPERATOR_RADIUS
        removeInwardVelocity(1, 0)
      } else if (nearest === near) {
        z = wall.minZ - OPERATOR_RADIUS
        removeInwardVelocity(0, -1)
      } else {
        z = wall.maxZ + OPERATOR_RADIUS
        removeInwardVelocity(0, 1)
      }
      return true
    }

    // At a rounded corner the normal points from the closest point on the box.
    const distance = Math.sqrt(distanceSquared)
    const nx = dx / distance
    const nz = dz / distance
    x += nx * (OPERATOR_RADIUS - distance)
    z += nz * (OPERATOR_RADIUS - distance)
    removeInwardVelocity(nx, nz)
    return true
  }

  function move(dt: number) {
    const substeps = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / MAX_TRAVEL))
    const slice = dt / substeps
    for (let substep = 0; substep < substeps; substep++) {
      const safeX = x, safeZ = z
      x += vx * slice
      z += vz * slice
      for (let pass = 0; pass < CONTACT_PASSES; pass++) {
        let corrected = constrainToBounds()
        for (const wall of walls) {
          if (resolveWall(wall)) corrected = true
        }
        if (!corrected) break
      }
      if (!fits(x, z)) {
        // A tight cluster of contacts may exhaust the solver. Keep a valid center.
        x = safeX
        z = safeZ
        vx = 0
        vz = 0
        break
      }
    }
  }

  function face(direction: Point) {
    yaw = Math.atan2(direction.x, direction.z)
  }

  return {
    step(dt, { move: input, aim }) {
      if (!(dt > 0) || !Number.isFinite(dt)) return
      previousX = x
      previousZ = z
      previousYaw = yaw
      previousSpeed = speed

      const inputScale = RUN_SPEED / Math.max(1, Math.hypot(input.x, input.z))
      const blend = Math.min(1, dt * ACCELERATION)
      vx += (input.x * inputScale - vx) * blend
      vz += (input.z * inputScale - vz) * blend
      move(dt)

      const dx = x - previousX, dz = z - previousZ
      speed = Math.hypot(dx, dz) / dt
      if (aim && (aim.x !== 0 || aim.z !== 0)) face(aim)
      else if (speed > FACE_SPEED) yaw = Math.atan2(dx, dz)
    },

    sample(alpha) {
      // Return detached values and preserve the exact endpoints of the fixed step.
      if (alpha >= 1) return { x, z, yaw, speed }
      const t = Math.max(0, alpha)
      const turn = yaw - previousYaw
      const shortestTurn = Math.atan2(Math.sin(turn), Math.cos(turn))
      const pose: Pose = {
        x: previousX + (x - previousX) * t,
        z: previousZ + (z - previousZ) * t,
        yaw: previousYaw + shortestTurn * t,
        speed: previousSpeed + (speed - previousSpeed) * t,
      }
      return pose
    },
  }
}
