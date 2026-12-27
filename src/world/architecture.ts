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
import { CONTAINERS, LAMPS, type ContainerSpec } from './layout'
import {
  GROUND_DEPTH,
  GROUND_WIDTH,
  createConcreteTextures,
  createCorrugatedTextures,
  createGroundTextures,
} from './textures'

function normalizeForMerge(geom: BufferGeometry): BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom.clone()
  if (!g.attributes.normal) g.computeVertexNormals()
  if (!g.attributes.uv) {
    const count = g.attributes.position.count
    g.setAttribute('uv', new BufferGeometry().getAttribute('uv'))
    void count
  }
  // Keep only position, normal, uv so mergeGeometries always succeeds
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

  // Nucleo ligeramente rehundido para que las costillas corrugadas y el bastidor tengan relieve real 3D
  addPart(localBody, new BoxGeometry(L - 0.16, H - 0.16, W - 0.12), [0, H * 0.5, 0])

  // Costillas corrugadas 3D en ambos costados y techo (clave para lectura desde camara cenital 65/73)
  const sideRibCount = Math.max(8, Math.floor((L - 0.6) / 0.34))
  const span = L - 0.56
  for (let i = 0; i < sideRibCount; i++) {
    const rx = -span * 0.5 + (i + 0.5) * (span / sideRibCount)
    // Costillas laterales
    addPart(localBody, new BoxGeometry(0.14, H - 0.34, 0.06), [rx, H * 0.5, W * 0.5 - 0.03])
    addPart(localBody, new BoxGeometry(0.14, H - 0.34, 0.06), [rx, H * 0.5, -W * 0.5 + 0.03])
    // Costillas del techo (muy visibles desde arriba)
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

  // Postes esquineros reforzados
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPart(localBody, new BoxGeometry(0.16, H, 0.16), [
        sx * (L * 0.5 - 0.08),
        H * 0.5,
        sz * (W * 0.5 - 0.08),
      ])
      // Cantoneras de acero oscuro en las 8 esquinas ISO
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

  // Puertas traseras con barras verticales de cierre en el extremo +X
  for (const offsetZ of [-0.66, -0.26, 0.26, 0.66]) {
    addPart(localTrim, new CylinderGeometry(0.022, 0.022, H - 0.36, 6), [
      L * 0.5 + 0.01,
      H * 0.5,
      offsetZ,
    ])
  }
  // Junta central entre hojas de puerta y patines de apoyo
  addPart(localTrim, new BoxGeometry(0.06, H - 0.26, 0.05), [L * 0.5 - 0.02, H * 0.5, 0])
  addPart(localTrim, new BoxGeometry(L - 0.3, 0.08, 0.18), [0, 0.04, W * 0.34])
  addPart(localTrim, new BoxGeometry(L - 0.3, 0.08, 0.18), [0, 0.04, -W * 0.34])

  // Transformar a coordenadas del mundo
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

export function buildGroundAndArchitecture(scene: Scene): Group {
  const root = new Group()
  root.name = 'world-architecture'

  // 1. Suelo trabajado (tierra compactada + rodadas + losa de hormigon NW)
  const groundTex = createGroundTextures()
  const groundMat = new MeshStandardMaterial({
    map: groundTex.map,
    roughnessMap: groundTex.roughnessMap,
    bumpMap: groundTex.bumpMap,
    bumpScale: 0.05,
    roughness: 1.0,
    metalness: 0.02,
  })
  const ground = new Mesh(new PlaneGeometry(GROUND_WIDTH, GROUND_DEPTH), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  ground.name = 'ground-terrain'
  root.add(ground)

  // Bordillo/losa elevada sutil bajo la nave parcial para volumen arquitectonico real
  const concreteTex = createConcreteTextures()
  const concreteMat = new MeshStandardMaterial({
    map: concreteTex.map,
    roughnessMap: concreteTex.roughnessMap,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.92,
    metalness: 0.04,
  })

  const concreteBucket: BufferGeometry[] = []
  const steelDarkBucket: BufferGeometry[] = []
  const steelWallBucket: BufferGeometry[] = []
  const roofBucket: BufferGeometry[] = []
  const hazardBucket: BufferGeometry[] = []

  // Borde biselado perimetral del muelle de hormigon de la nave
  addPart(concreteBucket, new BoxGeometry(14.7, 0.07, 0.22), [-9.25, 0.035, -4.52])
  addPart(concreteBucket, new BoxGeometry(0.22, 0.07, 8.2), [-1.96, 0.035, -8.5])
  // Zocalo de hormigon armado en muros norte y oeste de la nave
  addPart(concreteBucket, new BoxGeometry(14.7, 0.95, 0.55), [-9.25, 0.475, -12.4])
  addPart(concreteBucket, new BoxGeometry(0.55, 0.95, 8.0), [-16.4, 0.475, -8.8])
  // Zocalos de los machones este (dejan paso abierto de 4.2 m)
  addPart(concreteBucket, new BoxGeometry(0.52, 0.95, 1.8), [-2.25, 0.475, -11.7])
  addPart(concreteBucket, new BoxGeometry(0.52, 0.95, 1.8), [-2.25, 0.475, -5.7])

  // Cerramiento superior de chapa industrial corrugada en la nave
  addPart(steelWallBucket, new BoxGeometry(14.4, 3.35, 0.24), [-9.25, 2.6, -12.42])
  addPart(steelWallBucket, new BoxGeometry(0.24, 3.35, 7.8), [-16.42, 2.6, -8.8])
  addPart(steelWallBucket, new BoxGeometry(0.24, 3.35, 1.75), [-2.25, 2.6, -11.7])
  addPart(steelWallBucket, new BoxGeometry(0.24, 3.35, 1.75), [-2.25, 2.6, -5.7])
  // Dintel superior sobre la puerta este de la nave
  addPart(steelWallBucket, new BoxGeometry(0.28, 0.9, 4.4), [-2.25, 3.85, -8.7])

  // Pilares de acero en H (fachada sur abierta + muros + esquinas)
  const hangarCols: Array<[number, number]> = [
    [-16.35, -12.35],
    [-11.05, -12.35],
    [-6.35, -12.35],
    [-2.25, -12.35],
    [-16.35, -8.7],
    [-16.35, -4.95],
    [-11.05, -4.95],
    [-6.35, -4.95],
    [-2.25, -4.95],
  ]
  for (const [cx, cz] of hangarCols) {
    // Alma y alas de perfil en H
    addPart(steelDarkBucket, new BoxGeometry(0.32, 4.35, 0.08), [cx, 2.175, cz - 0.12])
    addPart(steelDarkBucket, new BoxGeometry(0.32, 4.35, 0.08), [cx, 2.175, cz + 0.12])
    addPart(steelDarkBucket, new BoxGeometry(0.1, 4.35, 0.24), [cx, 2.175, cz])
    // Placa base anclada al hormigon
    addPart(steelDarkBucket, new BoxGeometry(0.5, 0.08, 0.5), [cx, 0.04, cz])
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

  // Vigas principales y cerchas metalicas abiertas (la mitad sur queda descubierta para camara cenital)
  for (const x of [-16.35, -11.05, -6.35, -2.25]) {
    // Cordon superior e inferior de cercha N-S
    addPart(steelDarkBucket, new BoxGeometry(0.18, 0.22, 7.6), [x, 4.3, -8.65])
    addPart(steelDarkBucket, new BoxGeometry(0.14, 0.14, 7.5), [x, 3.85, -8.65])
    // Diagonales de celosia
    for (let z = -11.8; z <= -5.6; z += 1.55) {
      addPart(steelDarkBucket, new BoxGeometry(0.1, 0.45, 0.1), [x, 4.08, z])
    }
  }
  // Correas longitudinales E-O (dejando el vano sur abierto para lectura limpia desde camara)
  for (const z of [-12.35, -10.45, -8.55, -4.95]) {
    addPart(steelDarkBucket, new BoxGeometry(14.5, 0.16, 0.14), [-9.25, 4.4, z])
  }

  // Cubierta parcial corrugada sobre la mitad trasera de la nave (deja ver el interior desde 65 y 73)
  addPart(roofBucket, new BoxGeometry(14.8, 0.12, 4.3), [-9.25, 4.52, -10.55], [0.04, 0, 0])
  // Canalon metalico frontal de la cubierta parcial
  addPart(steelDarkBucket, new BoxGeometry(14.85, 0.16, 0.2), [-9.25, 4.44, -8.4])

  // Rejillas de ventilacion industrial en el muro oeste
  for (const vz of [-10.6, -7.2]) {
    addPart(steelDarkBucket, new BoxGeometry(0.36, 1.1, 1.5), [-16.4, 2.75, vz])
  }

  // Generador diesel / grupo electrogeno industrial en la esquina NW de la nave (-13.6, -10.9)
  // Bancada de acero + carcasa acanalada ocre + rejillas + tubo de escape + piloto ambar
  addPart(steelDarkBucket, new BoxGeometry(1.95, 0.16, 1.12), [-13.65, 0.08, -10.9])
  addPart(hazardBucket, new BoxGeometry(1.75, 1.08, 0.96), [-13.65, 0.7, -10.9])
  addPart(steelDarkBucket, new BoxGeometry(1.82, 0.1, 1.02), [-13.65, 1.28, -10.9])
  // Rejillas de radiador y consola de control frontal
  addPart(steelDarkBucket, new BoxGeometry(0.45, 0.72, 0.08), [-14.2, 0.72, -10.4])
  addPart(steelDarkBucket, new BoxGeometry(0.55, 0.52, 0.12), [-13.2, 0.78, -10.38])
  // Tubo de escape vertical con silenciador
  addPart(steelDarkBucket, new CylinderGeometry(0.06, 0.06, 0.95, 8), [-14.25, 1.72, -11.15])
  addPart(steelDarkBucket, new CylinderGeometry(0.11, 0.11, 0.45, 8), [-14.25, 1.68, -11.15])
  // Cuadro electrico industrial en el muro norte junto al generador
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
  // Bordillo bajo de hormigon en el borde sur (+Z, altura baja para visibilidad perfecta)
  for (let x = -15.5; x <= 14.5; x += 4.2) {
    addPart(concreteBucket, new BoxGeometry(3.4, 0.28, 0.36), [x, 0.14, 13.7])
  }

  // 3. Luminarias fisicas (campanas industriales bajo nave y postes baliza en el patio)
  const lampGlowBucket: BufferGeometry[] = []
  for (const lamp of LAMPS) {
    if (lamp.mounted === 'hangar') {
      // Cable/soporte desde correa + campana industrial
      addPart(steelDarkBucket, new CylinderGeometry(0.03, 0.03, 0.72, 6), [
        lamp.x,
        lamp.y + 0.42,
        lamp.z,
      ])
      addPart(steelDarkBucket, new CylinderGeometry(0.14, 0.34, 0.22, 10), [
        lamp.x,
        lamp.y + 0.06,
        lamp.z,
      ])
      addPart(lampGlowBucket, new SphereGeometry(0.13, 10, 8), [lamp.x, lamp.y - 0.04, lamp.z])
    } else {
      // Poste de acero + brazo + farol ambar industrial
      addPart(concreteBucket, new CylinderGeometry(0.22, 0.28, 0.42, 8), [lamp.x, 0.21, lamp.z])
      addPart(steelDarkBucket, new CylinderGeometry(0.065, 0.085, lamp.y + 0.15, 8), [
        lamp.x,
        (lamp.y + 0.15) * 0.5,
        lamp.z,
      ])
      addPart(steelDarkBucket, new BoxGeometry(0.32, 0.14, 0.32), [lamp.x, lamp.y + 0.18, lamp.z])
      addPart(lampGlowBucket, new CylinderGeometry(0.11, 0.11, 0.24, 10), [
        lamp.x,
        lamp.y,
        lamp.z,
      ])
    }
  }

  // 4. Contenedores maritimos corrugados 3D agrupados por paleta para minimizar draw calls
  const ochreBody: BufferGeometry[] = []
  const slateBody: BufferGeometry[] = []
  const rustBody: BufferGeometry[] = []
  const containerTrim: BufferGeometry[] = []

  for (const spec of CONTAINERS) {
    const bucket =
      spec.color === 'ochre' ? ochreBody : spec.color === 'slate' ? slateBody : rustBody
    buildContainerParts(spec, bucket, containerTrim)
  }

  // Materiales PBR mates y desgastados (nunca plastico brillante)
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

  const addMerged = (
    name: string,
    geoms: BufferGeometry[],
    mat: MeshStandardMaterial,
    castShadow = true,
    receiveShadow = true
  ) => {
    if (geoms.length === 0) return
    const merged = mergeGeometries(geoms, false)
    for (const g of geoms) g.dispose()
    if (!merged) return
    const mesh = new Mesh(merged, mat)
    mesh.name = name
    mesh.castShadow = castShadow
    mesh.receiveShadow = receiveShadow
    root.add(mesh)
  }

  addMerged('hangar-concrete', concreteBucket, concreteMat, true, true)
  addMerged('hangar-walls', steelWallBucket, hangarWallMat, true, true)
  addMerged('hangar-roof', roofBucket, rustMat, true, true)
  addMerged('structural-steel', steelDarkBucket, steelDarkMat, true, true)
  addMerged('hazard-bumpers', hazardBucket, hazardMat, true, true)
  addMerged('lamp-bulbs', lampGlowBucket, lampGlowMat, false, false)

  addMerged('containers-ochre', ochreBody, ochreMat, true, true)
  addMerged('containers-slate', slateBody, slateMat, true, true)
  addMerged('containers-rust', rustBody, rustMat, true, true)
  addMerged('containers-trim', containerTrim, steelDarkMat, true, true)

  scene.add(root)
  return root
}
