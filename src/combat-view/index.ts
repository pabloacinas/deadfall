import { Scene, Vector3 } from 'three'
import type { Operator, Point } from '../contracts'
import type { CombatEvent, CombatFrame, CombatView } from '../combat-contracts'
import { createCombatVfx } from './vfx'
import { createWeaponRig } from './weapons'
import { createZombiePool } from './zombies'

export async function createCombatView(scene: Scene, operator: Operator): Promise<CombatView> {
  const vfx = createCombatVfx(scene)
  const zombies = createZombiePool(scene, {
    onBodyImpact: at => vfx.spawnBodyDust(at),
  })
  const weapons = createWeaponRig(operator)

  // Temporales pre-asignados para 0 allocaciones por frame
  const killedIds = new Map<number, Point>()
  const muzzlePos = new Vector3()
  const ejectPos = new Vector3()
  const muzzleDir = new Vector3()
  const shotFrom = new Vector3()
  const shotTo = new Vector3()

  function update(dt: number, frame: CombatFrame, events: readonly CombatEvent[]): void {
    const safeDt = Math.max(0, Math.min(dt, 0.1))
    killedIds.clear()

    // 1. Procesar triggers de arma y coleccionar bajas del frame
    for (let i = 0; i < events.length; i++) {
      const ev = events[i]
      if (ev.kind === 'shot') {
        weapons.triggerShot(ev.weapon)
      } else if (ev.kind === 'switch') {
        weapons.triggerSwitch()
      } else if (ev.kind === 'kill') {
        killedIds.set(ev.id, ev.at)
      }
    }

    // 2. Actualizar postura de brazos y arma sobre el rig del operador (tras operator.update)
    weapons.update(safeDt, frame.weapon, frame.reload, frame.stage)
    weapons.getMuzzleWorldPosition(muzzlePos)
    weapons.getEjectWorldPosition(ejectPos)
    weapons.getMuzzleWorldDirection(muzzleDir)

    // 3. Emitir efectos de disparos, bajas y daño recibido
    for (let i = 0; i < events.length; i++) {
      const ev = events[i]
      if (ev.kind === 'shot') {
        const dx = muzzlePos.x - ev.from.x
        const dz = muzzlePos.z - ev.from.z
        // Usar la boca real del cañon cuando es coherente con el origen de simulacion
        if (dx * dx + dz * dz < 4.0) {
          shotFrom.copy(muzzlePos)
        } else {
          shotFrom.set(ev.from.x, 1.24, ev.from.z)
        }
        const hitY = ev.hit === 'zombie' ? 1.15 : ev.hit === 'wall' ? 1.12 : muzzlePos.y
        shotTo.set(ev.to.x, hitY, ev.to.z)
        vfx.spawnShot(ev.weapon, shotFrom, shotTo, ev.hit, ejectPos)
      } else if (ev.kind === 'kill') {
        vfx.spawnKillBurst(ev.at)
      } else if (ev.kind === 'hurt') {
        vfx.spawnHurtFeedback(ev.at)
      }
    }

    // 4. Actualizar zombis (marcha, ataque, impacto y muerte) y efectos
    zombies.update(safeDt, frame.zombies, killedIds)
    vfx.update(safeDt, muzzlePos, muzzleDir)
  }

  function reset(): void {
    zombies.reset()
    weapons.reset()
    vfx.reset()
  }

  return { update, reset }
}
