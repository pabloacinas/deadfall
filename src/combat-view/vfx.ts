import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from '../contracts'
import type { Weapon } from '../combat-contracts'

const MAX_TRACERS = 24
const MAX_SPARKS = 96
const MAX_DEBRIS = 128

interface TracerSlot {
  active: boolean
  age: number
  life: number
  start: Vector3
  end: Vector3
  width: number
  color: Color
}

interface ParticleSlot {
  active: boolean
  age: number
  life: number
  pos: Vector3
  vel: Vector3
  gravity: number
  drag: number
  sizeStart: number
  sizeEnd: number
  stretch: number
  color: Color
}

export interface CombatVfx {
  readonly root: Group
  spawnShot(weapon: Weapon, from: Vector3, to: Vector3, hit: 'wall' | 'zombie' | 'miss', ejectPos: Vector3): void
  spawnKillBurst(at: Point): void
  spawnBodyDust(at: Point): void
  spawnHurtFeedback(at: Point): void
  update(dt: number, muzzlePos: Vector3, muzzleDir: Vector3): void
  reset(): void
  getActiveEffectsCount(): { tracers: number; sparks: number; debris: number; flash: boolean }
}

function createRadialTexture(size = 64): DataTexture {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * 2 - 1
      const v = (y + 0.5) / size * 2 - 1
      const r = Math.sqrt(u * u + v * v)
      const a = Math.max(0, 1 - r)
      const smooth = a * a * (3 - 2 * a)
      const core = Math.pow(Math.max(0, 1 - r * 1.35), 2)
      const idx = (y * size + x) * 4
      data[idx] = Math.min(255, Math.round((0.85 + 0.15 * core) * 255))
      data[idx + 1] = Math.min(255, Math.round((0.82 + 0.18 * core) * 255))
      data[idx + 2] = Math.min(255, Math.round((0.76 + 0.24 * core) * 255))
      data[idx + 3] = Math.round(smooth * 255)
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function createTracerTexture(w = 64, h = 16): DataTexture {
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const vy = Math.abs((y + 0.5) / h * 2 - 1)
    const across = Math.pow(Math.max(0, 1 - vy), 1.65)
    for (let x = 0; x < w; x++) {
      // u = 0 cola, u = 1 cabeza brillante
      const u = (x + 0.5) / w
      const along = u < 0.85 ? Math.pow(u / 0.85, 1.35) : Math.max(0, 1 - (u - 0.85) / 0.15)
      const headHot = Math.pow(Math.max(0, (u - 0.55) / 0.45), 2)
      const alpha = across * along
      const idx = (y * w + x) * 4
      data[idx] = 255
      data[idx + 1] = Math.min(255, Math.round((0.74 + 0.26 * headHot) * 255))
      data[idx + 2] = Math.min(255, Math.round((0.35 + 0.65 * headHot) * 255))
      data[idx + 3] = Math.round(alpha * 255)
    }
  }
  const tex = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType)
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function createMuzzleTexture(w = 64, h = 64): DataTexture {
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h * 2 - 1
    for (let x = 0; x < w; x++) {
      // u = 0 boca del cañon, u = 1 punta de la llama
      const u = (x + 0.5) / w
      const taper = Math.max(0.06, 1 - u * 0.88)
      const widthDist = Math.abs(v) / taper
      const flame = Math.max(0, 1 - widthDist) * Math.pow(Math.max(0, 1 - u), 0.75)
      const core = Math.max(0, 1 - Math.hypot(u * 2.1, v * 2.4))
      const intensity = Math.min(1, flame * 0.92 + core * 0.95)
      const idx = (y * w + x) * 4
      data[idx] = 255
      data[idx + 1] = Math.min(255, Math.round((0.68 + 0.32 * core) * 255))
      data[idx + 2] = Math.min(255, Math.round((0.28 + 0.68 * core) * 255))
      data[idx + 3] = Math.round(intensity * intensity * 255)
    }
  }
  const tex = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType)
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function createCrossedQuadGeometry(): BufferGeometry {
  // Dos planos cruzados a lo largo de +X (u=0 en origen, u=1 en +1) para ser visibles desde 65 y 73 grados
  const p1 = new PlaneGeometry(1, 1)
  p1.translate(0.5, 0, 0)
  const p2 = new PlaneGeometry(1, 1)
  p2.rotateX(Math.PI / 2)
  p2.translate(0.5, 0, 0)
  const merged = mergeGeometries([p1, p2], false)
  p1.dispose()
  p2.dispose()
  if (!merged) throw new Error('CombatVfx: could not build crossed quad')
  return merged
}

function createCenteredCrossedQuad(): BufferGeometry {
  const p1 = new PlaneGeometry(1, 1)
  const p2 = new PlaneGeometry(1, 1)
  p2.rotateX(Math.PI / 2)
  const p3 = new PlaneGeometry(1, 1)
  p3.rotateY(Math.PI / 2)
  const merged = mergeGeometries([p1, p2, p3], false)
  p1.dispose()
  p2.dispose()
  p3.dispose()
  if (!merged) throw new Error('CombatVfx: could not build particle quad')
  return merged
}

export function createCombatVfx(scene: Scene): CombatVfx {
  const root = new Group()
  root.name = 'CombatView:VFX'
  scene.add(root)

  const radialTex = createRadialTexture(64)
  const tracerTex = createTracerTexture(64, 16)
  const muzzleTex = createMuzzleTexture(64, 64)

  // 1. Fogonazo reutilizable (cruz de 2 planos direccionales + nucleo brillante)
  const muzzleGroup = new Group()
  muzzleGroup.name = 'VFX:MuzzleFlash'
  const muzzleMat = new MeshBasicMaterial({
    map: muzzleTex,
    color: 0xffd584,
    transparent: true,
    opacity: 0.96,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const muzzleCrossGeom = createCrossedQuadGeometry()
  const muzzleFlame = new Mesh(muzzleCrossGeom, muzzleMat)
  muzzleGroup.add(muzzleFlame)

  const muzzleCoreMat = new MeshBasicMaterial({
    map: radialTex,
    color: 0xfff3cf,
    transparent: true,
    opacity: 0.9,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const muzzleCore = new Mesh(createCenteredCrossedQuad(), muzzleCoreMat)
  muzzleCore.scale.setScalar(0.32)
  muzzleGroup.add(muzzleCore)
  muzzleGroup.visible = false
  root.add(muzzleGroup)

  let flashTimer = 0
  let flashDuration = 0.05
  let flashScale = 1
  let flashRoll = 0

  // 2. Pool de trazadoras (1 solo InstancedMesh)
  const tracerGeom = createCrossedQuadGeometry()
  const tracerMat = new MeshBasicMaterial({
    map: tracerTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const tracerInst = new InstancedMesh(tracerGeom, tracerMat, MAX_TRACERS)
  tracerInst.name = 'VFX:Tracers'
  tracerInst.instanceMatrix.setUsage(DynamicDrawUsage)
  tracerInst.frustumCulled = false
  tracerInst.count = 0
  tracerInst.renderOrder = 5
  root.add(tracerInst)

  const tracers: TracerSlot[] = Array.from({ length: MAX_TRACERS }, () => ({
    active: false,
    age: 0,
    life: 0.08,
    start: new Vector3(),
    end: new Vector3(),
    width: 0.07,
    color: new Color(0xffb55a),
  }))

  // 3. Pool de chispas / destellos de impacto (1 solo InstancedMesh aditivo)
  const sparkGeom = createCenteredCrossedQuad()
  const sparkMat = new MeshBasicMaterial({
    map: radialTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const sparkInst = new InstancedMesh(sparkGeom, sparkMat, MAX_SPARKS)
  sparkInst.name = 'VFX:Sparks'
  sparkInst.instanceMatrix.setUsage(DynamicDrawUsage)
  sparkInst.frustumCulled = false
  sparkInst.count = 0
  sparkInst.renderOrder = 6
  root.add(sparkInst)

  const sparks: ParticleSlot[] = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    age: 0,
    life: 0.25,
    pos: new Vector3(),
    vel: new Vector3(),
    gravity: 9.8,
    drag: 3.5,
    sizeStart: 0.09,
    sizeEnd: 0.01,
    stretch: 1,
    color: new Color(0xffc970),
  }))

  // 4. Pool de polvo / humo / impacto organico oscuro (1 solo InstancedMesh alpha suave)
  const debrisGeom = createCenteredCrossedQuad()
  const debrisMat = new MeshBasicMaterial({
    map: radialTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: DoubleSide,
  })
  const debrisInst = new InstancedMesh(debrisGeom, debrisMat, MAX_DEBRIS)
  debrisInst.name = 'VFX:Debris'
  debrisInst.instanceMatrix.setUsage(DynamicDrawUsage)
  debrisInst.frustumCulled = false
  debrisInst.count = 0
  debrisInst.renderOrder = 4
  root.add(debrisInst)

  const debris: ParticleSlot[] = Array.from({ length: MAX_DEBRIS }, () => ({
    active: false,
    age: 0,
    life: 0.45,
    pos: new Vector3(),
    vel: new Vector3(),
    gravity: 2.5,
    drag: 4.0,
    sizeStart: 0.14,
    sizeEnd: 0.34,
    stretch: 1,
    color: new Color(0x887c6c),
  }))

  // PRNG determinista ligero para variedad visual sin ruido de Math.random
  let rngState = 0x51a7c3d9
  function rand(): number {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0
    return rngState / 4294967296
  }

  let tracerCursor = 0
  let sparkCursor = 0
  let debrisCursor = 0

  function allocSlot<T extends { active: boolean }>(pool: T[], cursorRef: 't' | 's' | 'd'): T {
    const len = pool.length
    let start = cursorRef === 't' ? tracerCursor : cursorRef === 's' ? sparkCursor : debrisCursor
    for (let i = 0; i < len; i++) {
      const idx = (start + i) % len
      if (!pool[idx].active) {
        start = (idx + 1) % len
        if (cursorRef === 't') tracerCursor = start
        else if (cursorRef === 's') sparkCursor = start
        else debrisCursor = start
        return pool[idx]
      }
    }
    const slot = pool[start]
    start = (start + 1) % len
    if (cursorRef === 't') tracerCursor = start
    else if (cursorRef === 's') sparkCursor = start
    else debrisCursor = start
    return slot
  }

  function emitParticle(
    pool: ParticleSlot[],
    cursorRef: 's' | 'd',
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    sizeStart: number,
    sizeEnd: number,
    gravity: number,
    drag: number,
    hex: number,
    stretch = 1,
  ): void {
    const p = allocSlot(pool, cursorRef)
    p.active = true
    p.age = 0
    p.life = life
    p.pos.set(px, py, pz)
    p.vel.set(vx, vy, vz)
    p.sizeStart = sizeStart
    p.sizeEnd = sizeEnd
    p.gravity = gravity
    p.drag = drag
    p.stretch = stretch
    p.color.setHex(hex)
  }

  const tempDir = new Vector3()
  const tempRight = new Vector3()
  const tempPos = new Vector3()
  const tempScale = new Vector3()
  const tempQuat = new Quaternion()
  const tempMat = new Matrix4()
  const tempColor = new Color()
  const xUnit = new Vector3(1, 0, 0)
  const zUnit = new Vector3(0, 0, 1)

  function spawnShot(
    weapon: Weapon,
    from: Vector3,
    to: Vector3,
    hit: 'wall' | 'zombie' | 'miss',
    ejectPos: Vector3,
  ): void {
    const isRifle = weapon === 'rifle'

    // 1. Fogonazo en boca del cañon (legible desde 65 y 73 grados)
    flashDuration = isRifle ? 0.072 : 0.060
    flashTimer = flashDuration
    flashScale = isRifle ? 1.38 : 0.96
    flashRoll = rand() * Math.PI * 2

    // 2. Trazadora legible (inspirada en nitidez balistica cenital)
    const tr = allocSlot(tracers, 't')
    tr.active = true
    tr.age = 0
    tr.life = isRifle ? 0.115 : 0.130
    tr.start.copy(from)
    tr.end.copy(to)
    tr.width = isRifle ? 0.125 : 0.095
    tr.color.setHex(isRifle ? 0xff9a3c : 0xffd98a)

    // Direccion de disparo en XZ para rebotes y casquillos
    tempDir.subVectors(to, from)
    const dist = tempDir.length()
    if (dist > 1e-4) tempDir.divideScalar(dist)
    else tempDir.set(0, 0, 1)
    tempRight.set(-tempDir.z, 0, tempDir.x).normalize()

    // 3. Casquillo metalico saltando lateralmente
    emitParticle(
      sparks,
      's',
      ejectPos.x,
      ejectPos.y,
      ejectPos.z,
      tempRight.x * (1.8 + rand() * 0.9) - tempDir.x * 0.5,
      1.6 + rand() * 0.8,
      tempRight.z * (1.8 + rand() * 0.9) - tempDir.z * 0.5,
      0.26,
      0.048,
      0.025,
      11.0,
      1.2,
      0xffcc68,
      1.6,
    )

    // 4. Impactos legibles segun superficie
    if (hit === 'wall') {
      // Destello brillante + 6 chispas de rebote + 4 motas de polvo de hormigon
      emitParticle(sparks, 's', to.x, to.y, to.z, 0, 0.2, 0, 0.08, 0.34, 0.04, 0, 1, 0xffe09c, 1)
      for (let i = 0; i < 6; i++) {
        const spread = (rand() - 0.5) * 3.4
        const back = 1.6 + rand() * 2.8
        emitParticle(
          sparks,
          's',
          to.x,
          to.y,
          to.z,
          -tempDir.x * back + tempRight.x * spread,
          1.2 + rand() * 2.4,
          -tempDir.z * back + tempRight.z * spread,
          0.16 + rand() * 0.14,
          0.095,
          0.015,
          12.5,
          2.2,
          i % 2 === 0 ? 0xffb347 : 0xffe49e,
          2.4,
        )
      }
      for (let i = 0; i < 4; i++) {
        const spread = (rand() - 0.5) * 1.4
        const back = 0.5 + rand() * 1.0
        emitParticle(
          debris,
          'd',
          to.x,
          to.y,
          to.z,
          -tempDir.x * back + tempRight.x * spread,
          0.6 + rand() * 0.9,
          -tempDir.z * back + tempRight.z * spread,
          0.32 + rand() * 0.18,
          0.16,
          0.42,
          1.4,
          3.6,
          0x9e927f,
          1,
        )
      }
    } else if (hit === 'zombie') {
      // Destello tactico breve + salpicadura estilizada oscura-carmesi (madura, no caricaturesca)
      emitParticle(sparks, 's', to.x, to.y, to.z, 0, 0.15, 0, 0.065, 0.26, 0.03, 0, 1, 0xffa66b, 1)
      for (let i = 0; i < 6; i++) {
        const forward = 0.8 + rand() * 2.0
        const spread = (rand() - 0.5) * 2.2
        emitParticle(
          debris,
          'd',
          to.x,
          to.y,
          to.z,
          tempDir.x * forward + tempRight.x * spread,
          0.9 + rand() * 1.6,
          tempDir.z * forward + tempRight.z * spread,
          0.26 + rand() * 0.16,
          0.14,
          0.30,
          5.8,
          3.2,
          i % 2 === 0 ? 0x6b2225 : 0x3f1b1d,
          1.2,
        )
      }
    }
  }

  function spawnKillBurst(at: Point): void {
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + rand() * 0.4
      const spd = 0.9 + rand() * 1.4
      emitParticle(
        debris,
        'd',
        at.x,
        0.95 + rand() * 0.35,
        at.z,
        Math.cos(ang) * spd,
        0.8 + rand() * 1.4,
        Math.sin(ang) * spd,
        0.38 + rand() * 0.22,
        0.18,
        0.44,
        4.2,
        3.2,
        i % 3 === 0 ? 0x4b4a42 : 0x592123,
        1,
      )
    }
  }

  function spawnBodyDust(at: Point): void {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + rand() * 0.5
      const spd = 0.7 + rand() * 0.9
      emitParticle(
        debris,
        'd',
        at.x + Math.cos(ang) * 0.18,
        0.14,
        at.z + Math.sin(ang) * 0.18,
        Math.cos(ang) * spd,
        0.35 + rand() * 0.45,
        Math.sin(ang) * spd,
        0.45 + rand() * 0.2,
        0.22,
        0.58,
        0.5,
        3.5,
        0x8a7d6c,
        1,
      )
    }
  }

  function spawnHurtFeedback(at: Point): void {
    // Sutil feedback diegetico en mundo (sin invadir HUD de Vanguard)
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + rand() * 0.5
      const spd = 1.1 + rand() * 1.1
      emitParticle(
        sparks,
        's',
        at.x,
        1.05,
        at.z,
        Math.cos(ang) * spd,
        0.7 + rand() * 0.8,
        Math.sin(ang) * spd,
        0.18,
        0.14,
        0.02,
        3.0,
        3.0,
        0xd94b3d,
        1.4,
      )
    }
  }

  function updateParticlePool(
    pool: ParticleSlot[],
    inst: InstancedMesh,
    dt: number,
  ): void {
    let visibleCount = 0
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i]
      if (!p.active) continue
      p.age += dt
      if (p.age >= p.life) {
        p.active = false
        continue
      }

      const t = p.age / p.life
      const damp = Math.exp(-p.drag * dt)
      p.vel.multiplyScalar(damp)
      p.vel.y -= p.gravity * dt
      p.pos.addScaledVector(p.vel, dt)
      if (p.pos.y < 0.04) {
        p.pos.y = 0.04
        p.vel.y *= -0.25
        p.vel.x *= 0.65
        p.vel.z *= 0.65
      }

      const size = p.sizeStart + (p.sizeEnd - p.sizeStart) * t
      if (p.stretch > 1.05 && p.vel.lengthSq() > 0.04) {
        tempDir.copy(p.vel).normalize()
        tempQuat.setFromUnitVectors(xUnit, tempDir)
        tempScale.set(size * p.stretch, size, size)
      } else {
        tempQuat.identity()
        tempScale.setScalar(size)
      }

      tempMat.compose(p.pos, tempQuat, tempScale)
      inst.setMatrixAt(visibleCount, tempMat)
      const fade = 1 - t * t
      tempColor.copy(p.color).multiplyScalar(fade)
      inst.setColorAt(visibleCount, tempColor)
      visibleCount++
    }

    inst.count = visibleCount
    inst.visible = visibleCount > 0
    if (visibleCount > 0) {
      inst.instanceMatrix.needsUpdate = true
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    }
  }

  function update(dt: number, muzzlePos: Vector3, muzzleDir: Vector3): void {
    // 1. Fogonazo
    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - dt)
      const t = flashTimer / flashDuration
      muzzleGroup.visible = t > 0
      if (t > 0) {
        muzzleGroup.position.copy(muzzlePos)
        tempDir.copy(muzzleDir).normalize()
        if (tempDir.lengthSq() < 1e-6) tempDir.copy(zUnit)
        tempQuat.setFromUnitVectors(xUnit, tempDir)
        muzzleGroup.quaternion.copy(tempQuat)
        const s = flashScale * (0.5 + 0.65 * t)
        muzzleFlame.scale.set(0.68 * s, 0.34 * s, 0.34 * s)
        muzzleFlame.rotation.x = flashRoll
        muzzleCore.scale.setScalar(0.38 * s)
        muzzleMat.opacity = t
        muzzleCoreMat.opacity = t
      }
    } else {
      muzzleGroup.visible = false
    }

    // 2. Trazadoras
    let visibleTracers = 0
    for (let i = 0; i < tracers.length; i++) {
      const tr = tracers[i]
      if (!tr.active) continue
      tr.age += dt
      if (tr.age >= tr.life) {
        tr.active = false
        continue
      }
      const t = tr.age / tr.life
      // La cola avanza rapidamente hacia el impacto para dar sensacion balistica viva
      const tailFrac = Math.min(0.88, t * 0.95)
      tempPos.lerpVectors(tr.start, tr.end, tailFrac)
      tempDir.subVectors(tr.end, tempPos)
      const len = tempDir.length()
      if (len < 0.05) {
        tr.active = false
        continue
      }
      tempDir.divideScalar(len)
      tempQuat.setFromUnitVectors(xUnit, tempDir)
      const w = tr.width * (1 - t * 0.45)
      tempScale.set(len, w, w)
      tempMat.compose(tempPos, tempQuat, tempScale)
      tracerInst.setMatrixAt(visibleTracers, tempMat)
      tempColor.copy(tr.color).multiplyScalar(1 - t * 0.55)
      tracerInst.setColorAt(visibleTracers, tempColor)
      visibleTracers++
    }
    tracerInst.count = visibleTracers
    tracerInst.visible = visibleTracers > 0
    if (visibleTracers > 0) {
      tracerInst.instanceMatrix.needsUpdate = true
      if (tracerInst.instanceColor) tracerInst.instanceColor.needsUpdate = true
    }

    // 3. Chispas y polvo/icor
    updateParticlePool(sparks, sparkInst, dt)
    updateParticlePool(debris, debrisInst, dt)
  }

  function reset(): void {
    flashTimer = 0
    muzzleGroup.visible = false
    for (const t of tracers) t.active = false
    for (const s of sparks) s.active = false
    for (const d of debris) d.active = false
    tracerInst.count = 0
    tracerInst.visible = false
    sparkInst.count = 0
    sparkInst.visible = false
    debrisInst.count = 0
    debrisInst.visible = false
  }

  function getActiveEffectsCount() {
    let t = 0
    let s = 0
    let d = 0
    for (const item of tracers) if (item.active) t++
    for (const item of sparks) if (item.active) s++
    for (const item of debris) if (item.active) d++
    return { tracers: t, sparks: s, debris: d, flash: flashTimer > 0 }
  }

  return {
    root,
    spawnShot,
    spawnKillBurst,
    spawnBodyDust,
    spawnHurtFeedback,
    update,
    reset,
    getActiveEffectsCount,
  }
}
