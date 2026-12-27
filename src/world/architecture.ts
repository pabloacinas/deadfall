import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Point } from '../contracts'
import { CONTAINERS, LAMPS, type ContainerSpec } from './layout'
import {
  GROUND_DEPTH,
  GROUND_WIDTH,
  createConcreteTextures,
  createCorrugatedTextures,
  createGroundTextures,
} from './textures'
import { createCanopyController } from './visibility'

export interface ArchitectureRig {
  root: Group
  canopyGroup: Group
  update(dt: number, focus: Point): void
  getCanopyOpacity(): number
}

function normalizeForMerge(geom: BufferGeometry): BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom.clone()
  if (!g.attributes.normal) g.computeVertexNormals()
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key)
    }
  }
  return g
}

function addPart(
  bucket: BufferGeometry[],
  geom: BufferGeometry,
  pos: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
): void {
  const g = normalizeForMerge(geom)
  const m = new Matrix4()
  const q = new Quaternion()
  if (rot) {
    const [rx, ry, rz] = rot
    const qx = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), rx)
    const qy = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry)
    const qz = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rz)
    q.multiply(qy).multiply(qx).multiply(qz)
  }
  m.compose(
    new Vector3(pos[0], pos[1], pos[2]),
    q,
    new Vector3(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1)
  )
  g.applyMatrix4(m)
  bucket.push(g)
  geom.dispose()
}

function buildContainerParts(
  spec: ContainerSpec,
  bodyBucket: BufferGeometry[],
  trimBucket: BufferGeometry[]
): void {
  const L = spec.length
  const W = spec.width
  const H = spec.height
  const localBody: BufferGeometry[] = []
  const localTrim: BufferGeometry[] = []

  // Nucleo ligeramente rehundido para relieve real 3D
  addPart(localBody, new BoxGeometry(L - 0.16, H - 0.16, W - 0.12), [0, H * 0.5, 0])

  // Costillas corrugadas 3D en costados y techo (clave para lectura cenital 65/73)
  const sideRibCount = Math.max(8, Math.floor((L - 0.6) / 0.38))
  const span = L - 0.56
  for (let i = 0; i < sideRibCount; i++) {
    const rx = -span * 0.5 + (i + 0.5) * (span / sideRibCount)
    addPart(localBody, new BoxGeometry(0.14, H - 0.34, 0.06), [rx, H * 0.5, W * 0.5 - 0.03])
    addPart(localBody, new BoxGeometry(0.14, H - 0.34, 0.06), [rx, H * 0.5, -W * 0.5 + 0.03])
    addPart(localBody, new BoxGeometry(0.15, 0.055, W - 0.32), [rx, H - 0.025, 0])
  }

  // Bastidor perimetral superior e inferior
  const railT = 0.13
  addPart(localBody, new BoxGeometry(L, railT, railT), [0, H - railT * 0.5, W * 0.5 - railT * 0.5])
  addPart(localBody, new BoxGeometry(L, railT, railT), [0, H - railT * 0.5, -W * 0.5 + railT * 0.5])
  addPart(localBody, new BoxGeometry(L, railT, railT), [0, railT * 0.5, W * 0.5 - railT * 0.5])
  addPart(localBody, new BoxGeometry(L, railT, railT), [0, railT * 0.5, -W * 0.5 + railT * 0.5])

  addPart(localBody, new BoxGeometry(railT, railT, W), [L * 0.5 - railT * 0.5, H - railT * 0.5, 0])
  addPart(localBody, new BoxGeometry(railT, railT, W), [-L * 0.5 + railT * 0.5, H - railT * 0.5, 0])
  addPart(localBody, new BoxGeometry(railT, railT, W), [L * 0.5 - railT * 0.5, railT * 0.5, 0])
  addPart(localBody, new BoxGeometry(railT, railT, W), [-L * 0.5 + railT * 0.5, railT * 0.5, 0])

  // Postes esquineros reforzados y cantoneras ISO
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPart(localBody, new BoxGeometry(0.16, H, 0.16), [
        sx * (L * 0.5 - 0.08),
        H * 0.5,
        sz * (W * 0.5 - 0.08),
      ])
      addPart(localTrim, new BoxGeometry(0.21, 0.21, 0.21), [
        sx * (L * 0.5 - 0.09),
        H - 0.09,
        sz * (W * 0.5 - 0.09),
      ])
      addPart(localTrim, new BoxGeometry(0.21, 0.19, 0.21), [
        sx * (L * 0.5 - 0.09),
        0.095,
        sz * (W * 0.5 - 0.09),
      ])
    }
  }

  // Puertas traseras con barras verticales y patines
  for (const offsetZ of [-0.66, -0.26, 0.26, 0.66]) {
    addPart(localTrim, new CylinderGeometry(0.022, 0.022, H - 0.36, 6), [
      L * 0.5 + 0.01,
      H * 0.5,
      offsetZ,
    ])
  }
  addPart(localTrim, new BoxGeometry(0.06, H - 0.26, 0.05), [L * 0.5 - 0.02, H * 0.5, 0])
  addPart(localTrim, new BoxGeometry(L - 0.3, 0.08, 0.18), [0, 0.04, W * 0.34])
  addPart(localTrim, new BoxGeometry(L - 0.3, 0.08, 0.18), [0, 0.04, -W * 0.34])

  const worldMat = new Matrix4().compose(
    new Vector3(spec.x, 0, spec.z),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spec.rotationY),
    new Vector3(1, 1, 1)
  )
  for (const g of localBody) {
    g.applyMatrix4(worldMat)
    bodyBucket.push(g)
  }
  for (const g of localTrim) {
    g.applyMatrix4(worldMat)
    trimBucket.push(g)
  }
}

function freezeStaticMesh(mesh: Mesh): void {
  mesh.updateMatrix()
  mesh.matrixAutoUpdate = false
}

export function buildGroundAndArchitecture(scene: Scene): ArchitectureRig {
  const root = new Group()
  root.name = 'world-architecture'

  const canopyGroup = new Group()
  canopyGroup.name = 'hangar-s04-canopy'
  root.add(canopyGroup)

  // 1. Suelo trabajado (tierra compactada + rodadas curvas + losa de hormigon NW)
  const groundTex = createGroundTextures()
  const groundMat = new MeshStandardMaterial({
    map: groundTex.map,
    roughnessMap: groundTex.roughnessMap,
    bumpMap: groundTex.bumpMap,
    bumpScale: 0.045,
    roughness: 1.0,
    metalness: 0.02,
  })
  const ground = new Mesh(new PlaneGeometry(GROUND_WIDTH, GROUND_DEPTH), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  ground.name = 'ground-terrain'
  freezeStaticMesh(ground)
  root.add(ground)

  const concreteTex = createConcreteTextures()
  const concreteMat = new MeshStandardMaterial({
    map: concreteTex.map,
    roughnessMap: concreteTex.roughnessMap,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.028,
    roughness: 0.92,
    metalness: 0.04,
  })

  // Buckets permanentes (siempre visibles)
  const concreteBucket: BufferGeometry[] = []
  const steelDarkBucket: BufferGeometry[] = []
  const steelWallBucket: BufferGeometry[] = []
  const hazardBucket: BufferGeometry[] = []
  const poleLampGlowBucket: BufferGeometry[] = []

  // Buckets elevados de la nave S-04 (se retiran suavemente al acercarse, conservando sombra)
  const canopyRoofBucket: BufferGeometry[] = []
  const canopySteelBucket: BufferGeometry[] = []
  const canopyLintelBucket: BufferGeometry[] = []
  const canopyLampGlowBucket: BufferGeometry[] = []

  // Borde biselado perimetral del muelle de hormigon de la nave
  addPart(concreteBucket, new BoxGeometry(14.7, 0.07, 0.22), [-9.25, 0.035, -4.52])
  addPart(concreteBucket, new BoxGeometry(0.22, 0.07, 8.2), [-1.96, 0.035, -8.5])
  // Zocalo de hormigon armado en muros norte y oeste de la nave
  addPart(concreteBucket, new BoxGeometry(14.7, 0.95, 0.55), [-9.25, 0.475, -12.4])
  addPart(concreteBucket, new BoxGeometry(0.55, 0.95, 8.0), [-16.4, 0.475, -8.8])
  // Zocalos de los machones este (dejan paso abierto de 4.2 m)
  addPart(concreteBucket, new BoxGeometry(0.52, 0.95, 1.8), [-2.25, 0.475, -11.7])
  addPart(concreteBucket, new BoxGeometry(0.52, 0.95, 1.8), [-2.25, 0.475, -5.7])

  // Cerramiento de chapa industrial en muros traseros/laterales (no ocluyen desde +Z)
  addPart(steelWallBucket, new BoxGeometry(14.4, 3.35, 0.24), [-9.25, 2.6, -12.42])
  addPart(steelWallBucket, new BoxGeometry(0.24, 3.35, 7.8), [-16.42, 2.6, -8.8])
  addPart(steelWallBucket, new BoxGeometry(0.24, 3.35, 1.75), [-2.25, 2.6, -11.7])
  // Machon sur-este: base estructural permanente hasta y=2.65 y coronacion elevada en canopy
  addPart(steelWallBucket, new BoxGeometry(0.24, 1.7, 1.75), [-2.25, 1.8, -5.7])
  addPart(canopyLintelBucket, new BoxGeometry(0.24, 1.65, 1.75), [-2.25, 3.475, -5.7])
  // Dintel superior sobre la puerta este de la nave (elevado -> en canopy para visibilidad total)
  addPart(canopyLintelBucket, new BoxGeometry(0.28, 0.9, 4.4), [-2.25, 3.85, -8.7])

  // Pilares traseros/oeste permanentes (altura completa)
  const rearCols: Array<[number, number]> = [
    [-16.35, -12.35],
    [-11.05, -12.35],
    [-6.35, -12.35],
    [-2.25, -12.35],
    [-16.35, -8.7],
    [-16.35, -4.95],
  ]
  for (const [cx, cz] of rearCols) {
    addPart(steelDarkBucket, new BoxGeometry(0.32, 4.35, 0.08), [cx, 2.175, cz - 0.12])
    addPart(steelDarkBucket, new BoxGeometry(0.32, 4.35, 0.08), [cx, 2.175, cz + 0.12])
    addPart(steelDarkBucket, new BoxGeometry(0.1, 4.35, 0.24), [cx, 2.175, cz])
    addPart(steelDarkBucket, new BoxGeometry(0.5, 0.08, 0.5), [cx, 0.04, cz])
  }

  // Pilares frontales en fachada sur (z = -4.95): parte baja permanente hasta 2.55m, tramo superior en canopy
  const frontCols: Array<[number, number]> = [
    [-11.05, -4.95],
    [-6.35, -4.95],
    [-2.25, -4.95],
  ]
  for (const [cx, cz] of frontCols) {
    // Tramo inferior siempre visible (marca fisicamente el collider y la entrada)
    addPart(steelDarkBucket, new BoxGeometry(0.32, 2.55, 0.08), [cx, 1.275, cz - 0.12])
    addPart(steelDarkBucket, new BoxGeometry(0.32, 2.55, 0.08), [cx, 1.275, cz + 0.12])
    addPart(steelDarkBucket, new BoxGeometry(0.1, 2.55, 0.24), [cx, 1.275, cz])
    addPart(steelDarkBucket, new BoxGeometry(0.5, 0.08, 0.5), [cx, 0.04, cz])
    // Tramo superior (y = 2.55..4.35) se retira junto con cerchas para despejar lectura al cruzar detras
    addPart(canopySteelBucket, new BoxGeometry(0.32, 1.8, 0.08), [cx, 3.45, cz - 0.12])
    addPart(canopySteelBucket, new BoxGeometry(0.32, 1.8, 0.08), [cx, 3.45, cz + 0.12])
    addPart(canopySteelBucket, new BoxGeometry(0.1, 1.8, 0.24), [cx, 3.45, cz])
  }

  // Protecciones amarillas de seguridad en la base de los pilares frontales
  for (const [cx, cz] of [
    [-11.05, -4.95],
    [-6.35, -4.95],
    [-2.25, -5.05],
    [-2.25, -10.95],
  ]) {
    addPart(hazardBucket, new BoxGeometry(0.42, 0.85, 0.42), [cx, 0.48, cz])
  }

  // ESTRUCTURA ELEVADA DE S-04 (canopy): cerchas, correas, cubierta corrugada y canalon
  for (const x of [-16.35, -11.05, -6.35, -2.25]) {
    addPart(canopySteelBucket, new BoxGeometry(0.18, 0.22, 7.6), [x, 4.3, -8.65])
    addPart(canopySteelBucket, new BoxGeometry(0.14, 0.14, 7.5), [x, 3.85, -8.65])
    for (let z = -11.8; z <= -5.6; z += 1.55) {
      addPart(canopySteelBucket, new BoxGeometry(0.1, 0.45, 0.1), [x, 4.08, z])
    }
  }
  for (const z of [-12.35, -10.45, -8.55, -4.95]) {
    addPart(canopySteelBucket, new BoxGeometry(14.5, 0.16, 0.14), [-9.25, 4.4, z])
  }
  // Cubierta parcial corrugada sobre la mitad trasera de la nave
  addPart(canopyRoofBucket, new BoxGeometry(14.8, 0.12, 4.3), [-9.25, 4.52, -10.55], [0.04, 0, 0])
  // Canalon metalico frontal de la cubierta
  addPart(canopySteelBucket, new BoxGeometry(14.85, 0.16, 0.2), [-9.25, 4.44, -8.4])

  // Rejillas de ventilacion industrial en el muro oeste
  for (const vz of [-10.6, -7.2]) {
    addPart(steelDarkBucket, new BoxGeometry(0.36, 1.1, 1.5), [-16.4, 2.75, vz])
  }

  // Generador diesel / grupo electrogeno industrial en la esquina NW de la nave (-13.6, -10.9)
  addPart(steelDarkBucket, new BoxGeometry(1.95, 0.16, 1.12), [-13.65, 0.08, -10.9])
  addPart(hazardBucket, new BoxGeometry(1.75, 1.08, 0.96), [-13.65, 0.7, -10.9])
  addPart(steelDarkBucket, new BoxGeometry(1.82, 0.1, 1.02), [-13.65, 1.28, -10.9])
  addPart(steelDarkBucket, new BoxGeometry(0.45, 0.72, 0.08), [-14.2, 0.72, -10.4])
  addPart(steelDarkBucket, new BoxGeometry(0.55, 0.52, 0.12), [-13.2, 0.78, -10.38])
  addPart(steelDarkBucket, new CylinderGeometry(0.06, 0.06, 0.95, 8), [-14.25, 1.72, -11.15])
  addPart(steelDarkBucket, new CylinderGeometry(0.11, 0.11, 0.45, 8), [-14.25, 1.68, -11.15])
  addPart(steelDarkBucket, new BoxGeometry(0.9, 1.25, 0.3), [-11.6, 1.85, -12.15])
  addPart(hazardBucket, new BoxGeometry(0.18, 0.18, 0.34), [-11.6, 2.2, -12.15])

  // 2. Vallado perimetral exterior (norte y oeste detras del limite jugable, sin tapar +Z)
  for (let x = -1.0; x <= 16.5; x += 2.8) {
    addPart(concreteBucket, new BoxGeometry(2.6, 0.45, 0.34), [x, 0.225, -13.6])
    addPart(steelDarkBucket, new BoxGeometry(0.1, 2.35, 0.1), [x - 1.3, 1.2, -13.6])
    addPart(steelDarkBucket, new BoxGeometry(2.8, 0.08, 0.08), [x, 2.32, -13.6])
    addPart(steelDarkBucket, new BoxGeometry(2.8, 0.06, 0.06), [x, 1.38, -13.6])
  }
  for (let z = -3.6; z <= 12.2; z += 2.8) {
    addPart(concreteBucket, new BoxGeometry(0.34, 0.45, 2.6), [-17.6, 0.225, z])
    addPart(steelDarkBucket, new BoxGeometry(0.1, 2.25, 0.1), [-17.6, 1.15, z - 1.3])
    addPart(steelDarkBucket, new BoxGeometry(0.08, 0.08, 2.8), [-17.6, 2.22, z])
  }
  for (let x = -15.5; x <= 14.5; x += 4.2) {
    addPart(concreteBucket, new BoxGeometry(3.4, 0.28, 0.36), [x, 0.14, 13.7])
  }

  // 3. Luminarias fisicas (las colgantes de S-04 van en canopy para retirarse con el techo)
  for (const lamp of LAMPS) {
    if (lamp.mounted === 'hangar') {
      addPart(canopySteelBucket, new CylinderGeometry(0.03, 0.03, 0.72, 6), [
        lamp.x,
        lamp.y + 0.42,
        lamp.z,
      ])
      addPart(canopySteelBucket, new CylinderGeometry(0.14, 0.34, 0.22, 10), [
        lamp.x,
        lamp.y + 0.06,
        lamp.z,
      ])
      addPart(canopyLampGlowBucket, new SphereGeometry(0.13, 10, 8), [lamp.x, lamp.y - 0.04, lamp.z])
    } else {
      addPart(concreteBucket, new CylinderGeometry(0.22, 0.28, 0.42, 8), [lamp.x, 0.21, lamp.z])
      addPart(steelDarkBucket, new CylinderGeometry(0.065, 0.085, lamp.y + 0.15, 8), [
        lamp.x,
        (lamp.y + 0.15) * 0.5,
        lamp.z,
      ])
      addPart(steelDarkBucket, new BoxGeometry(0.32, 0.14, 0.32), [lamp.x, lamp.y + 0.18, lamp.z])
      addPart(poleLampGlowBucket, new CylinderGeometry(0.11, 0.11, 0.24, 10), [
        lamp.x,
        lamp.y,
        lamp.z,
      ])
    }
  }

  // 4. Contenedores maritimos corrugados 3D agrupados por paleta
  const ochreBody: BufferGeometry[] = []
  const slateBody: BufferGeometry[] = []
  const rustBody: BufferGeometry[] = []
  const containerTrim: BufferGeometry[] = []

  for (const spec of CONTAINERS) {
    const bucket =
      spec.color === 'ochre' ? ochreBody : spec.color === 'slate' ? slateBody : rustBody
    buildContainerParts(spec, bucket, containerTrim)
  }

  // Materiales PBR mates
  const ochreTex = createCorrugatedTextures('#c89643', '#755022', 3101, 0.26)
  const ochreMat = new MeshStandardMaterial({
    map: ochreTex.map,
    roughnessMap: ochreTex.roughnessMap,
    bumpMap: ochreTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.88,
    metalness: 0.16,
  })

  const slateTex = createCorrugatedTextures('#49616c', '#293940', 3107, 0.32)
  const slateMat = new MeshStandardMaterial({
    map: slateTex.map,
    roughnessMap: slateTex.roughnessMap,
    bumpMap: slateTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.9,
    metalness: 0.18,
  })

  const rustTex = createCorrugatedTextures('#6c4b3c', '#3d281f', 3119, 0.52)
  const rustMat = new MeshStandardMaterial({
    map: rustTex.map,
    roughnessMap: rustTex.roughnessMap,
    bumpMap: rustTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.94,
    metalness: 0.22,
  })

  const hangarWallTex = createCorrugatedTextures('#535c66', '#2e343c', 3137, 0.35)
  hangarWallTex.map.repeat.set(3, 1)
  hangarWallTex.roughnessMap.repeat.set(3, 1)
  hangarWallTex.bumpMap.repeat.set(3, 1)
  const hangarWallMat = new MeshStandardMaterial({
    map: hangarWallTex.map,
    roughnessMap: hangarWallTex.roughnessMap,
    bumpMap: hangarWallTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.28,
  })

  const steelDarkMat = new MeshStandardMaterial({
    color: 0x30363f,
    roughness: 0.72,
    metalness: 0.52,
  })

  const hazardMat = new MeshStandardMaterial({
    color: 0xc98c32,
    roughness: 0.76,
    metalness: 0.14,
  })

  const lampGlowMat = new MeshStandardMaterial({
    color: 0xffe2a8,
    emissive: 0xffa63d,
    emissiveIntensity: 3.4,
    roughness: 0.3,
    metalness: 0.0,
  })

  // Materiales independientes para la cubierta retirada (permiten fade + modo solo-sombra sin afectar muros/contenedores)
  const canopyRoofMat = rustMat.clone()
  const canopySteelMat = steelDarkMat.clone()
  const canopyLintelMat = hangarWallMat.clone()
  const canopyLampGlowMat = lampGlowMat.clone()
  const canopyShadowMaterials: MeshStandardMaterial[] = [
    canopyRoofMat,
    canopySteelMat,
    canopyLintelMat,
  ]

  const addMerged = (
    parent: Group,
    name: string,
    geoms: BufferGeometry[],
    mat: MeshStandardMaterial,
    castShadow = true,
    receiveShadow = true
  ): Mesh | null => {
    if (geoms.length === 0) return null
    const merged = mergeGeometries(geoms, false)
    for (const g of geoms) g.dispose()
    if (!merged) return null
    const mesh = new Mesh(merged, mat)
    mesh.name = name
    mesh.castShadow = castShadow
    mesh.receiveShadow = receiveShadow
    freezeStaticMesh(mesh)
    parent.add(mesh)
    return mesh
  }

  // Piezas permanentes
  addMerged(root, 'hangar-concrete', concreteBucket, concreteMat, true, true)
  addMerged(root, 'hangar-walls', steelWallBucket, hangarWallMat, true, true)
  addMerged(root, 'structural-steel', steelDarkBucket, steelDarkMat, true, true)
  addMerged(root, 'hazard-bumpers', hazardBucket, hazardMat, true, true)
  addMerged(root, 'pole-lamp-bulbs', poleLampGlowBucket, lampGlowMat, false, false)

  addMerged(root, 'containers-ochre', ochreBody, ochreMat, true, true)
  addMerged(root, 'containers-slate', slateBody, slateMat, true, true)
  addMerged(root, 'containers-rust', rustBody, rustMat, true, true)
  addMerged(root, 'containers-trim', containerTrim, steelDarkMat, true, true)

  // Piezas elevadas de la cubierta S-04 (retirables manteniendo su sombra en el suelo)
  const canopyMeshes: Mesh[] = []
  const mRoof = addMerged(canopyGroup, 'hangar-roof', canopyRoofBucket, canopyRoofMat, true, true)
  const mTruss = addMerged(
    canopyGroup,
    'hangar-trusses',
    canopySteelBucket,
    canopySteelMat,
    true,
    true
  )
  const mLintel = addMerged(
    canopyGroup,
    'hangar-lintel',
    canopyLintelBucket,
    canopyLintelMat,
    true,
    true
  )
  if (mRoof) canopyMeshes.push(mRoof)
  if (mTruss) canopyMeshes.push(mTruss)
  if (mLintel) canopyMeshes.push(mLintel)

  const canopyLampMesh = addMerged(
    canopyGroup,
    'hangar-lamp-bulbs',
    canopyLampGlowBucket,
    canopyLampGlowMat,
    false,
    false
  )

  scene.add(root)

  const canopyCtrl = createCanopyController()
  let lastAppliedMode: 'opaque' | 'fade' | 'shadow-only' = 'opaque'
  let lastOpacity = 1

  function applyCanopyState(alpha: number): void {
    const mode: 'opaque' | 'fade' | 'shadow-only' =
      alpha >= 0.992 ? 'opaque' : alpha <= 0.015 ? 'shadow-only' : 'fade'

    if (mode === lastAppliedMode && Math.abs(alpha - lastOpacity) < 0.004) {
      return
    }
    const modeChanged = mode !== lastAppliedMode
    lastAppliedMode = mode
    lastOpacity = alpha

    for (const mat of canopyShadowMaterials) {
      if (mode === 'opaque') {
        mat.transparent = false
        mat.opacity = 1
        mat.colorWrite = true
        mat.depthWrite = true
      } else if (mode === 'shadow-only') {
        // Retirada total a la camara principal conservando el caster de sombra en PCFSoft
        mat.transparent = false
        mat.opacity = 1
        mat.colorWrite = false
        mat.depthWrite = false
      } else {
        mat.transparent = true
        mat.opacity = alpha
        mat.colorWrite = true
        mat.depthWrite = false
      }
      if (modeChanged) mat.needsUpdate = true
    }

    // Asegurar que las mallas de sombra siguen activas para conservar sombra proyectada
    for (const mesh of canopyMeshes) {
      mesh.visible = true
      mesh.receiveShadow = mode === 'opaque'
    }

    if (canopyLampMesh) {
      canopyLampMesh.visible = mode !== 'shadow-only'
      canopyLampGlowMat.transparent = mode === 'fade'
      canopyLampGlowMat.opacity = mode === 'fade' ? alpha : 1
    }
  }

  return {
    root,
    canopyGroup,
    update(dt: number, focus: Point) {
      const st = canopyCtrl.update(dt, focus)
      applyCanopyState(st.opacity)
    },
    getCanopyOpacity() {
      return canopyCtrl.state.opacity
    },
  }
}
