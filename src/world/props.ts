import {
  Box3,
  Color,
  Group,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Scene,
  Texture,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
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
    tint: 0xd4a66a, // integra carroceria clara a paleta ambar/ocre industrial desgastada
  },
  ibcTank: {
    file: 'ibcTank_a02.glb',
    scale: 1.0,
    roughnessMin: 0.52,
    roughnessScale: 1.08,
    tint: 0xbac2c8, // apaga saturacion excesiva del azul plastico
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
    tint: 0x9c9388, // atenua blanco brillante a acabado de obra envejecido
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
  // Evitar aspecto plastico/brillante de simulacion: paleta mate y desgaste coherente
  mat.roughness = Math.min(0.96, Math.max(entry.roughnessMin, mat.roughness * entry.roughnessScale))
  mat.metalness = Math.min(0.75, mat.metalness)
  mat.envMapIntensity = 0.68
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
  root.updateMatrixWorld(true)

  root.traverse(obj => {
    if (obj instanceof Mesh) {
      obj.receiveShadow = true
      if (Array.isArray(obj.material)) {
        obj.material.forEach(m => calibrateMaterial(m, entry))
      } else if (obj.material) {
        calibrateMaterial(obj.material, entry)
      }
    }
  })

  wrapper.add(root)
  return wrapper
}

export async function loadSimReadyProps(scene: Scene): Promise<Group> {
  const group = new Group()
  group.name = 'simready-props'

  const loader = new GLTFLoader()
  const baseUrl = (import.meta.env.BASE_URL ?? '/').replace(/\/?$/, '/')
  const uniqueAssets = Array.from(new Set(PROP_PLACEMENTS.map(p => p.asset)))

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

  for (const spec of PROP_PLACEMENTS) {
    const proto = prototypes.get(spec.asset)
    if (!proto) continue
    const instance = proto.clone(true)
    instance.name = spec.id
    instance.position.set(spec.x, spec.y ?? 0, spec.z)
    instance.rotation.y = spec.rotationY
    if (spec.scale && spec.scale !== 1) {
      instance.scale.setScalar(spec.scale)
    }
    const cast = spec.castShadow ?? true
    instance.traverse(obj => {
      if (obj instanceof Mesh) {
        obj.castShadow = cast
        obj.receiveShadow = true
      }
    })
    group.add(instance)
  }

  scene.add(group)
  return group
}
