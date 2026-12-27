import { describe, expect, it } from 'vitest'
import type { Combat, CombatEvent, CombatInput } from '../combat-contracts'
import type { Level } from '../contracts'
import { createSimulation, OPERATOR_RADIUS } from '../game/simulation'
import { LEVEL, isPointBlocked } from '../world/layout'
import { createCombat } from './index'
import { clearLine, distanceSquared } from './geometry'
import { ZOMBIE_RADIUS } from './navigation'

const DT = 1 / 60
const zero = { x: 0, z: 0 }
const idle: CombatInput = { move: zero, aim: null, fire: false, reload: false }
const boxLevel: Level = { spawn: zero, bounds: { minX: -16, maxX: 16, minZ: -14, maxZ: 14 }, walls: [] }

function ticks(game: Combat, n: number, input = idle): CombatEvent[] {
  const events: CombatEvent[] = []
  for (let i = 0; i < n; i++) {
    game.step(DT, input)
    events.push(...game.drain())
  }
  return events
}

describe('combat contract', () => {
  it('uses the 0.1 operator movement and preserves pure, independent samples', () => {
    const game = createCombat(LEVEL)
    const player = createSimulation(LEVEL)
    const input = { ...idle, move: { x: 1, z: -1 }, aim: { x: 0, z: -1 } }
    for (let i = 0; i < 80; i++) {
      game.step(DT, input)
      player.step(DT, input)
    }
    const original = game.sample(1)
    expect(original.player).toEqual(player.sample(1))
    expect(game.sample(0.5).player).toEqual(player.sample(0.5))
    expect(isPointBlocked(original.player.x, original.player.z, OPERATOR_RADIUS)).toBe(false)
    original.player.x = -100
    expect(game.sample(1).player.x).not.toBe(-100)
  })

  it('starts on tick 180; the pistol needs a new press and the rifle repeats', () => {
    const game = createCombat(boxLevel)
    const aim = { x: -3, z: 0 }
    ticks(game, 179)
    expect(game.sample(1)).toMatchObject({ stage: 'countdown', wave: 1, remaining: 4, ammo: 9 })
    game.step(DT, { ...idle, aim, fire: true })
    expect(game.sample(1)).toMatchObject({ stage: 'wave', seconds: 0, ammo: 8 })
    expect(game.drain()).toHaveLength(1)
    expect(game.drain()).toEqual([])
    expect(ticks(game, 40, { ...idle, aim, fire: true })).toEqual([])
    ticks(game, 1)
    expect(ticks(game, 1, { ...idle, aim, fire: true })).toHaveLength(1)
    const events = ticks(game, 38, { ...idle, aim, fire: true, select: 'rifle' })
    expect(events.filter(event => event.kind === 'switch')).toHaveLength(1)
    expect(events.filter(event => event.kind === 'shot').length).toBeGreaterThan(2)
  })

  it('ignores a missing or zero aim and expires a missed shot at range', () => {
    const game = createCombat({ ...boxLevel, bounds: { minX: -28, maxX: 28, minZ: -28, maxZ: 28 } })
    ticks(game, 180)
    expect(ticks(game, 1, { ...idle, fire: true, aim: zero })).toEqual([])
    ticks(game, 1)
    expect(ticks(game, 1, { ...idle, fire: true })).toEqual([])
    ticks(game, 1)
    expect(ticks(game, 1, { ...idle, aim: { x: -2, z: 0 }, fire: true })).toEqual([
      { kind: 'shot', weapon: 'pistol', from: zero, to: { x: -19, z: 0 }, hit: 'miss' },
    ])
  })

  it('keeps independent magazines, cancels reload on switch and refills from unlimited reserve', () => {
    const game = createCombat(boxLevel)
    const aim = { x: -1, z: 0 }
    ticks(game, 180)
    ticks(game, 1, { ...idle, aim, fire: true })
    expect(ticks(game, 1, { ...idle, reload: true })).toEqual([{ kind: 'reload', weapon: 'pistol' }])
    const switched = ticks(game, 1, { ...idle, select: 'rifle' })
    expect(switched).toEqual([{ kind: 'switch', weapon: 'rifle' }])
    expect(game.sample(1)).toMatchObject({ ammo: 24, reload: 0 })
    ticks(game, 1, { ...idle, select: 'pistol' })
    expect(game.sample(1)).toMatchObject({ ammo: 8, reload: 0 })
    ticks(game, 1, { ...idle, reload: true })
    expect(ticks(game, 68, { ...idle, aim, fire: true })).toEqual([])
    expect(game.sample(1).ammo).toBe(8)
    ticks(game, 1)
    expect(game.sample(1)).toMatchObject({ reload: 0, ammo: 9 })
  })

  it('stops a shot at the actual patio barrier', () => {
    const level = { ...LEVEL, spawn: { x: 2, z: 0.5 } }
    const game = createCombat(level)
    ticks(game, 180)
    const shot = ticks(game, 1, { ...idle, aim: { x: 0, z: -1 }, fire: true })[0]
    expect(shot).toMatchObject({ kind: 'shot', hit: 'wall', to: { x: 2 } })
    if (shot.kind === 'shot') expect(shot.to.z).toBeCloseTo(-0.3, 10)
    expect(game.sample(1).kills).toBe(0)
    expect(game.sample(1).zombies.every(enemy => enemy.health === 1)).toBe(true)
  })

  it('does not damage a zombie in the line of fire behind cover in S-04', () => {
    const game = createCombat({ ...LEVEL, spawn: { x: -13.5, z: -8.5 } })
    let target
    for (let frame = 0; frame < 420; frame++) {
      ticks(game, 1)
      const current = game.sample(1)
      target = current.zombies.find(enemy => !clearLine(LEVEL.walls, current.player, enemy))
      if (target) break
    }
    expect(target).toBeDefined()
    const p = game.sample(1).player
    const events = ticks(game, 1, {
      ...idle, aim: { x: target!.x - p.x, z: target!.z - p.z }, fire: true,
    })
    expect(events).toEqual([expect.objectContaining({ kind: 'shot', hit: 'wall' })])
    expect(game.sample(1).zombies.find(enemy => enemy.id === target!.id)?.health).toBe(1)
  })
})

describe('real S-04 layout at 60 Hz', () => {
  it('queues two enemies at the eight-zombie cap and separates the pack', () => {
    const game = createCombat(LEVEL)
    const circuit = [{ x: 4, z: 10 }, { x: -4, z: 10 }, { x: -4, z: 2 }, { x: 4, z: 2 }]
    let waypoint = 0, atCap = false
    for (let frame = 0; frame < 60 * 105; frame++) {
      const state = game.sample(1)
      if (state.stage === 'lost') break
      if (state.wave !== 3) {
        const target = state.zombies.find(enemy => clearLine(LEVEL.walls, state.player, enemy))
        game.step(DT, {
          ...idle, select: 'rifle', reload: !target || state.ammo === 0, fire: Boolean(target),
          aim: target ? { x: target.x - state.player.x, z: target.z - state.player.z } : null,
        })
      } else {
        if (distanceSquared(state.player, circuit[waypoint]) < 0.6 ** 2) waypoint = (waypoint + 1) % circuit.length
        const target = circuit[waypoint]
        game.step(DT, { ...idle, move: { x: target.x - state.player.x, z: target.z - state.player.z } })
        expect(state.zombies.length).toBeLessThanOrEqual(8)
        if (state.zombies.length === 8 && state.remaining === 10) {
          atCap = true
          for (const a of state.zombies) {
            for (const b of state.zombies) {
              if (a.id < b.id) expect(distanceSquared(a, b)).toBeGreaterThan(0.45 ** 2)
            }
          }
          break
        }
      }
      game.drain()
    }
    expect(atCap).toBe(true)
  })

  it('recovers only after six seconds without contact damage', () => {
    const game = createCombat(LEVEL)
    let lastHurt = -Infinity, previousHealth = 100, recovered = false, recoveringSteps = 0
    for (let frame = 0; frame < 60 * 45; frame++) {
      const f = game.sample(1)
      if (f.stage === 'lost' || f.stage === 'won') break
      const target = f.zombies.find(enemy => clearLine(LEVEL.walls, f.player, enemy))
      const engage = Number.isFinite(lastHurt) && f.wave === 1
      game.step(DT, {
        ...idle, select: 'rifle', fire: engage && Boolean(target), reload: engage && f.ammo === 0,
        aim: engage && target ? { x: target.x - f.player.x, z: target.z - f.player.z } : null,
        move: f.wave > 1 && f.player.z > -5 ? { x: 0, z: -1 } : zero,
      })
      const health = game.sample(1).health
      if (game.drain().some(event => event.kind === 'hurt')) lastHurt = frame
      if (health > previousHealth + 1e-8) {
        expect(frame - lastHurt).toBeGreaterThanOrEqual(360)
        expect(health - previousHealth).toBeCloseTo(15 * DT, 7)
        recoveringSteps++
      } else if (frame - lastHurt < 360) expect(health).toBeLessThanOrEqual(previousHealth)
      if (health === 100 && recoveringSteps > 0) {
        recovered = true
        break
      }
      previousHealth = health
    }
    expect(recovered).toBe(true)
  })

  it('completes 4/7/10 with deterministic play, valid spawns and no wall penetration', () => {
    function play() {
      const game = createCombat(LEVEL)
      const seen = new Set<number>()
      const waveKills = new Map<number, number>()
      const breakTicks = new Map<number, number>()
      let maximum = 0, elapsed = 0, blockedApproach = false
      for (; elapsed < 60 * 105; elapsed++) {
        const f = game.sample(1)
        if (f.stage === 'won' || f.stage === 'lost') break
        if (f.stage === 'break') {
          expect(f.remaining).toBe(0)
          breakTicks.set(f.wave, (breakTicks.get(f.wave) ?? 0) + 1)
        }
        const options = f.zombies.filter(enemy => clearLine(LEVEL.walls, f.player, enemy))
        const target = options.sort((a, b) => distanceSquared(a, f.player) - distanceSquared(b, f.player))[0]
        if (f.zombies.length > options.length) blockedApproach = true
        game.step(DT, {
          ...idle, select: 'rifle', reload: f.ammo < f.capacity && (!target || f.ammo === 0),
          aim: target ? { x: target.x - f.player.x, z: target.z - f.player.z } : null,
          fire: Boolean(target),
        })
        const after = game.sample(1)
        maximum = Math.max(maximum, after.zombies.length)
        for (const enemy of after.zombies) {
          expect(isPointBlocked(enemy.x, enemy.z, ZOMBIE_RADIUS)).toBe(false)
          if (seen.has(enemy.id)) continue
          seen.add(enemy.id)
          expect(distanceSquared(enemy, after.player)).toBeGreaterThan((5.5 - 2.7 * DT) ** 2)
        }
        for (const event of game.drain()) {
          if (event.kind === 'kill') waveKills.set(f.wave, (waveKills.get(f.wave) ?? 0) + 1)
        }
      }
      const final = game.sample(1)
      expect(final).toMatchObject({ stage: 'won', kills: 21, remaining: 0, wave: 3, seconds: 0 })
      expect([...waveKills.values()]).toEqual([4, 7, 10])
      expect([...breakTicks.values()]).toEqual([300, 300])
      expect(maximum).toBeLessThanOrEqual(8)
      expect(blockedApproach).toBe(true)
      expect(seen.size).toBe(21)
      expect(ticks(game, 360, { ...idle, move: { x: 1, z: 0 }, select: 'pistol', fire: true })).toEqual([])
      expect(game.sample(0)).toEqual(final)
      return { elapsed, maximum, health: final.health }
    }
    expect(play()).toEqual(play())
  })

  it('reaches and attacks a stationary player inside the hangar, then freezes at defeat', () => {
    const game = createCombat({ ...LEVEL, spawn: { x: -13.5, z: -8.5 } })
    let lastHurt = -100, firstHurt = Infinity, bites = 0
    for (let i = 0; i < 60 * 35 && game.sample(1).stage !== 'lost'; i++) {
      const f = game.sample(1)
      expect(f.zombies.every(enemy => !isPointBlocked(enemy.x, enemy.z, ZOMBIE_RADIUS))).toBe(true)
      game.step(DT, idle)
      for (const event of game.drain()) {
        if (event.kind !== 'hurt') continue
        expect(i - lastHurt).toBeGreaterThanOrEqual(36)
        firstHurt = Math.min(firstHurt, i)
        lastHurt = i
        bites++
      }
    }
    const lost = game.sample(1)
    expect(lost).toMatchObject({ stage: 'lost', health: 0, kills: 0 })
    expect(firstHurt / 60).toBeLessThan(14)
    expect(bites).toBe(5)
    expect(ticks(game, 360, { ...idle, select: 'rifle', move: { x: 1, z: 0 }, fire: true })).toEqual([])
    expect(game.sample(0.5)).toEqual(lost)
  })
})
