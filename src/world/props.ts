import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Scene,
  Texture,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PROP_PLACEMENTS, type PropPlacement } from './layout'

export type PropAssetKey = PropPlacement['asset']

interface AssetEntry {
  file: string
  scale: number
  roughnessMin: number
  roughnessScale: number
  tint?: number
}

const ASSET_MANIFEST: Record<PropAssetKey, AssetEntry> = {
  forklift: {
    file: 'vehicle_forklift_orange_a01.glb',
    scale: 1.0,
    roughnessMin: 0.54,
    roughnessScale: 1.1,
    tint: 0xd4a66a,
  },
  ibcTank: {
    file: 'ibcTank_a02.glb',
    scale: 1.0,
    roughnessMin: 0.56,
    roughnessScale: 1.1,
    tint: 0x9aa4ae, // desatura el azul plastico hacia paleta industrial sobria
  },
  drum: {
    file: 'drum_steel_a01.glb',
    scale: 1.0,
    roughnessMin: 0.58,
    roughnessScale: 1.12,
    tint: 0xcbc2b6,
  },
  pallet: {
    file: 'pallet_wood_recycled_a05.glb',
    scale: 1.0,
    roughnessMin: 0.82,
    roughnessScale: 1.15,
    tint: 0xd0c2ae,
  },
  crate: {
    file: 'storage_crate_plasticBlack_a01.glb',
    scale: 1.0,
    roughnessMin: 0.68,
    roughnessScale: 1.12,
  },
  barrier: {
    file: 'barrier_wall_plastic_orange_a03.glb',
    scale: 1.0,
    roughnessMin: 0.72,
    roughnessScale: 1.15,
    tint: 0x9c9388,
  },
  palletJack: {
    file: 'palletJack_heavyDuty_a01.glb',
    scale: 1.0,
    roughnessMin: 0.56,
    roughnessScale: 1.1,
    tint: 0xd0b088,
  },
}

function tuneTexture(tex: Texture | null): void {
  if (!tex) return
  tex.anisotropy = Math.max(tex.anisotropy, 4)
}

function calibrateMaterial(mat: Material, entry: AssetEntry): void {
  if (!(mat instanceof MeshStandardMaterial)) return
  mat.roughness = Math.min(0.96, Math.max(entry.roughnessMin, mat.roughness * entry.roughnessScale))
  mat.metalness = Math.min(0.75, mat.metalness)
  mat.envMapIntensity = 0.65
  if (entry.tint !== undefined) {
    mat.color.multiply(new Color(entry.tint))
  }
  tuneTexture(mat.map)
  tuneTexture(mat.normalMap)
  tuneTexture(mat.roughnessMap)
  tuneTexture(mat.metalnessMap)
  tuneTexture(mat.aoMap)
  mat.needsUpdate = true
}

function normalizePrototype(root: Object3D, entry: AssetEntry): Group {
  const wrapper = new Group()
  root.scale.setScalar(entry.scale)
  root.updateMatrixWorld(true)

  const box = new Box3().setFromObject(root)
  const center = new Vector3()
  box.getCenter(center)

  // Centrar en XZ y apoyar exactamente la base en y = 0
  root.position.x -= center.x
  root.position.z -= center.z
  root.position.y -= box.min.y
  wrapper.add(root)
  wrapper.updateMatrixWorld(true)

  root.traverse(obj => {
    if (obj instanceof Mesh) {
      // Desactivar sombra en la malla compleja de alta densidad (se sustituye por proxy ligero unificado)
      obj.castShadow = false
      obj.receiveShadow = true
      if (Array.isArray(obj.material)) {
        obj.material.forEach(m => calibrateMaterial(m, entry))
      } else if (obj.material) {
        calibrateMaterial(obj.material, entry)
      }
    }
  })

  return wrapper
}

interface SubMeshPart {
  geometry: BufferGeometry
  material: Material | Material[]
  localMatrix: Matrix4
}

function extractSubMeshes(proto: Group): SubMeshPart[] {
  const parts: SubMeshPart[] = []
  proto.updateMatrixWorld(true)
  const invRoot = new Matrix4().copy(proto.matrixWorld).invert()
  proto.traverse(obj => {
    if (obj instanceof Mesh && obj.geometry) {
      const localMatrix = new Matrix4().multiplyMatrices(invRoot, obj.matrixWorld)
      parts.push({
        geometry: obj.geometry,
        material: obj.material,
        localMatrix,
      })
    }
  })
  return parts
}

function appendProxyBox(
  bucket: BufferGeometry[],
  w: number,
  h: number,
  d: number,
  localPos: [number, number, number],
  worldMat: Matrix4
): void {
  const raw = new BoxGeometry(w, h, d)
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  raw.dispose()
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') g.deleteAttribute(key)
  }
  const m = new Matrix4().makeTranslation(localPos[0], localPos[1], localPos[2])
  m.premultiply(worldMat)
  g.applyMatrix4(m)
  bucket.push(g)
}

function appendProxyCylinder(
  bucket: BufferGeometry[],
  r: number,
  h: number,
  localPos: [number, number, number],
  worldMat: Matrix4
): void {
  const raw = new CylinderGeometry(r, r, h, 8, 1, false)
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  raw.dispose()
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') g.deleteAttribute(key)
  }
  const m = new Matrix4().makeTranslation(localPos[0], localPos[1], localPos[2])
  m.premultiply(worldMat)
  g.applyMatrix4(m)
  bucket.push(g)
}

/**
 * Construye 1 unica malla ligera de siluetas de sombra para todos los props SimReady que proyectan sombra.
 * Reduce ~104.000 triangulos y ~45 llamadas de sombra a ~220 triangulos y 1 sola llamada,
 * manteniendo sombras suaves realistas y el shadow map dinamico del operador intacto.
 */
export function buildPropShadowProxyGeometry(placements: readonly PropPlacement[]): BufferGeometry | null {
  const bucket: BufferGeometry[] = []
  const q = new Quaternion()
  const up = new Vector3(0, 1, 0)
  const pos = new Vector3()
  const scale = new Vector3()
  const worldMat = new Matrix4()

  for (const spec of placements) {
    if (spec.castShadow === false) continue
    pos.set(spec.x, spec.y ?? 0, spec.z)
    q.setFromAxisAngle(up, spec.rotationY)
    scale.setScalar(spec.scale ?? 1)
    worldMat.compose(pos, q, scale)

    switch (spec.asset) {
      case 'drum':
        appendProxyCylinder(bucket, 0.31, 0.86, [0, 0.43, 0], worldMat)
        break
      case 'ibcTank':
        appendProxyBox(bucket, 1.02, 1.18, 1.22, [0, 0.59, 0], worldMat)
        break
      case 'barrier':
        appendProxyBox(bucket, 1.8, 1.98, 0.44, [0, 0.99, 0], worldMat)
        break
      case 'forklift':
        // Cuerpo base + mastil vertical (silueta fiel de la apiladora)
        appendProxyBox(bucket, 0.78, 0.72, 0.72, [0, 0.36, -0.52], worldMat)
        appendProxyBox(bucket, 0.76, 1.92, 0.24, [0, 0.96, -0.18], worldMat)
        appendProxyBox(bucket, 0.62, 0.14, 1.05, [0, 0.14, 0.38], worldMat)
        break
      case 'palletJack':
        appendProxyBox(bucket, 0.64, 0.22, 1.46, [0, 0.11, 0], worldMat)
        appendProxyBox(bucket, 0.44, 1.14, 0.18, [0, 0.57, -0.62], worldMat)
        break
      default:
        break
    }
  }

  if (bucket.length === 0) return null
  const merged = mergeGeometries(bucket, false)
  for (const g of bucket) g.dispose()
  return merged
}

/**
 * Agrupa colocaciones de un mismo asset por proximidad espacial (radio <= maxRadius m)
 * para combinar GPU instancing con frustum culling ajustado (evita renderizar props fuera de camara).
 */
export function clusterPlacements(
  placements: readonly PropPlacement[],
  maxRadius = 8.5
): PropPlacement[][] {
  const clusters: Array<{ cx: number; cz: number; items: PropPlacement[] }> = []
  const maxR2 = maxRadius * maxRadius
  for (const p of placements) {
    let best: (typeof clusters)[number] | null = null
    let bestD2 = maxR2
    for (const c of clusters) {
      const dx = p.x - c.cx
      const dz = p.z - c.cz
      const d2 = dx * dx + dz * dz
      if (d2 <= bestD2) {
        best = c
        bestD2 = d2
      }
    }
    if (best) {
      best.items.push(p)
      const n = best.items.length
      best.cx += (p.x - best.cx) / n
      best.cz += (p.z - best.cz) / n
    } else {
      clusters.push({ cx: p.x, cz: p.z, items: [p] })
    }
  }
  return clusters.map(c => c.items)
}

export async function loadSimReadyProps(scene: Scene): Promise<Group> {
  const group = new Group()
  group.name = 'simready-props'

  const loader = new GLTFLoader()
  const baseUrl = (import.meta.env.BASE_URL ?? '/').replace(/\/?$/, '/')

  // Agrupar colocaciones por asset para cargar cada GLB una sola vez
  const byAsset = new Map<PropAssetKey, PropPlacement[]>()
  for (const spec of PROP_PLACEMENTS) {
    const list = byAsset.get(spec.asset)
    if (list) list.push(spec)
    else byAsset.set(spec.asset, [spec])
  }

  const uniqueAssets = Array.from(byAsset.keys())
  const loadedEntries = await Promise.all(
    uniqueAssets.map(async key => {
      const entry = ASSET_MANIFEST[key]
      const url = `${baseUrl}world/props/${entry.file}`
      const gltf = await loader.loadAsync(url)
      const proto = normalizePrototype(gltf.scene, entry)
      proto.name = `proto-${key}`
      return [key, proto] as const
    })
  )

  const prototypes = new Map<PropAssetKey, Group>(loadedEntries)
  const up = new Vector3(0, 1, 0)
  const placementMat = new Matrix4()
  const finalMat = new Matrix4()
  const pos = new Vector3()
  const q = new Quaternion()
  const scl = new Vector3()

  for (const [assetKey, allPlacements] of byAsset.entries()) {
    const proto = prototypes.get(assetKey)
    if (!proto) continue

    const clusters = clusterPlacements(allPlacements, 8.5)
    const parts = extractSubMeshes(proto)

    clusters.forEach((placements, clusterIdx) => {
      if (placements.length >= 2) {
        // Instancing GPU por sector espacial: pocas llamadas + frustum culling eficaz
        parts.forEach((part, partIdx) => {
          const inst = new InstancedMesh(part.geometry, part.material, placements.length)
          inst.name = `inst-${assetKey}-c${clusterIdx}-${partIdx}`
          inst.castShadow = false
          inst.receiveShadow = true

          placements.forEach((spec, i) => {
            pos.set(spec.x, spec.y ?? 0, spec.z)
            q.setFromAxisAngle(up, spec.rotationY)
            scl.setScalar(spec.scale ?? 1)
            placementMat.compose(pos, q, scl)
            finalMat.multiplyMatrices(placementMat, part.localMatrix)
            inst.setMatrixAt(i, finalMat)
          })

          inst.instanceMatrix.needsUpdate = true
          inst.computeBoundingSphere()
          inst.updateMatrix()
          inst.matrixAutoUpdate = false
          group.add(inst)
        })
      } else {
        const spec = placements[0]
        const node = clusters.length === 1 ? proto : proto.clone(true)
        node.name = spec.id
        node.position.set(spec.x, spec.y ?? 0, spec.z)
        node.rotation.y = spec.rotationY
        if (spec.scale && spec.scale !== 1) {
          node.scale.setScalar(spec.scale)
        }
        node.updateMatrixWorld(true)
        node.traverse(obj => {
          obj.matrixAutoUpdate = false
        })
        group.add(node)
      }
    })
  }

  // Proxy unificado de sombra para todos los props SimReady (1 llamada de dibujo, ~220 triangulos)
  const proxyGeom = buildPropShadowProxyGeometry(PROP_PLACEMENTS)
  if (proxyGeom) {
    const proxyMat = new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
    })
    const proxyMesh = new Mesh(proxyGeom, proxyMat)
    proxyMesh.name = 'prop-shadow-proxies'
    proxyMesh.castShadow = true
    proxyMesh.receiveShadow = false
    proxyMesh.updateMatrix()
    proxyMesh.matrixAutoUpdate = false
    group.add(proxyMesh)
  }

  group.updateMatrixWorld(true)
  group.matrixAutoUpdate = false
  scene.add(group)
  return group
}
