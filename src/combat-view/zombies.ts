import {
  BufferGeometry,
  Color,
  Group,
  MeshStandardMaterial,
  Scene,
  SkinnedMesh,
} from 'three'
import type { Point } from '../contracts'
import type { Zombie } from '../combat-contracts'
import { hashInt } from './geometry'
import {
  buildZombieGeometry,
  createZombieSkeleton,
  type ZombieRig,
  type ZombieVariant,
} from './zombie-model'

const VARIANTS: readonly ZombieVariant[] = ['worker', 'hazmat', 'guard']
const POOL_SIZE = 12 // hasta 8 vivos simultaneos + 4 en caida/desaparicion
const DEATH_FALL_DURATION = 0.56
const DEATH_LINGER_DURATION = 1.45
const DEATH_SINK_DURATION = 0.65
const DEATH_TOTAL_DURATION = DEATH_FALL_DURATION + DEATH_LINGER_DURATION + DEATH_SINK_DURATION
const TAU = Math.PI * 2
const HIT_FLASH_COLOR = new Color(0x9e3b2b)

interface ZombieSlot {
  id: number | null
  state: 'free' | 'alive' | 'dying'
  variantIndex: number
  mesh: SkinnedMesh
  material: MeshStandardMaterial
  rig: ZombieRig
  phase: number
  seed: number
  limpSide: -1 | 1
  x: number
  z: number
  yaw: number
  speed: number
  attack: number
  hit: number
  health: number
  deathTimer: number
  deathRollDir: -1 | 1
  deathFallBack: boolean
  deathImpactEmitted: boolean
  lastSeenStep: number
}

export interface ZombiePoolCallbacks {
  onBodyImpact?: (at: Point) => void
}

export interface ZombiePool {
  readonly root: Group
  readonly totalTriangles: number
  update(dt: number, zombies: readonly Zombie[], killedIds: ReadonlyMap<number, Point>): void
  reset(): void
  getActiveCount(): { alive: number; dying: number }
}

export function createZombiePool(scene: Scene, callbacks?: ZombiePoolCallbacks): ZombiePool {
  const root = new Group()
  root.name = 'CombatView:Zombies'
  scene.add(root)

  // Construir una sola vez las 3 geometrias compartidas
  const geometries: BufferGeometry[] = VARIANTS.map(v => buildZombieGeometry(v))
  const triCounts = geometries.map(g => Math.round(g.getAttribute('position').count / 3))
  const avgTris = Math.round(triCounts.reduce((a, b) => a + b, 0) / triCounts.length)

  const slots: ZombieSlot[] = []
  for (let i = 0; i < POOL_SIZE; i++) {
    const variantIndex = i % VARIANTS.length
    const rig = createZombieSkeleton()
    // Todos los materiales comparten exactamente las mismas flags WebGL -> 1 solo programa compilado
    const material = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.89,
      metalness: 0.04,
      emissive: new Color(0x000000),
      emissiveIntensity: 0,
    })
    const mesh = new SkinnedMesh(geometries[variantIndex], material)
    mesh.name = `Zombie:${VARIANTS[variantIndex]}:${i}`
    mesh.castShadow = true
    mesh.receiveShadow = false
    mesh.frustumCulled = false
    mesh.add(rig.pelvis)
    mesh.bind(rig.skeleton)
    mesh.visible = false
    root.add(mesh)

    slots.push({
      id: null,
      state: 'free',
      variantIndex,
      mesh,
      material,
      rig,
      phase: 0,
      seed: hashInt(i + 17),
      limpSide: i % 2 === 0 ? 1 : -1,
      x: 0,
      z: 0,
      yaw: 0,
      speed: 0,
      attack: 0,
      hit: 0,
      health: 1,
      deathTimer: 0,
      deathRollDir: i % 2 === 0 ? 1 : -1,
      deathFallBack: true,
      deathImpactEmitted: false,
      lastSeenStep: 0,
    })
  }

  const byId = new Map<number, ZombieSlot>()
  let stepCounter = 0

  function configureVariant(slot: ZombieSlot, id: number): void {
    const desired = Math.abs(Math.floor(id * 2654435761)) % VARIANTS.length
    if (slot.variantIndex !== desired) {
      slot.variantIndex = desired
      slot.mesh.geometry = geometries[desired]
    }
    slot.seed = hashInt(id + 101)
    slot.limpSide = slot.seed > 0.5 ? 1 : -1
    slot.deathRollDir = hashInt(id + 313) > 0.5 ? 1 : -1
    slot.deathFallBack = hashInt(id + 719) > 0.28
    const scale = desired === 1 ? 1.03 : desired === 2 ? 0.97 : 1.0
    slot.mesh.scale.setScalar(scale * (0.97 + slot.seed * 0.06))
  }

  function allocateSlot(id: number): ZombieSlot | null {
    const existing = byId.get(id)
    if (existing && existing.state === 'alive') return existing

    // 1. Preferir slot libre
    let chosen: ZombieSlot | null = null
    for (const s of slots) {
      if (s.state === 'free') {
        chosen = s
        break
      }
    }
    // 2. Si el pool esta lleno, reciclar el cadaver mas antiguo
    if (!chosen) {
      let oldest = -1
      for (const s of slots) {
        if (s.state === 'dying' && s.deathTimer > oldest) {
          oldest = s.deathTimer
          chosen = s
        }
      }
    }
    if (!chosen) return null

    if (chosen.id !== null) byId.delete(chosen.id)
    chosen.id = id
    chosen.state = 'alive'
    chosen.phase = hashInt(id + 47) * TAU
    chosen.deathTimer = 0
    chosen.deathImpactEmitted = false
    chosen.mesh.visible = true
    chosen.mesh.castShadow = true
    chosen.material.emissive.setHex(0x000000)
    chosen.material.emissiveIntensity = 0
    configureVariant(chosen, id)
    byId.set(id, chosen)
    return chosen
  }

  function beginDeath(slot: ZombieSlot, at?: Point): void {
    if (slot.state === 'dying') return
    if (slot.id !== null) byId.delete(slot.id)
    slot.id = null
    slot.state = 'dying'
    slot.deathTimer = 0
    slot.deathImpactEmitted = false
    if (at) {
      slot.x = at.x
      slot.z = at.z
    }
    slot.mesh.visible = true
  }

  function poseAlive(slot: ZombieSlot, dt: number): void {
    const { rig, seed, limpSide } = slot
    const speedNorm = Math.min(1, Math.max(0, slot.speed / 3.4))
    const cycleSpeed = 1.45 + speedNorm * 4.9
    slot.phase = (slot.phase + dt * cycleSpeed) % TAU

    const p = slot.phase
    const walkSin = Math.sin(p)
    const walkCos = Math.cos(p)
    const doubleStep = Math.cos(p * 2)
    const hurtBias = (1 - Math.max(0, Math.min(1, slot.health))) * 0.16

    const atk = Math.max(0, Math.min(1, slot.attack))
    const hit = Math.max(0, Math.min(1, slot.hit))

    // Curva de ataque: carga breve (0..0.32) + zarpazo agresivo hacia delante (0.32..1)
    const atkWindup = atk > 0 && atk < 0.35 ? Math.sin((atk / 0.35) * Math.PI) : 0
    const atkStrike = atk >= 0.25 ? Math.sin(((atk - 0.25) / 0.75) * Math.PI) : 0
    const flinch = hit * hit

    // Posicion y orientacion raiz
    const crouchDrop = 0.055 + speedNorm * 0.045 + Math.max(0, doubleStep) * 0.028 * speedNorm + hurtBias * 0.06
    const swayX = walkSin * (0.018 + 0.032 * speedNorm)
    slot.mesh.position.set(slot.x, 0, slot.z)
    slot.mesh.rotation.set(0, slot.yaw, 0)

    // Pelvis: cojera asimetrica y peso corporal
    rig.pelvis.position.set(swayX, 0.90 - crouchDrop, 0)
    rig.pelvis.rotation.set(
      0.08 + speedNorm * 0.06 - flinch * 0.14,
      walkSin * 0.13 * speedNorm,
      limpSide * (0.04 + 0.055 * speedNorm) + walkCos * 0.05 * speedNorm,
    )

    // Pecho: encorvamiento caracteristico de zombi + ataque + retroceso por impacto
    const hunch = 0.34 + speedNorm * 0.12 + hurtBias
    rig.chest.rotation.set(
      hunch - atkWindup * 0.24 + atkStrike * 0.36 - flinch * 0.34,
      -walkSin * 0.18 * speedNorm + limpSide * (0.07 + flinch * 0.24),
      limpSide * (0.07 + 0.06 * Math.sin(p + 0.6)),
    )

    // Cabeza: ladeada, proyectada hacia la presa, sacudida por impacto
    rig.head.rotation.set(
      -0.16 - speedNorm * 0.05 + Math.sin(p * 0.5 + seed * 6) * 0.08 + atkStrike * 0.18 - flinch * 0.38,
      Math.sin(p * 0.5 + seed * 4) * 0.14 - limpSide * 0.08,
      limpSide * (0.16 + 0.08 * Math.cos(p + seed * 3)),
    )

    // Brazos: extendidos hacia delante en postura de presa/agarre + zarpazo elevado y frontal
    const reachBase = -1.26 - speedNorm * 0.12
    const armSwing = walkSin * 0.18 * speedNorm

    // Brazo izquierdo: carga hacia arriba-afuera y zarpazo frontal agresivo hacia la presa
    const atkArmL = -atkWindup * 0.62 - atkStrike * 0.16
    rig.armL.rotation.set(
      reachBase + armSwing + atkArmL - flinch * 0.24 + (seed - 0.5) * 0.14,
      0.16 + atkStrike * 0.34,
      -0.16 - atkWindup * 0.42 + atkStrike * 0.22 - flinch * 0.14,
    )
    rig.forearmL.rotation.set(
      -0.46 - 0.14 * Math.cos(p) * speedNorm - atkWindup * 0.45 - atkStrike * 0.12,
      0,
      0.14,
    )

    // Brazo derecho: ligeramente desfasado en arco amplio de zarpazo
    const atkArmR = -atkWindup * 0.48 - atkStrike * 0.26
    rig.armR.rotation.set(
      reachBase - armSwing * 0.85 + atkArmR - flinch * 0.20 - (seed - 0.5) * 0.14,
      -0.16 - atkStrike * 0.38,
      0.16 + atkWindup * 0.36 - atkStrike * 0.24 + flinch * 0.14,
    )
    rig.forearmR.rotation.set(
      -0.52 + 0.14 * Math.cos(p + 0.5) * speedNorm - atkWindup * 0.35 - atkStrike * 0.18,
      0,
      -0.14,
    )

    // Piernas: zancada arrastrada y asimetrica
    const strideL = 0.54 * speedNorm * (limpSide < 0 ? 0.72 : 1.0)
    const strideR = 0.54 * speedNorm * (limpSide > 0 ? 0.72 : 1.0)
    const legL = walkSin * strideL
    const legR = -walkSin * strideR

    rig.thighL.rotation.set(legL - 0.14, 0, -0.05)
    rig.shinL.rotation.set(Math.max(0.12, 0.22 + Math.max(0, -walkCos) * 0.62 * speedNorm), 0, 0)

    rig.thighR.rotation.set(legR - 0.14, 0, 0.05)
    rig.shinR.rotation.set(Math.max(0.12, 0.22 + Math.max(0, walkCos) * 0.62 * speedNorm), 0, 0)

    // Flash de impacto sutil sin aplanar el volumen 3D ni recompilar shaders
    if (hit > 0.01) {
      slot.material.emissive.copy(HIT_FLASH_COLOR)
      slot.material.emissiveIntensity = hit * 0.38
    } else if (slot.material.emissiveIntensity !== 0) {
      slot.material.emissive.setHex(0x000000)
      slot.material.emissiveIntensity = 0
    }
  }

  function poseDying(slot: ZombieSlot, dt: number): void {
    slot.deathTimer += dt
    if (slot.deathTimer >= DEATH_TOTAL_DURATION) {
      slot.state = 'free'
      slot.mesh.visible = false
      slot.material.emissiveIntensity = 0
      return
    }

    const { rig, deathRollDir, deathFallBack } = slot
    const fallT = Math.min(1, slot.deathTimer / DEATH_FALL_DURATION)
    // Aceleracion gravitatoria suave con pequeño rebote al final
    const easeFall = fallT < 0.85
      ? (fallT / 0.85) * (fallT / 0.85)
      : 1 - Math.sin(((fallT - 0.85) / 0.15) * Math.PI) * 0.04

    if (!slot.deathImpactEmitted && fallT >= 0.82) {
      slot.deathImpactEmitted = true
      callbacks?.onBodyImpact?.({ x: slot.x, z: slot.z })
    }

    // Hundimiento suave al final para retirar el cadaver sin cambiar `transparent`
    const sinkStart = DEATH_FALL_DURATION + DEATH_LINGER_DURATION
    const sinkT = slot.deathTimer > sinkStart
      ? Math.min(1, (slot.deathTimer - sinkStart) / DEATH_SINK_DURATION)
      : 0
    const sinkY = -sinkT * sinkT * 0.42
    if (sinkT > 0.08 && slot.mesh.castShadow) slot.mesh.castShadow = false

    slot.mesh.position.set(slot.x, sinkY, slot.z)
    slot.mesh.rotation.set(0, slot.yaw, 0)

    const fallSign = deathFallBack ? -1 : 1
    const targetPitch = fallSign * (Math.PI * 0.47)
    const targetRoll = deathRollDir * 0.34

    // Pelvis desciende al suelo y gira para tender el cuerpo plano sobre y ≈ 0.12
    rig.pelvis.position.set(
      deathRollDir * 0.14 * easeFall,
      0.86 * (1 - easeFall) + 0.14 * easeFall,
      fallSign * 0.24 * easeFall,
    )
    rig.pelvis.rotation.set(
      targetPitch * easeFall,
      deathRollDir * 0.25 * easeFall,
      targetRoll * easeFall,
    )

    rig.chest.rotation.set(0.28 * (1 - easeFall) - fallSign * 0.08 * easeFall, deathRollDir * 0.12 * easeFall, 0)
    rig.head.rotation.set(-0.22 * easeFall, deathRollDir * 0.42 * easeFall, deathRollDir * 0.24 * easeFall)

    // Brazos se abren al caer
    rig.armL.rotation.set(-1.1 + 0.95 * easeFall, 0.25, -0.25 - 0.65 * easeFall)
    rig.forearmL.rotation.set(-0.45 + 0.25 * easeFall, 0, 0.18)
    rig.armR.rotation.set(-1.1 + 0.82 * easeFall, -0.22, 0.25 + 0.58 * easeFall)
    rig.forearmR.rotation.set(-0.5 + 0.30 * easeFall, 0, -0.18)

    // Piernas flexionadas ligeramente en el suelo
    rig.thighL.rotation.set(-0.18 * easeFall, 0, -0.18 * easeFall)
    rig.shinL.rotation.set(0.38 * easeFall, 0, 0)
    rig.thighR.rotation.set(0.12 * easeFall, 0, 0.14 * easeFall)
    rig.shinR.rotation.set(0.24 * easeFall, 0, 0)

    // Desvanecer flash de impacto rapidamente tras morir
    const flashFade = Math.max(0, 1 - slot.deathTimer * 5.5)
    if (flashFade > 0.01) {
      slot.material.emissive.copy(HIT_FLASH_COLOR)
      slot.material.emissiveIntensity = flashFade * 0.34
    } else if (slot.material.emissiveIntensity !== 0) {
      slot.material.emissive.setHex(0x000000)
      slot.material.emissiveIntensity = 0
    }
  }

  function update(dt: number, zombies: readonly Zombie[], killedIds: ReadonlyMap<number, Point>): void {
    stepCounter++

    // 1. Actualizar todos los zombis vivos presentes en el frame
    for (let i = 0; i < zombies.length; i++) {
      const z = zombies[i]
      const slot = allocateSlot(z.id)
      if (!slot) continue
      slot.x = z.x
      slot.z = z.z
      slot.yaw = z.yaw
      slot.speed = z.speed
      slot.attack = z.attack
      slot.hit = z.hit
      slot.health = z.health
      slot.lastSeenStep = stepCounter
      poseAlive(slot, dt)
    }

    // 2. Detectar zombis que dejaron de estar vivos en este frame
    for (const slot of slots) {
      if (slot.state === 'alive' && slot.lastSeenStep !== stepCounter) {
        const killPoint = slot.id !== null ? killedIds.get(slot.id) : undefined
        if (killPoint) {
          beginDeath(slot, killPoint)
        } else {
          // Retirado sin evento kill (por ejemplo cambio brusco de oleada o reinicio)
          if (slot.id !== null) byId.delete(slot.id)
          slot.id = null
          slot.state = 'free'
          slot.mesh.visible = false
          slot.material.emissiveIntensity = 0
        }
      }
    }

    // 3. Avanzar animacion de cadaveres
    for (const slot of slots) {
      if (slot.state === 'dying') {
        poseDying(slot, dt)
      }
    }
  }

  function reset(): void {
    byId.clear()
    for (const slot of slots) {
      slot.id = null
      slot.state = 'free'
      slot.deathTimer = 0
      slot.deathImpactEmitted = false
      slot.mesh.visible = false
      slot.material.emissive.setHex(0x000000)
      slot.material.emissiveIntensity = 0
    }
  }

  function getActiveCount(): { alive: number; dying: number } {
    let alive = 0
    let dying = 0
    for (const s of slots) {
      if (s.state === 'alive') alive++
      else if (s.state === 'dying') dying++
    }
    return { alive, dying }
  }

  return {
    root,
    totalTriangles: avgTris,
    update,
    reset,
    getActiveCount,
  }
}
