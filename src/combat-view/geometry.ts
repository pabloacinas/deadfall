import {
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  SphereGeometry,
  Uint16BufferAttribute,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Ring = readonly [y: number, radiusX: number, radiusZ: number, offsetX?: number, offsetZ?: number]

export type SkinWeightFn = (
  x: number,
  y: number,
  z: number,
) => readonly [i0: number, i1: number, w0: number, w1: number]

export type ShadeFn = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

export function hashInt(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

export function createLoftGeometry(rings: readonly Ring[], sides = 10): BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []

  for (const [y, rx, rz, ox = 0, oz = 0] of rings) {
    for (let s = 0; s < sides; s++) {
      const angle = (Math.PI * 2 * (s + 0.5)) / sides
      positions.push(ox + rx * Math.cos(angle), y, oz + rz * Math.sin(angle))
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * sides + s
      const b = r * sides + ((s + 1) % sides)
      indices.push(a, a + sides, b, b, a + sides, b + sides)
    }
  }

  const topRing = (rings.length - 1) * sides
  for (let s = 1; s < sides - 1; s++) {
    indices.push(0, s, s + 1, topRing, topRing + s + 1, topRing + s)
  }

  const indexed = new BufferGeometry()
  indexed.setAttribute('position', new Float32BufferAttribute(positions, 3))
  indexed.setIndex(indices)
  indexed.computeVertexNormals()
  const nonIndexed = indexed.toNonIndexed()
  indexed.dispose()
  return nonIndexed
}

const tempColor = new Color()

export class SkinnedBuilder {
  private readonly parts: BufferGeometry[] = []
  private readonly shade: ShadeFn

  constructor(shade?: ShadeFn) {
    this.shade = shade ?? ((_x, y, _z, _nx, ny) => {
      const heightShade = 0.80 + 0.24 * smoothstep(0.0, 1.65, y)
      const topShade = 0.92 + 0.14 * Math.max(-0.5, Math.min(1, ny))
      return heightShade * topShade
    })
  }

  private push(geometry: BufferGeometry, hex: number, skinFn: SkinWeightFn, shadeScale = 1): void {
    const geom = geometry.index ? geometry.toNonIndexed() : geometry
    if (geom !== geometry) geometry.dispose()
    geom.deleteAttribute('uv')
    if (!geom.getAttribute('normal')) geom.computeVertexNormals()

    const pos = geom.getAttribute('position')
    const norm = geom.getAttribute('normal')
    const count = pos.count

    tempColor.setHex(hex)
    const colors = new Float32BufferAttribute(count * 3, 3)
    const skinIndices = new Uint16BufferAttribute(count * 4, 4)
    const skinWeights = new Float32BufferAttribute(count * 4, 4)

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const nx = norm.getX(i)
      const ny = norm.getY(i)
      const nz = norm.getZ(i)

      const s = Math.max(0.45, Math.min(1.25, this.shade(x, y, z, nx, ny, nz) * shadeScale))
      colors.setXYZ(
        i,
        Math.min(1, tempColor.r * s),
        Math.min(1, tempColor.g * s),
        Math.min(1, tempColor.b * s),
      )

      const [i0, i1, w0, w1] = skinFn(x, y, z)
      const sum = w0 + w1 || 1
      skinIndices.setXYZW(i, i0, i1, 0, 0)
      skinWeights.setXYZW(i, w0 / sum, w1 / sum, 0, 0)
    }

    geom.setAttribute('color', colors)
    geom.setAttribute('skinIndex', skinIndices)
    geom.setAttribute('skinWeight', skinWeights)
    this.parts.push(geom)
  }

  loft(
    hex: number,
    rings: readonly Ring[],
    skinFn: SkinWeightFn,
    sides = 10,
    shadeScale = 1,
  ): void {
    this.push(createLoftGeometry(rings, sides), hex, skinFn, shadeScale)
  }

  box(
    hex: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    bevel: number,
    skinFn: SkinWeightFn,
    rx = 0,
    ry = 0,
    rz = 0,
    shadeScale = 1,
  ): void {
    const geom = bevel > 0 ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new BoxGeometry(w, h, d)
    if (rx) geom.rotateX(rx)
    if (ry) geom.rotateY(ry)
    if (rz) geom.rotateZ(rz)
    geom.translate(x, y, z)
    this.push(geom, hex, skinFn, shadeScale)
  }

  oval(
    hex: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    skinFn: SkinWeightFn,
    rotX = 0,
    rotZ = 0,
    shadeScale = 1,
  ): void {
    const geom = new SphereGeometry(1, 7, 5).toNonIndexed()
    geom.scale(rx, ry, rz)
    if (rotX) geom.rotateX(rotX)
    if (rotZ) geom.rotateZ(rotZ)
    geom.translate(x, y, z)
    this.push(geom, hex, skinFn, shadeScale)
  }

  build(): BufferGeometry {
    const merged = mergeGeometries(this.parts, false)
    for (const part of this.parts) part.dispose()
    this.parts.length = 0
    if (!merged) throw new Error('CombatView: could not merge skinned geometry')
    return merged
  }
}

export class StaticMeshBuilder {
  private readonly parts: BufferGeometry[] = []

  private push(geometry: BufferGeometry, hex: number, shadeScale = 1): void {
    const geom = geometry.index ? geometry.toNonIndexed() : geometry
    if (geom !== geometry) geometry.dispose()
    geom.deleteAttribute('uv')
    if (!geom.getAttribute('normal')) geom.computeVertexNormals()

    const norm = geom.getAttribute('normal')
    const count = norm.count
    tempColor.setHex(hex)
    const colors = new Float32BufferAttribute(count * 3, 3)

    for (let i = 0; i < count; i++) {
      const ny = norm.getY(i)
      const s = Math.max(0.55, Math.min(1.2, (0.9 + 0.14 * ny) * shadeScale))
      colors.setXYZ(
        i,
        Math.min(1, tempColor.r * s),
        Math.min(1, tempColor.g * s),
        Math.min(1, tempColor.b * s),
      )
    }

    geom.setAttribute('color', colors)
    this.parts.push(geom)
  }

  box(
    hex: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    bevel: number,
    rx = 0,
    ry = 0,
    rz = 0,
    shadeScale = 1,
  ): void {
    const geom = new RoundedBoxGeometry(w, h, d, 1, bevel)
    if (rx) geom.rotateX(rx)
    if (ry) geom.rotateY(ry)
    if (rz) geom.rotateZ(rz)
    geom.translate(x, y, z)
    this.push(geom, hex, shadeScale)
  }

  loft(hex: number, rings: readonly Ring[], sides = 8, rotX = 0, pos?: readonly [number, number, number]): void {
    const geom = createLoftGeometry(rings, sides)
    if (rotX) geom.rotateX(rotX)
    if (pos) geom.translate(pos[0], pos[1], pos[2])
    this.push(geom, hex)
  }

  build(): BufferGeometry {
    const merged = mergeGeometries(this.parts, false)
    for (const part of this.parts) part.dispose()
    this.parts.length = 0
    if (!merged) throw new Error('CombatView: could not merge static geometry')
    return merged
  }
}
