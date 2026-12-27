import { describe, expect, it } from 'vitest'
import type { Box, Level, Point, Simulation } from '../contracts'
import { createSimulation, OPERATOR_RADIUS, RUN_SPEED } from './simulation'

const dt = 1 / 60
const still = { x: 0, z: 0 }
const right = { x: 1, z: 0 }
const diagonal = { x: Math.SQRT1_2, z: Math.SQRT1_2 }
const bounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }
const wall: Box = { minX: 2, maxX: 2.03, minZ: -7, maxZ: 7 }

function level(walls: Box[] = [], spawn = still): Level {
  return { bounds, spawn, walls }
}

function tick(sim: Simulation, count: number, move = right, aim: Point | null = null) {
  for (let frame = 0; frame < count; frame++) sim.step(dt, { move, aim })
  return sim.sample(1)
}

function distanceToBox(pose: Point, box: Box): number {
  return Math.hypot(
    Math.max(0, box.minX - pose.x, pose.x - box.maxX),
    Math.max(0, box.minZ - pose.z, pose.z - box.maxZ),
  )
}

describe('fixed-step movement', () => {
  it('starts on the spawn and returns detached snapshots and exact endpoints', () => {
    const sim = createSimulation(level([], { x: -3, z: 1 }))
    const start = sim.sample(1)
    expect(start).toEqual({ x: -3, z: 1, yaw: 0, speed: 0 })
    start.x = 50
    const end = tick(sim, 1)
    expect(sim.sample(0).x).toBe(-3)
    expect(sim.sample(0.5).x).toBeCloseTo((-3 + end.x) / 2)
    expect(sim.sample(0.5).speed).toBeCloseTo(end.speed / 2)
    expect(sim.sample(2)).toEqual(end)
  })

  it('uses the Kotlin acceleration and deceleration at 60 Hz', () => {
    const sim = createSimulation(level())
    const first = tick(sim, 1)
    expect(first.speed).toBeCloseTo(RUN_SPEED * 15.5 * dt, 8)
    expect(first.x).toBeCloseTo(first.speed * dt, 8)
    const cruising = tick(sim, 60)
    expect(cruising.speed).toBeCloseTo(RUN_SPEED)
    const release = tick(sim, 1, still)
    expect(release.speed).toBeCloseTo(cruising.speed * (1 - 15.5 * dt), 8)
    expect(tick(sim, 60, still).speed).toBeCloseTo(0, 6)
  })

  it('preserves partial input and limits diagonal speed', () => {
    const unit = tick(createSimulation(level()), 40)
    const analog = tick(createSimulation(level()), 40, { x: 0.4, z: 0 })
    const diag = tick(createSimulation(level()), 40, diagonal)
    const oversized = tick(createSimulation(level()), 40, { x: 1, z: 1 })
    expect(analog.speed).toBeCloseTo(unit.speed * 0.4, 8)
    expect(diag.speed).toBeCloseTo(unit.speed, 8)
    expect(oversized).toEqual(diag)
  })

  it('aims independently, follows movement without aim, then holds at rest', () => {
    const sim = createSimulation(level())
    const moving = tick(sim, 30, right, { x: 0, z: -1 })
    expect(moving.x).toBeGreaterThan(1)
    expect(moving.z).toBe(0)
    expect(moving.yaw).toBe(Math.PI)
    expect(tick(sim, 1).yaw).toBe(Math.PI / 2)
    expect(tick(sim, 50, still, still).yaw).toBe(Math.PI / 2)
    expect(tick(sim, 1, still, { x: -1, z: 0 }).yaw).toBe(-Math.PI / 2)
  })

  it('interpolates yaw via the shorter arc across ±π', () => {
    const sim = createSimulation(level())
    const before = tick(sim, 1, still, { x: 0.01, z: -1 })
    const after = tick(sim, 1, still, { x: -0.01, z: -1 })
    expect(sim.sample(0).yaw).toBe(before.yaw)
    expect(Math.abs(sim.sample(0.5).yaw)).toBeCloseTo(Math.PI, 7)
    expect(sim.sample(1).yaw).toBe(after.yaw)
  })
})

describe('circle contacts', () => {
  it('halts at a thin wall, reports zero speed, and reverses immediately', () => {
    const sim = createSimulation(level([wall]))
    const contact = tick(sim, 90)
    expect(contact.x).toBeCloseTo(2 - OPERATOR_RADIUS, 8)
    expect(contact.speed).toBeCloseTo(0, 8)
    expect(tick(sim, 1, { x: -1, z: 0 }).x).toBeLessThan(contact.x)
  })

  it('slides along a wall, then releases at its end', () => {
    const shortWall = { ...wall, maxZ: 2 }
    const sim = createSimulation(level([shortWall], { x: 1.4, z: 0 }))
    const sliding = tick(sim, 30, diagonal)
    expect(sliding.x).toBeCloseTo(2 - OPERATOR_RADIUS, 8)
    expect(sliding.z).toBeGreaterThan(1.5)
    expect(sliding.speed).toBeCloseTo(RUN_SPEED * Math.SQRT1_2, 2)
    const leaving = tick(sim, 36, diagonal)
    expect(leaving.x).toBeGreaterThan(shortWall.maxX)
    expect(leaving.z).toBeGreaterThan(shortWall.maxZ + OPERATOR_RADIUS)
  })

  it('allows the radius to enter the gap around a rounded box corner', () => {
    const box = { minX: 2, maxX: 3, minZ: 2, maxZ: 3 }
    const sim = createSimulation(level([box]))
    const contact = tick(sim, 110, diagonal)
    expect(distanceToBox(contact, box)).toBeCloseTo(OPERATOR_RADIUS, 8)
    expect(contact.x).toBeCloseTo(2 - OPERATOR_RADIUS * Math.SQRT1_2, 8)
    expect(contact.z).toBeCloseTo(contact.x, 8)
  })

  it('combines multiple contacts at a wall and world edge on every tick', () => {
    const upperEdge = { ...bounds, maxZ: 4 }
    const sim = createSimulation({ ...level([wall]), bounds: upperEdge })
    for (let frame = 0; frame < 110; frame++) {
      const current = tick(sim, 1, diagonal)
      expect(current.x).toBeLessThanOrEqual(wall.minX - OPERATOR_RADIUS + 1e-8)
      expect(current.z).toBeLessThanOrEqual(upperEdge.maxZ - OPERATOR_RADIUS)
    }
    const atCorner = sim.sample(1)
    expect(atCorner.z).toBeCloseTo(upperEdge.maxZ - OPERATOR_RADIUS, 8)
    expect(atCorner.speed).toBeCloseTo(0, 8)
  })

  it('does not cross solid walls even with a larger movement increment', () => {
    const sim = createSimulation(level([wall]))
    sim.step(1, { move: right, aim: null })
    expect(sim.sample(1).x).toBeCloseTo(2 - OPERATOR_RADIUS, 8)
  })

  it('rejects a blocked or out-of-bounds spawn and accepts an exact tangent', () => {
    expect(() => createSimulation(level([wall], { x: 2, z: 0 }))).toThrow(RangeError)
    expect(() => createSimulation(level([], { x: 9.8, z: 0 }))).toThrow(RangeError)
    expect(() => createSimulation(level([wall], { x: 2 - OPERATOR_RADIUS, z: 0 }))).not.toThrow()
  })
})
