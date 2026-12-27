import type { Combat, CombatEvent, CombatInput, Stage, Weapon } from '../combat-contracts'
import type { Level, Point, Pose } from '../contracts'
import { createSimulation } from '../game/simulation'
import { rayBox, rayCircle, unit } from './geometry'
import { createHorde } from './horde'
import { ZOMBIE_RADIUS } from './navigation'

const WEAPONS = {
  pistol: { capacity: 9, damage: 38, interval: 0.24, reload: 1.15, range: 19 },
  rifle: { capacity: 24, damage: 25, interval: 0.11, reload: 1.55, range: 24 },
}
const WAVES = [
  { count: 4, health: 75, speed: 2.10 },
  { count: 7, health: 90, speed: 2.40 },
  { count: 10, health: 100, speed: 2.70 },
]
const MAX_ZOMBIES = 8
const EPSILON = 1e-8

function countdown(value: number, dt: number) {
  return value - dt <= EPSILON ? 0 : value - dt
}

function interpolate(previous: Pose, current: Pose, alpha: number): Pose {
  const angle = current.yaw - previous.yaw
  return {
    x: previous.x + (current.x - previous.x) * alpha,
    z: previous.z + (current.z - previous.z) * alpha,
    yaw: previous.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * alpha,
    speed: previous.speed + (current.speed - previous.speed) * alpha,
  }
}

export function createCombat(level: Level): Combat {
  const movement = createSimulation(level)
  const horde = createHorde(level)
  const { enemies } = horde
  const ammo = { pistol: WEAPONS.pistol.capacity, rifle: WEAPONS.rifle.capacity }
  let events: CombatEvent[] = []
  let stage: Stage = 'countdown'
  let seconds = 3, wave = 0, pending = WAVES[0].count, kills = 0
  let nextId = 1, spawnTimer = 0
  let health = 100, invulnerability = 0, recoveryDelay = 0
  let weapon: Weapon = 'pistol'
  let reload = 0, cooldown = 0
  let fireHeld = false

  function updateWeapon(dt: number, input: CombatInput) {
    cooldown = countdown(cooldown, dt)
    if (input.select && input.select !== weapon) {
      weapon = input.select
      reload = 0
      events.push({ kind: 'switch', weapon })
    }
    if (reload > 0) {
      reload = countdown(reload, dt)
      if (reload === 0) ammo[weapon] = WEAPONS[weapon].capacity
    }
    if (input.reload && reload === 0 && ammo[weapon] < WEAPONS[weapon].capacity) {
      reload = WEAPONS[weapon].reload
      events.push({ kind: 'reload', weapon })
    }
  }

  function shoot(player: Pose, aim: Point) {
    const direction = unit(aim.x, aim.z)
    if (direction.x === 0 && direction.z === 0) return
    const spec = WEAPONS[weapon]
    ammo[weapon]--
    cooldown = spec.interval
    const from = { x: player.x, z: player.z }
    const bounds = level.bounds
    const exitX = direction.x === 0 ? Infinity :
      ((direction.x > 0 ? bounds.maxX : bounds.minX) - from.x) / direction.x
    const exitZ = direction.z === 0 ? Infinity :
      ((direction.z > 0 ? bounds.maxZ : bounds.minZ) - from.z) / direction.z
    let distance = Math.min(spec.range, exitX, exitZ)
    let hit: 'wall' | 'miss' | 'zombie' = distance < spec.range ? 'wall' : 'miss'
    for (const wall of level.walls) {
      const intercept = rayBox(from, direction, wall)
      if (intercept <= distance) {
        distance = intercept
        hit = 'wall'
      }
    }
    let victim = -1
    for (let i = 0; i < enemies.length; i++) {
      const intercept = rayCircle(from, direction, enemies[i], ZOMBIE_RADIUS)
      if (intercept < distance) {
        distance = intercept
        victim = i
        hit = 'zombie'
      }
    }

    const to = { x: from.x + direction.x * distance, z: from.z + direction.z * distance }
    events.push({ kind: 'shot', weapon, from, to, hit })
    if (victim < 0) return
    const enemy = enemies[victim]
    enemy.health = Math.max(0, enemy.health - spec.damage / WAVES[wave].health)
    enemy.hitTime = 0.18
    enemy.hit = 1
    if (enemy.health > EPSILON) return
    enemies.splice(victim, 1)
    kills++
    events.push({ kind: 'kill', id: enemy.id, at: { x: enemy.x, z: enemy.z } })
  }

  function beginWave() {
    stage = 'wave'
    pending = WAVES[wave].count
    spawnTimer = 0
  }

  function endWave() {
    if (wave === WAVES.length - 1) stage = 'won'
    else {
      stage = 'break'
      seconds = 5
    }
  }

  return {
    step(dt, input) {
      if (stage === 'won' || stage === 'lost' || !(dt > 0) || !Number.isFinite(dt)) return
      movement.step(dt, input)
      const player = movement.sample(1)
      updateWeapon(dt, input)
      const canTrigger = input.fire && (weapon === 'rifle' || !fireHeld)
      fireHeld = input.fire

      invulnerability = countdown(invulnerability, dt)
      const recoverDt = Math.max(0, dt - recoveryDelay)
      recoveryDelay = countdown(recoveryDelay, dt)
      health = Math.min(100, health + 15 * recoverDt)

      if (stage === 'countdown' || stage === 'break') {
        seconds = countdown(seconds, dt)
        if (seconds > 0) return
        if (stage === 'break') wave++
        beginWave()
      }

      horde.updateRoute(player)
      spawnTimer = countdown(spawnTimer, dt)
      if (spawnTimer === 0 && pending > 0 && enemies.length < MAX_ZOMBIES) {
        if (horde.spawn(player, nextId)) {
          pending--
          nextId++
          spawnTimer = 0.62
        } else spawnTimer = 0.25
      }

      if (canTrigger && input.aim && ammo[weapon] > 0 && cooldown === 0 && reload === 0) {
        shoot(player, input.aim)
      }
      if (pending === 0 && enemies.length === 0) {
        endWave()
        return
      }

      horde.step(dt, player, WAVES[wave].speed, () => {
        if (invulnerability > 0 || health <= 0) return false
        health = Math.max(0, health - 22)
        invulnerability = 0.60
        recoveryDelay = 6
        events.push({ kind: 'hurt', at: { x: player.x, z: player.z } })
        return true
      })
      if (health === 0) stage = 'lost'
    },

    sample(alpha) {
      const t = stage === 'won' || stage === 'lost' ? 1 : Math.max(0, Math.min(1, alpha))
      return {
        player: movement.sample(t), stage, seconds, wave: wave + 1,
        remaining: enemies.length + pending, kills, health, weapon,
        ammo: ammo[weapon], capacity: WEAPONS[weapon].capacity, reload,
        zombies: enemies.map(enemy => ({
          ...(t === 1 ? { x: enemy.x, z: enemy.z, yaw: enemy.yaw, speed: enemy.speed } :
            interpolate(enemy.previous, enemy, t)),
          id: enemy.id, health: enemy.health, attack: enemy.attack, hit: enemy.hit,
        })),
      }
    },

    drain() {
      const drained = events
      events = []
      return drained
    },
  }
}
