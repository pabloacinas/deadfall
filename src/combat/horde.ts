import type { Zombie } from '../combat-contracts'
import type { Level, Point, Pose } from '../contracts'
import { clearLine, distanceSquared, unit } from './geometry'
import { createNavigation, ZOMBIE_RADIUS } from './navigation'

const ATTACK_REACH = 0.79
const BODY_SPACE = ZOMBIE_RADIUS * 2

export interface Enemy extends Zombie {
  previous: Pose
  vx: number
  vz: number
  attackTime: number
  hitTime: number
}

export function createHorde(level: Level) {
  const navigation = createNavigation(level)
  const enemies: Enemy[] = []

  function spawn(player: Point, id: number): boolean {
    const point = navigation.spawn(player, enemies, id)
    if (!point) return false
    const yaw = Math.atan2(player.x - point.x, player.z - point.z)
    enemies.push({
      ...point, id, yaw, speed: 0, health: 1, attack: 0, hit: 0,
      previous: { ...point, yaw, speed: 0 }, vx: 0, vz: 0, attackTime: 0, hitTime: 0,
    })
    return true
  }

  function advance(enemy: Enemy, dt: number, player: Point, speed: number) {
    const waypoint = navigation.waypoint(enemy, player)
    const gap = Math.sqrt(distanceSquared(enemy, player))
    const chase = unit(waypoint.x - enemy.x, waypoint.z - enemy.z)
    const limit = Math.min(speed, Math.sqrt(distanceSquared(enemy, waypoint)) / dt)
    const pursuit = gap < 0.68 && waypoint === player ? 0 : limit
    let rx = 0, rz = 0
    for (const other of enemies) {
      if (other === enemy) continue
      const x = enemy.x - other.x, z = enemy.z - other.z
      const distance = Math.hypot(x, z)
      if (distance > 0 && distance < 1.02) {
        const strength = (1.02 - distance) * 2.9 / distance
        rx += x * strength
        rz += z * strength
      }
    }

    const blend = Math.min(1, dt * 13)
    enemy.vx += (chase.x * pursuit + rx - enemy.vx) * blend
    enemy.vz += (chase.z * pursuit + rz - enemy.vz) * blend
    const scale = Math.max(1, Math.hypot(enemy.vx, enemy.vz) / speed)
    const candidate = { x: enemy.x + enemy.vx * dt / scale, z: enemy.z + enemy.vz * dt / scale }
    if (navigation.clear(enemy, candidate)) {
      enemy.x = candidate.x
      enemy.z = candidate.z
      return
    }

    // At a tight turn, recover the clear route rather than pushing sideways into the obstacle.
    const forward = { x: enemy.x + chase.x * pursuit * dt, z: enemy.z + chase.z * pursuit * dt }
    if (navigation.clear(enemy, forward)) {
      enemy.x = forward.x
      enemy.z = forward.z
    }
    enemy.vx = chase.x * pursuit
    enemy.vz = chase.z * pursuit
  }

  function separate() {
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < enemies.length; i++) {
        const a = enemies[i]
        for (let j = i + 1; j < enemies.length; j++) {
          const b = enemies[j]
          const dx = a.x - b.x, dz = a.z - b.z
          const distance = Math.hypot(dx, dz)
          if (distance >= BODY_SPACE) continue
          const nx = distance > 0 ? dx / distance : 1
          const nz = distance > 0 ? dz / distance : 0
          const push = (BODY_SPACE - distance) / 2
          const pa = { x: a.x + nx * push, z: a.z + nz * push }
          const pb = { x: b.x - nx * push, z: b.z - nz * push }
          if (navigation.clear(a, pa)) {
            a.x = pa.x
            a.z = pa.z
          }
          if (navigation.clear(b, pb)) {
            b.x = pb.x
            b.z = pb.z
          }
        }
      }
    }
  }

  function step(dt: number, player: Point, speed: number, bite: (enemy: Enemy) => boolean) {
    for (const enemy of enemies) {
      enemy.previous = { x: enemy.x, z: enemy.z, yaw: enemy.yaw, speed: enemy.speed }
      enemy.attackTime = Math.max(0, enemy.attackTime - dt)
      enemy.hitTime = Math.max(0, enemy.hitTime - dt)
      advance(enemy, dt, player, speed)
    }
    if (enemies.length > 1) separate()

    for (const enemy of enemies) {
      const dx = enemy.x - enemy.previous.x, dz = enemy.z - enemy.previous.z
      enemy.speed = Math.min(speed, Math.hypot(dx, dz) / dt)
      if (enemy.speed > 0.12) enemy.yaw = Math.atan2(dx, dz)
      if (distanceSquared(enemy, player) <= ATTACK_REACH ** 2 && clearLine(level.walls, enemy, player)) {
        enemy.yaw = Math.atan2(player.x - enemy.x, player.z - enemy.z)
        if (enemy.attackTime === 0 && bite(enemy)) enemy.attackTime = 0.36
      }
      enemy.attack = enemy.attackTime / 0.36
      enemy.hit = enemy.hitTime / 0.18
    }
  }

  return { enemies, updateRoute: navigation.update, spawn, step }
}
