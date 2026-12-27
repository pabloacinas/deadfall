import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Scene,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GRASS_PATCHES, LEVEL, ROCKS, type RockSpec } from './layout'
import { createRockTextures } from './textures'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface NatureRig {
  group: Group
  update(dt: number): void
}

function createSculptedRockGeometry(spec: RockSpec): BufferGeometry {
  const rand = mulberry32(spec.seed * 9973 + 17)
  const base = new IcosahedronGeometry(1, 2)
  const g = base.index ? base.toNonIndexed() : base.clone()
  base.dispose()

  // Generar 7 planos de tallado estilizado (silueta angular-suave como en la referencia)
  const planes: Array<{ normal: Vector3; dist: number }> = []
  for (let i = 0; i < 7; i++) {
    const theta = rand() * Math.PI * 2
    const phi = 0.25 + rand() * 1.1
    const n = new Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi) * 0.85,
      Math.sin(phi) * Math.sin(theta)
    ).normalize()
    planes.push({ normal: n, dist: 0.64 + rand() * 0.26 })
  }

  const pos = g.attributes.position as BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const v = new Vector3()
  const baseColor = new Color(0x525d6b)
  const topColor = new Color(0xd0dae6)
  const tmpColor = new Color()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)

    // Deformacion organica multi-frecuencia determinista
    const ridge =
      Math.sin(v.x * 3.1 + spec.seed) * 0.08 +
      Math.cos(v.z * 2.7 - spec.seed * 0.7) * 0.08 +
      Math.sin(v.y * 4.2 + v.x * 2.0) * 0.05
    v.multiplyScalar(1 + ridge)

    // Tallar facetas estilizadas suaves con planos direccionales
    for (const pl of planes) {
      const d = v.dot(pl.normal)
      if (d > pl.dist) {
        v.addScaledVector(pl.normal, -(d - pl.dist) * 0.72)
      }
    }

    // Aplanar base para anclar firmemente la roca al suelo
    if (v.y < -0.35) {
      v.y = -0.35 + (v.y + 0.35) * 0.25
    }

    // Escalar a dimensiones reales (base apoyada en y = -0.18 para evitar holguras)
    v.x *= spec.radiusX
    v.y = (v.y + 0.42) * (spec.radiusY * 0.76) - 0.14
    v.z *= spec.radiusZ
    pos.setXYZ(i, v.x, v.y, v.z)

    // Oclusion ambiental vertical en vertices (base mas oscura, aristas superiores limpias)
    const hNorm = Math.max(0, Math.min(1, (v.y + 0.15) / (spec.radiusY * 1.15)))
    tmpColor.copy(baseColor).lerp(topColor, Math.pow(hNorm, 0.75))
    colors[i * 3] = tmpColor.r
    colors[i * 3 + 1] = tmpColor.g
    colors[i * 3 + 2] = tmpColor.b
  }

  g.setAttribute('color', new BufferAttribute(colors, 3))
  g.computeVertexNormals()

  const mat = new Matrix4().compose(
    new Vector3(spec.x, 0, spec.z),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spec.rotationY),
    new Vector3(1, 1, 1)
  )
  g.applyMatrix4(mat)
  return g
}

function createGrassTuftGeometry(): BufferGeometry {
  // Mata de 6 briznas curvadas mas llenas (12 triangulos por mata: -55% geometria, lectura nitida)
  const rand = mulberry32(5521)
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []

  const rootCol = new Color(0x3a2e22)
  const midCol = new Color(0x917347)
  const tipCol = new Color(0xe0b66e)

  const bladeCount = 6
  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2 + (rand() - 0.5) * 0.5
    const dist = 0.03 + rand() * 0.16
    const bx = Math.cos(angle) * dist
    const bz = Math.sin(angle) * dist
    const h = 0.27 + rand() * 0.24
    const w = 0.044 + rand() * 0.02
    const lean = 0.08 + rand() * 0.14

    const dirX = Math.cos(angle)
    const dirZ = Math.sin(angle)
    const sideX = -dirZ
    const sideZ = dirX

    const p0L = [bx - sideX * w, 0, bz - sideZ * w]
    const p0R = [bx + sideX * w, 0, bz + sideZ * w]
    const p1L = [bx + dirX * lean * 0.45 - sideX * w * 0.52, h * 0.5, bz + dirZ * lean * 0.45 - sideZ * w * 0.52]
    const p1R = [bx + dirX * lean * 0.45 + sideX * w * 0.52, h * 0.5, bz + dirZ * lean * 0.45 + sideZ * w * 0.52]
    const pTip = [bx + dirX * lean, h, bz + dirZ * lean]

    const nx = dirX * 0.35
    const ny = 0.88
    const nz = dirZ * 0.35

    const pushTri = (
      a: number[],
      cA: Color,
      bPt: number[],
      cB: Color,
      cPt: number[],
      cC: Color
    ) => {
      positions.push(a[0], a[1], a[2], bPt[0], bPt[1], bPt[2], cPt[0], cPt[1], cPt[2])
      normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
      colors.push(cA.r, cA.g, cA.b, cB.r, cB.g, cB.b, cC.r, cC.g, cC.b)
    }

    // 2 triangulos por brizna (base ancha + punta afilada)
    pushTri(p0L, rootCol, p0R, rootCol, p1R, midCol)
    pushTri(p0L, rootCol, p1R, midCol, pTip, tipCol)
  }

  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  return g
}

function createDryScrubGeometry(): BufferGeometry {
  // Arbusto seco estilizado de 4 capas de follaje facetado para margenes rocosos
  const parts: BufferGeometry[] = []
  const lobes: Array<[number, number, number, number]> = [
    [0, 0.34, 0, 0.44],
    [0.26, 0.25, 0.16, 0.32],
    [-0.24, 0.26, 0.14, 0.31],
    [0.05, 0.24, -0.25, 0.33],
  ]
  for (const [x, y, z, r] of lobes) {
    const raw = new IcosahedronGeometry(r, 1)
    const s = raw.index ? raw.toNonIndexed() : raw.clone()
    raw.dispose()
    s.scale(1.15, 0.72, 1.1)
    s.translate(x, y, z)
    for (const key of Object.keys(s.attributes)) {
      if (key !== 'position' && key !== 'normal') s.deleteAttribute(key)
    }
    parts.push(s)
  }
  const merged = mergeGeometries(parts, false)!
  for (const p of parts) p.dispose()
  merged.computeVertexNormals()
  return merged
}

function isOnConcreteOrSolid(x: number, z: number): boolean {
  // Evitar hierba sobre la losa interior limpia de la nave parcial (permitir solo en bordes)
  if (x > -16.1 && x < -2.3 && z > -12.1 && z < -4.9) {
    return true
  }
  // Evitar que crezca justo dentro de contenedores y muros solidos
  for (const w of LEVEL.walls) {
    if (x > w.minX + 0.15 && x < w.maxX - 0.15 && z > w.minZ + 0.15 && z < w.maxZ - 0.15) {
      return true
    }
  }
  return false
}

export function buildNature(scene: Scene): NatureRig {
  const group = new Group()
  group.name = 'world-nature'

  // 1. Rocas estilizadas fusionadas en 1 sola llamada de dibujo
  const rockTex = createRockTextures()
  const rockMat = new MeshStandardMaterial({
    map: rockTex.map,
    roughnessMap: rockTex.roughnessMap,
    bumpMap: rockTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.94,
    metalness: 0.03,
    vertexColors: true,
    flatShading: true,
  })

  const rockGeoms = ROCKS.map(createSculptedRockGeometry)
  const mergedRocks = mergeGeometries(rockGeoms, false)
  for (const g of rockGeoms) g.dispose()
  if (mergedRocks) {
    const rockMesh = new Mesh(mergedRocks, rockMat)
    rockMesh.name = 'stylized-rocks'
    rockMesh.castShadow = true
    rockMesh.receiveShadow = true
    rockMesh.updateMatrix()
    rockMesh.matrixAutoUpdate = false
    group.add(rockMesh)
  }

  // 2. Hierba seca estilizada (1 solo InstancedMesh con brisa sutil en vertex shader)
  const rand = mulberry32(8191)
  const transforms: Array<{ x: number; z: number; rot: number; sx: number; sy: number; tint: Color }> = []
  const palette = [new Color(0xd8b882), new Color(0xc79e65), new Color(0xa98d59), new Color(0x988255)]

  for (const patch of GRASS_PATCHES) {
    for (let i = 0; i < patch.count; i++) {
      // Distribucion organica radial
      const angle = rand() * Math.PI * 2
      const r = Math.sqrt(rand())
      const x = patch.x + Math.cos(angle) * patch.radiusX * r
      const z = patch.z + Math.sin(angle) * patch.radiusZ * r
      if (isOnConcreteOrSolid(x, z)) continue
      const sc = patch.scaleMin + rand() * (patch.scaleMax - patch.scaleMin)
      transforms.push({
        x,
        z,
        rot: rand() * Math.PI * 2,
        sx: sc * (0.85 + rand() * 0.35),
        sy: sc * (0.8 + rand() * 0.45),
        tint: palette[Math.floor(rand() * palette.length)],
      })
    }
  }

  const windUniform = { value: 0 }
  const grassGeom = createGrassTuftGeometry()
  const grassMat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    side: DoubleSide,
  })
  grassMat.onBeforeCompile = shader => {
    shader.uniforms.uWindTime = windUniform
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nuniform float uWindTime;'
    )
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float swayPhase = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.35;
      #else
        float swayPhase = 0.0;
      #endif
      float sway = sin(uWindTime * 1.85 + swayPhase) * 0.055 * smoothstep(0.04, 0.42, position.y);
      transformed.x += sway;
      transformed.z += sway * 0.45;`
    )
  }

  const grassInst = new InstancedMesh(grassGeom, grassMat, transforms.length)
  grassInst.name = 'dry-grass-instanced'
  grassInst.castShadow = false
  grassInst.receiveShadow = true

  const m = new Matrix4()
  const q = new Quaternion()
  const p = new Vector3()
  const s = new Vector3()
  const up = new Vector3(0, 1, 0)

  transforms.forEach((t, i) => {
    p.set(t.x, 0, t.z)
    q.setFromAxisAngle(up, t.rot)
    s.set(t.sx, t.sy, t.sx)
    m.compose(p, q, s)
    grassInst.setMatrixAt(i, m)
    grassInst.setColorAt(i, t.tint)
  })
  grassInst.instanceMatrix.needsUpdate = true
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true
  grassInst.updateMatrix()
  grassInst.matrixAutoUpdate = false
  group.add(grassInst)

  // 3. Matorrales secos estilizados en bordes rocosos y esquinas (1 solo InstancedMesh)
  const scrubSpots: Array<[number, number, number]> = [
    [-16.9, -2.5, 1.05],
    [-17.2, 6.2, 1.2],
    [-15.2, 13.8, 1.15],
    [-8.8, 14.3, 0.95],
    [3.5, 14.5, 0.9],
    [13.0, 13.8, 1.25],
    [16.8, 8.2, 1.15],
    [17.4, 3.8, 1.3],
    [17.5, -2.4, 1.25],
    [16.8, -8.8, 1.1],
    [12.2, -13.5, 1.2],
    [4.4, -13.6, 1.15],
    [-1.0, -13.4, 1.0],
    [-3.1, -1.5, 0.68],
    [14.0, 11.4, 0.85],
    [-11.5, 4.1, 0.72],
    [10.2, -7.2, 0.75],
    [11.6, 5.4, 0.74],
  ]

  const scrubGeom = createDryScrubGeometry()
  const scrubMat = new MeshStandardMaterial({
    color: 0x625a3c,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
  })
  const scrubInst = new InstancedMesh(scrubGeom, scrubMat, scrubSpots.length)
  scrubInst.name = 'dry-scrub-instanced'
  scrubInst.castShadow = false
  scrubInst.receiveShadow = true
  const scrubTints = [new Color(0x6c613e), new Color(0x585338), new Color(0x786541)]

  scrubSpots.forEach(([sx, sz, sc], i) => {
    p.set(sx, 0, sz)
    q.setFromAxisAngle(up, rand() * Math.PI * 2)
    s.set(sc, sc * (0.85 + rand() * 0.3), sc)
    m.compose(p, q, s)
    scrubInst.setMatrixAt(i, m)
    scrubInst.setColorAt(i, scrubTints[i % scrubTints.length])
  })
  scrubInst.instanceMatrix.needsUpdate = true
  if (scrubInst.instanceColor) scrubInst.instanceColor.needsUpdate = true
  scrubInst.updateMatrix()
  scrubInst.matrixAutoUpdate = false
  group.add(scrubInst)

  group.updateMatrix()
  group.matrixAutoUpdate = false
  scene.add(group)

  return {
    group,
    update(dt: number) {
      windUniform.value += dt
    },
  }
}
