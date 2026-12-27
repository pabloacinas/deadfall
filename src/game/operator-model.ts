import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SphereGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const palette = {
  shell: 0x455b53,
  raised: 0x6a7e6a,
  khaki: 0x80755e,
  fabric: 0x39464a,
  trim: 0x263336,
  rubber: 0x202728,
  steel: 0x9da8a0,
  visor: 0x233d47,
  amber: 0xe7a94c,
  cream: 0xe5d1a2,
}
type Tint = keyof typeof palette
// Height, half-width, depth, and forward offset of each horizontal cross section.
type Ring = [y: number, x: number, z: number, offsetZ?: number]

const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.87 })

class Segment {
  private readonly geometries: BufferGeometry[] = []

  private add(geometry: BufferGeometry, tint: Tint) {
    geometry.deleteAttribute('uv')
    const color = new Color(palette[tint])
    const colors = new Float32BufferAttribute(geometry.getAttribute('position').count * 3, 3)
    for (let vertex = 0; vertex < colors.count; vertex++) {
      colors.setXYZ(vertex, color.r, color.g, color.b)
    }
    geometry.setAttribute('color', colors)
    this.geometries.push(geometry)
  }

  box(tint: Tint, x: number, y: number, z: number, w: number, h: number, d: number,
    bevel: number, pitch = 0, roll = 0) {
    const geometry = new RoundedBoxGeometry(w, h, d, 1, bevel)
    geometry.rotateX(pitch).rotateZ(roll).translate(x, y, z)
    this.add(geometry, tint)
  }

  oval(tint: Tint, x: number, y: number, z: number, w: number, h: number, d: number) {
    const geometry = new SphereGeometry(1, 10, 6).toNonIndexed()
    geometry.scale(w, h, d).translate(x, y, z)
    this.add(geometry, tint)
  }

  loft(tint: Tint, x: number, rings: Ring[], sides = 10) {
    const positions: number[] = [], indices: number[] = []
    for (const [y, width, depth, center] of rings) {
      for (let side = 0; side < sides; side++) {
        const angle = 2 * Math.PI * (side + 0.5) / sides
        positions.push(x + width * Math.cos(angle), y, (center ?? 0) + depth * Math.sin(angle))
      }
    }
    for (let row = 0; row < rings.length - 1; row++) {
      for (let side = 0; side < sides; side++) {
        const a = row * sides + side
        const b = row * sides + (side + 1) % sides
        indices.push(a, a + sides, b, b, a + sides, b + sides)
      }
    }
    const lastRing = (rings.length - 1) * sides
    for (let side = 1; side < sides - 1; side++) {
      indices.push(0, side, side + 1, lastRing, lastRing + side + 1, lastRing + side)
    }
    const indexed = new BufferGeometry()
    indexed.setAttribute('position', new Float32BufferAttribute(positions, 3))
    indexed.setIndex(indices)
    indexed.computeVertexNormals()
    this.add(indexed.toNonIndexed(), tint)
    indexed.dispose()
  }

  build(name: string, parent: Group): Group {
    const geometry = mergeGeometries(this.geometries)
    for (const part of this.geometries) part.dispose()
    if (!geometry) throw new Error('Operator segment geometry could not be merged')
    const pivot = new Group()
    pivot.name = name
    const mesh = new Mesh(geometry, matte)
    mesh.castShadow = true
    pivot.add(mesh)
    parent.add(pivot)
    return pivot
  }
}

function buildJacket(parent: Group) {
  const part = new Segment()
  part.loft('fabric', 0, [
    [-0.08, 0.15, 0.10], [-0.04, 0.197, 0.133], [0.09, 0.19, 0.131],
    [0.23, 0.23, 0.147], [0.41, 0.245, 0.145], [0.48, 0.194, 0.116],
  ])
  part.loft('shell', 0, [
    [0.086, 0.168, 0.13], [0.13, 0.215, 0.157], [0.39, 0.237, 0.165],
    [0.47, 0.181, 0.135],
  ])
  part.loft('trim', 0, [[0.45, 0.112, 0.10], [0.53, 0.101, 0.089], [0.55, 0.083, 0.076]])
  part.loft('trim', 0, [[-0.007, 0.201, 0.139], [0.047, 0.199, 0.143]])
  part.box('steel', 0, 0.023, 0.14, 0.08, 0.05, 0.025, 0.009)

  // Utility vest, radio and asymmetric breathing kit.
  part.box('raised', 0, 0.327, 0.141, 0.329, 0.222, 0.10, 0.044, -0.07)
  part.box('trim', 0, 0.33, 0.196, 0.017, 0.17, 0.012, 0.004)
  part.box('cream', 0.076, 0.373, 0.194, 0.105, 0.025, 0.012, 0.004)
  part.box('khaki', -0.069, 0.19, 0.171, 0.105, 0.103, 0.074, 0.02)
  part.box('khaki', 0.066, 0.193, 0.169, 0.127, 0.098, 0.073, 0.018)
  part.box('trim', -0.159, 0.33, 0.128, 0.079, 0.14, 0.08, 0.016, 0, -0.13)
  part.box('steel', -0.167, 0.393, 0.16, 0.047, 0.024, 0.018, 0.004)

  part.box('trim', 0, 0.291, -0.155, 0.345, 0.347, 0.168, 0.071, 0.12)
  part.box('shell', 0, 0.31, -0.237, 0.31, 0.30, 0.128, 0.052, 0.12)
  part.box('khaki', 0, 0.46, -0.193, 0.281, 0.095, 0.151, 0.042, 0.13)
  part.box('steel', 0, 0.37, -0.306, 0.103, 0.062, 0.016, 0.008, 0.12)
  part.box('amber', 0, 0.467, -0.25, 0.204, 0.026, 0.027, 0.008)
  for (const side of [-1, 1]) {
    part.box('trim', side * 0.096, 0.451, -0.138, 0.037, 0.068, 0.238, 0.01, 0.31)
    part.box('raised', side * 0.203, 0.394, 0.002, 0.095, 0.149, 0.259, 0.039, 0, side * -0.27)
  }
  return part.build('Jacket and field pack', parent)
}

function buildHelmet(parent: Group) {
  const part = new Segment()
  part.loft('trim', 0, [
    [-0.055, 0.077, 0.087, 0.026], [-0.011, 0.107, 0.113, 0.015], [0.047, 0.116, 0.118],
  ])
  part.loft('shell', 0, [
    [0.016, 0.103, 0.11, -0.009], [0.047, 0.137, 0.138, -0.006],
    [0.109, 0.143, 0.142], [0.172, 0.123, 0.127], [0.215, 0.085, 0.092],
    [0.23, 0.038, 0.046],
  ], 12)
  part.box('raised', 0, 0.16, 0.079, 0.202, 0.067, 0.118, 0.032, 0.29)
  part.box('visor', 0, 0.077, 0.115, 0.214, 0.079, 0.074, 0.031, -0.13)
  part.box('steel', 0, 0.1, 0.151, 0.157, 0.012, 0.009, 0.004)
  part.box('trim', 0, 0.006, 0.116, 0.136, 0.051, 0.067, 0.025)
  for (const side of [-1, 1]) {
    part.box('trim', 0.127 * side, 0.065, -0.028, 0.045, 0.113, 0.084, 0.021)
    part.box('steel', 0.149 * side, 0.066, -0.036, 0.008, 0.047, 0.044, 0.004)
  }
  part.box('amber', 0.033, 0.214, -0.039, 0.096, 0.037, 0.158, 0.018, -0.29)
  part.box('cream', 0.035, 0.197, 0.06, 0.056, 0.022, 0.052, 0.009, 0.34)
  const head = part.build('Helmet and respirator', parent)
  head.position.set(0, 0.606, 0.004)
  return head
}

function buildArm(side: number, parent: Group) {
  const sleeve = new Segment()
  sleeve.loft('fabric', 0, [
    [-0.279, 0.056, 0.057], [-0.204, 0.079, 0.074],
    [-0.092, 0.084, 0.081], [-0.021, 0.078, 0.076], [0.033, 0.051, 0.059],
  ])
  sleeve.box('shell', 0.033 * side, -0.069, 0, 0.127, 0.156, 0.167, 0.044, 0, side * 0.19)
  sleeve.box(side < 0 ? 'cream' : 'amber', 0.066 * side, -0.051, 0.012, 0.061, 0.073, 0.126,
    0.022, 0, side * 0.29)
  const shoulder = sleeve.build(side < 0 ? 'Left upper arm' : 'Right upper arm', parent)
  shoulder.position.set(side * 0.225, 0.414, 0.006)

  const glove = new Segment()
  glove.loft('fabric', 0, [
    [-0.246, 0.048, 0.046], [-0.175, 0.056, 0.052], [-0.075, 0.065, 0.064],
    [-0.007, 0.057, 0.056], [0.041, 0.044, 0.049],
  ])
  glove.box('raised', side * 0.031, -0.122, -0.009, 0.072, 0.144, 0.108, 0.029)
  glove.box('trim', 0, -0.24, 0.004, 0.109, 0.049, 0.102, 0.013)
  glove.oval('rubber', 0, -0.29, 0.016, 0.052, 0.061, 0.052)
  glove.oval('rubber', -side * 0.035, -0.276, 0.049, 0.023, 0.039, 0.03)
  const elbow = glove.build(side < 0 ? 'Left forearm' : 'Right forearm', shoulder)
  elbow.position.y = -0.263
  return { side, shoulder, elbow }
}

function buildLeg(side: number, parent: Group) {
  const pants = new Segment()
  pants.loft('khaki', 0, [
    [-0.432, 0.064, 0.07], [-0.316, 0.085, 0.085],
    [-0.138, 0.1, 0.106], [-0.038, 0.102, 0.112], [0.027, 0.072, 0.083],
  ])
  pants.box('shell', 0.068 * side, -0.173, 0.001, 0.088, 0.171, 0.151, 0.032)
  pants.box('trim', 0.084 * side, -0.114, 0.006, 0.065, 0.035, 0.152, 0.011)
  const thigh = pants.build(side < 0 ? 'Left thigh' : 'Right thigh', parent)

  const leggings = new Segment()
  leggings.loft('fabric', 0, [
    [-0.446, 0.052, 0.056], [-0.287, 0.057, 0.064], [-0.139, 0.074, 0.077],
    [-0.051, 0.07, 0.074], [0.038, 0.059, 0.062],
  ])
  leggings.box('trim', 0, -0.035, 0.056, 0.151, 0.153, 0.096, 0.043, -0.18)
  leggings.box('shell', 0, -0.016, 0.099, 0.102, 0.086, 0.022, 0.011, -0.19)
  leggings.box('trim', 0, -0.341, 0, 0.122, 0.137, 0.125, 0.03)
  const shin = leggings.build(side < 0 ? 'Left shin' : 'Right shin', parent)

  const boot = new Segment()
  boot.box('rubber', 0, -0.088, 0.051, 0.154, 0.034, 0.309, 0.016)
  boot.box('trim', 0, -0.043, 0.05, 0.147, 0.096, 0.289, 0.036)
  boot.box('fabric', 0, 0.005, -0.023, 0.131, 0.123, 0.155, 0.035)
  boot.box('shell', 0, -0.023, 0.131, 0.122, 0.06, 0.128, 0.026)
  boot.box('steel', 0, 0.002, 0.077, 0.082, 0.015, 0.025, 0.006)
  const foot = boot.build(side < 0 ? 'Left boot' : 'Right boot', parent)
  return { side, thigh, shin, foot }
}

export function buildOperatorRig() {
  const root = new Group()
  root.name = 'Deadfall field operator'
  const jacket = buildJacket(root)
  const helmet = buildHelmet(jacket)
  const arms = [-1, 1].map(side => buildArm(side, jacket))
  const legs = [-1, 1].map(side => buildLeg(side, root))
  return { root, jacket, helmet, arms, legs }
}
