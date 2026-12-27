import type { Box, Level, Point } from '../contracts'

export interface ContainerSpec {
  id: string
  x: number
  z: number
  length: number
  width: number
  height: number
  rotationY: number
  color: 'ochre' | 'slate' | 'rust'
  decorative?: boolean
}

export interface RockSpec {
  x: number
  z: number
  radiusX: number
  radiusY: number
  radiusZ: number
  rotationY: number
  seed: number
  decorative?: boolean
}

export interface PropPlacement {
  id: string
  asset:
    | 'forklift'
    | 'ibcTank'
    | 'drum'
    | 'pallet'
    | 'crate'
    | 'barrier'
    | 'palletJack'
  x: number
  y?: number
  z: number
  rotationY: number
  scale?: number
  castShadow?: boolean
}

export interface DustZoneSpec {
  x: number
  y: number
  z: number
  scale: number
  opacity: number
  speed: number
  phase: number
}

export interface GrassPatchSpec {
  x: number
  z: number
  radiusX: number
  radiusZ: number
  count: number
  scaleMin: number
  scaleMax: number
}

export interface LampSpec {
  x: number
  y: number
  z: number
  color: number
  intensity: number
  distance: number
  mounted: 'hangar' | 'pole'
}

export const OPERATOR_RADIUS = 0.35

export const WORLD_BOUNDS: Box = {
  minX: -17,
  maxX: 17,
  minZ: -13,
  maxZ: 13,
}

export const WORLD_SPAWN: Point = { x: 0, z: 5.0 }

// Solid AABB colliders strictly aligned with visible structures and obstacle islands.
export const WORLD_WALLS: readonly Box[] = [
  // Nave parcial (NW): muro trasero (-Z) y muro oeste (-X)
  { minX: -16.6, maxX: -1.9, minZ: -12.8, maxZ: -12.0 },
  { minX: -16.8, maxX: -16.0, minZ: -12.8, maxZ: -4.8 },
  // Nave parcial: machones este (dejan paso libre de 4.2 m en z: -10.8..-6.6)
  { minX: -2.6, maxX: -1.9, minZ: -12.6, maxZ: -10.8 },
  { minX: -2.6, maxX: -1.9, minZ: -6.6, maxZ: -4.8 },
  // Nave parcial: pilares frontales de acero
  { minX: -11.4, maxX: -10.7, minZ: -5.3, maxZ: -4.6 },
  { minX: -6.7, maxX: -6.0, minZ: -5.3, maxZ: -4.6 },
  // Nave parcial: generador industrial y bidones junto al muro norte
  { minX: -15.3, maxX: -12.6, minZ: -11.8, maxZ: -9.9 },
  // Nave parcial: palets y cajas de taller junto al muro norte
  { minX: -10.1, maxX: -7.1, minZ: -11.7, maxZ: -10.1 },

  // Circuito Oeste: Contenedor ocre W1 (eje N-S)
  { minX: -11.4, maxX: -9.0, minZ: -1.6, maxZ: 4.0 },
  // Circuito Oeste: Carretilla elevadora naranja (SO, 1.89m x 0.82m)
  { minX: -13.1, maxX: -10.9, minZ: 7.55, maxZ: 8.85 },
  // Circuito Oeste: Deposito IBC + bidones (SO)
  { minX: -7.65, maxX: -5.55, minZ: 7.55, maxZ: 9.45 },

  // Espina Central: rocas estilizadas oeste
  { minX: -3.5, maxX: -1.3, minZ: -1.7, maxZ: 0.5 },
  // Espina Central: barrera de obra + bidones este (deja paso central de 2.4 m)
  { minX: 1.1, maxX: 3.3, minZ: -1.6, maxZ: -0.3 },
  // Plaza Norte: isla de palets + cajas entre nave y contenedor NE
  { minX: 0.45, maxX: 2.05, minZ: -9.35, maxZ: -7.85 },

  // Circuito Este: Contenedor pizarra NE (eje E-O)
  { minX: 4.4, maxX: 10.0, minZ: -9.8, maxZ: -7.4 },
  // Circuito Este: Contenedor ocre E2 (eje N-S)
  { minX: 10.4, maxX: 12.8, minZ: -4.2, maxZ: 1.2 },
  // Circuito Este: isla de carga media (palet + cajas + transpaleta)
  { minX: 5.95, maxX: 7.85, minZ: -3.15, maxZ: -1.25 },
  // Circuito Este: Contenedor ocre SE (eje E-O)
  { minX: 6.4, maxX: 11.6, minZ: 5.6, maxZ: 8.0 },
  // Esquina SE: bloque rocoso interior
  { minX: 14.0, maxX: 16.8, minZ: 9.2, maxZ: 12.6 },
]

export const LEVEL: Level = {
  spawn: WORLD_SPAWN,
  bounds: WORLD_BOUNDS,
  walls: WORLD_WALLS,
}

export const CONTAINERS: readonly ContainerSpec[] = [
  // Contenedores jugables con colision exacta
  { id: 'W1', x: -10.2, z: 1.2, length: 5.6, width: 2.4, height: 2.55, rotationY: Math.PI / 2, color: 'ochre' },
  { id: 'E1', x: 7.2, z: -8.6, length: 5.6, width: 2.4, height: 2.55, rotationY: 0, color: 'slate' },
  { id: 'E2', x: 11.6, z: -1.5, length: 5.4, width: 2.4, height: 2.55, rotationY: Math.PI / 2, color: 'ochre' },
  { id: 'E3', x: 9.0, z: 6.8, length: 5.2, width: 2.4, height: 2.55, rotationY: 0, color: 'ochre' },
  // Contenedores escenicos exteriores en angulo (fuera del perimetro jugable)
  { id: 'OUT_NE', x: 19.6, z: -14.8, length: 5.8, width: 2.4, height: 2.55, rotationY: -0.42, color: 'ochre', decorative: true },
  { id: 'OUT_SW', x: -20.2, z: 12.6, length: 5.8, width: 2.4, height: 2.55, rotationY: 0.36, color: 'ochre', decorative: true },
  { id: 'OUT_NW', x: -20.8, z: -8.5, length: 5.4, width: 2.4, height: 2.55, rotationY: 1.48, color: 'rust', decorative: true },
]

export const ROCKS: readonly RockSpec[] = [
  // Rocas jugables en espina central (cubren collider minX:-3.5..-1.3, minZ:-1.7..0.5)
  { x: -2.55, z: -0.65, radiusX: 0.92, radiusY: 1.35, radiusZ: 0.95, rotationY: 0.35, seed: 11 },
  { x: -1.72, z: -0.15, radiusX: 0.56, radiusY: 0.85, radiusZ: 0.58, rotationY: 1.4, seed: 23 },
  // Bloque rocoso esquina SE (cubre collider minX:14.0..16.8, minZ:9.2..12.6)
  { x: 15.5, z: 10.9, radiusX: 1.45, radiusY: 1.95, radiusZ: 1.65, rotationY: -0.3, seed: 31 },
  { x: 14.4, z: 11.8, radiusX: 0.78, radiusY: 1.05, radiusZ: 0.82, rotationY: 0.9, seed: 37 },

  // Margenes naturales exteriores (acantilados y bloques estilizados fuera de bounds)
  // Talud Este (+X)
  { x: 19.4, z: -5.5, radiusX: 2.6, radiusY: 3.1, radiusZ: 3.4, rotationY: 0.25, seed: 101, decorative: true },
  { x: 20.6, z: 1.2, radiusX: 3.2, radiusY: 3.6, radiusZ: 3.6, rotationY: -0.4, seed: 103, decorative: true },
  { x: 19.6, z: 7.4, radiusX: 2.8, radiusY: 2.9, radiusZ: 3.1, rotationY: 0.6, seed: 107, decorative: true },
  { x: 21.2, z: 13.8, radiusX: 3.6, radiusY: 3.4, radiusZ: 3.5, rotationY: -0.2, seed: 109, decorative: true },
  { x: 18.2, z: -10.4, radiusX: 2.2, radiusY: 2.4, radiusZ: 2.4, rotationY: 0.8, seed: 113, decorative: true },
  // Talud Norte (-Z, detras de la nave y patio NE)
  { x: 1.8, z: -15.6, radiusX: 3.2, radiusY: 2.7, radiusZ: 2.2, rotationY: 0.15, seed: 127, decorative: true },
  { x: 8.2, z: -15.8, radiusX: 3.6, radiusY: 3.0, radiusZ: 2.3, rotationY: -0.22, seed: 131, decorative: true },
  { x: 13.8, z: -15.4, radiusX: 2.8, radiusY: 2.6, radiusZ: 2.4, rotationY: 0.5, seed: 137, decorative: true },
  { x: -19.2, z: -14.8, radiusX: 3.1, radiusY: 2.9, radiusZ: 2.5, rotationY: -0.45, seed: 139, decorative: true },
  // Talud Oeste (-X, holgado respecto al vallado en x=-17.6 para evitar solapes)
  { x: -21.1, z: -2.0, radiusX: 2.3, radiusY: 2.5, radiusZ: 3.0, rotationY: 0.55, seed: 149, decorative: true },
  { x: -21.3, z: 5.2, radiusX: 2.3, radiusY: 2.3, radiusZ: 3.1, rotationY: -0.35, seed: 151, decorative: true },
  // Margen Sur (+Z): rocas bajas para no tapar la camara cenital desde +Z
  { x: -14.8, z: 15.6, radiusX: 2.2, radiusY: 1.15, radiusZ: 1.6, rotationY: 0.3, seed: 157, decorative: true },
  { x: -7.5, z: 15.8, radiusX: 1.9, radiusY: 0.95, radiusZ: 1.4, rotationY: -0.4, seed: 163, decorative: true },
  { x: 1.8, z: 16.0, radiusX: 2.1, radiusY: 0.85, radiusZ: 1.35, rotationY: 0.2, seed: 167, decorative: true },
  { x: 10.6, z: 15.6, radiusX: 2.4, radiusY: 1.05, radiusZ: 1.6, rotationY: -0.3, seed: 173, decorative: true },
]

// Props industriales SimReady (alturas y huellas calibradas con medidas reales en metros)
export const PROP_PLACEMENTS: readonly PropPlacement[] = [
  // Nave parcial: bidones junto al generador industrial (zona NW interior)
  { id: 'drum_hangar_1', asset: 'drum', x: -14.95, z: -10.35, rotationY: 0.4, castShadow: true },
  { id: 'drum_hangar_2', asset: 'drum', x: -14.85, z: -11.25, rotationY: 1.9, castShadow: true },

  // Nave parcial: palets (h=0.121m) y cajas plasticas negras (h=0.227m, sin shadow pass extra)
  { id: 'pallet_hangar_1', asset: 'pallet', x: -9.3, z: -10.9, rotationY: 0.04, castShadow: false },
  { id: 'pallet_hangar_2', asset: 'pallet', x: -7.9, z: -10.9, rotationY: -0.06, castShadow: false },
  { id: 'crate_hangar_1', asset: 'crate', x: -9.35, y: 0.121, z: -10.92, rotationY: 0.12, castShadow: false },
  { id: 'crate_hangar_3', asset: 'crate', x: -7.95, y: 0.121, z: -11.0, rotationY: 0.08, castShadow: false },
  { id: 'crate_hangar_4', asset: 'crate', x: -7.92, y: 0.348, z: -10.96, rotationY: 0.24, castShadow: false },

  // Circuito Oeste: Carretilla elevadora naranja (foco visual SO)
  { id: 'forklift_sw', asset: 'forklift', x: -12.0, z: 8.2, rotationY: 1.44, castShadow: true },

  // Circuito Oeste: Deposito IBC + bidones (SO)
  { id: 'ibc_sw', asset: 'ibcTank', x: -6.95, z: 8.5, rotationY: 0.14, castShadow: true },
  { id: 'drum_sw_1', asset: 'drum', x: -5.95, z: 8.1, rotationY: 0.7, castShadow: true },
  { id: 'drum_sw_2', asset: 'drum', x: -6.02, z: 8.92, rotationY: 2.2, castShadow: true },

  // Espina Central: Barrera industrial + bidones (flanco este central)
  { id: 'barrier_mid', asset: 'barrier', x: 2.15, z: -0.95, rotationY: 0.05, castShadow: true },
  { id: 'drum_mid_1', asset: 'drum', x: 1.42, z: -0.72, rotationY: 1.1, castShadow: true },
  { id: 'drum_mid_2', asset: 'drum', x: 2.95, z: -1.16, rotationY: 2.6, castShadow: true },

  // Plaza Norte: isla de palet + caja + bidon
  { id: 'pallet_north', asset: 'pallet', x: 1.25, z: -8.65, rotationY: 0.06, castShadow: false },
  { id: 'crate_north_1', asset: 'crate', x: 1.0, y: 0.121, z: -8.6, rotationY: 0.2, castShadow: false },
  { id: 'drum_north', asset: 'drum', x: 1.48, z: -8.18, rotationY: 0.5, castShadow: true },

  // Circuito Este: isla de carga media (palet + cajas + transpaleta ajustada dentro de collider)
  { id: 'pallet_east', asset: 'pallet', x: 6.55, z: -2.4, rotationY: -0.08, castShadow: false },
  { id: 'crate_east_1', asset: 'crate', x: 6.45, y: 0.121, z: -2.42, rotationY: 0.14, castShadow: false },
  { id: 'crate_east_2', asset: 'crate', x: 6.85, y: 0.121, z: -2.28, rotationY: -0.22, castShadow: false },
  { id: 'palletJack_east', asset: 'palletJack', x: 7.05, z: -1.95, rotationY: 2.35, castShadow: true },

  // Detalles en margenes exteriores
  { id: 'ibc_ne_outer', asset: 'ibcTank', x: 15.2, z: -11.4, rotationY: -0.35, castShadow: true },
  { id: 'drum_se_outer', asset: 'drum', x: 14.4, z: 9.6, rotationY: 0.9, castShadow: true },
]

export const LAMPS: readonly LampSpec[] = [
  // Focos ambar calidos bajo la nave parcial (iluminan suelo de hormigon en sombra fria)
  { x: -12.6, y: 3.7, z: -8.8, color: 0xffaa4c, intensity: 17, distance: 13.5, mounted: 'hangar' },
  { x: -5.4, y: 3.7, z: -8.8, color: 0xffaa4c, intensity: 17, distance: 13.5, mounted: 'hangar' },
  // Baliza industrial ambar en el patio este (cruce de contenedores)
  { x: 10.15, y: 3.3, z: -7.1, color: 0xff9b38, intensity: 9.5, distance: 11, mounted: 'pole' },
  // Baliza industrial junto al muelle SO (despegada 0,4 m de la esquina de W1)
  { x: -8.35, y: 3.2, z: 4.45, color: 0xffa642, intensity: 8.5, distance: 10.5, mounted: 'pole' },
]

export const DUST_ZONES: readonly DustZoneSpec[] = [
  // Polvo calido localizado en claros soleados y junto a contenedores/rocas (referencia visual)
  { x: -4.8, y: 0.48, z: 1.8, scale: 3.8, opacity: 0.24, speed: 0.35, phase: 0.1 },
  { x: -3.2, y: 0.52, z: 3.2, scale: 3.1, opacity: 0.20, speed: 0.28, phase: 1.4 },
  { x: 3.4, y: 0.50, z: 2.2, scale: 4.1, opacity: 0.25, speed: 0.32, phase: 2.2 },
  { x: 4.9, y: 0.45, z: 4.4, scale: 3.4, opacity: 0.22, speed: 0.26, phase: 3.1 },
  { x: 1.2, y: 0.55, z: 7.8, scale: 4.4, opacity: 0.23, speed: 0.30, phase: 0.8 },
  { x: -8.2, y: 0.46, z: 5.1, scale: 3.6, opacity: 0.22, speed: 0.34, phase: 4.0 },
  { x: -13.6, y: 0.50, z: 2.4, scale: 3.5, opacity: 0.20, speed: 0.25, phase: 5.1 },
  { x: 8.6, y: 0.48, z: -5.4, scale: 3.7, opacity: 0.21, speed: 0.29, phase: 1.9 },
  { x: 14.3, y: 0.52, z: 2.8, scale: 3.8, opacity: 0.23, speed: 0.31, phase: 2.8 },
  { x: -1.4, y: 0.45, z: -4.2, scale: 3.2, opacity: 0.18, speed: 0.27, phase: 3.7 },
  { x: 11.4, y: 0.50, z: 10.6, scale: 4.0, opacity: 0.22, speed: 0.24, phase: 4.6 },
  { x: -5.2, y: 0.46, z: 10.8, scale: 3.6, opacity: 0.20, speed: 0.33, phase: 0.4 },
]

export const GRASS_PATCHES: readonly GrassPatchSpec[] = [
  // Hierba seca estilizada bordeando rocas, contenedores y margenes de tierra (nunca sobre hormigon limpio)
  { x: -2.4, z: -0.4, radiusX: 2.6, radiusZ: 2.2, count: 68, scaleMin: 0.75, scaleMax: 1.25 },
  { x: 2.2, z: -0.9, radiusX: 2.2, radiusZ: 1.8, count: 48, scaleMin: 0.7, scaleMax: 1.15 },
  { x: -10.2, z: 1.2, radiusX: 2.9, radiusZ: 4.2, count: 74, scaleMin: 0.7, scaleMax: 1.2 },
  { x: -11.5, z: 8.5, radiusX: 4.0, radiusZ: 2.8, count: 65, scaleMin: 0.75, scaleMax: 1.25 },
  { x: -6.5, z: 9.2, radiusX: 3.0, radiusZ: 2.6, count: 55, scaleMin: 0.7, scaleMax: 1.15 },
  { x: 7.4, z: -8.6, radiusX: 4.5, radiusZ: 2.8, count: 64, scaleMin: 0.7, scaleMax: 1.2 },
  { x: 11.6, z: -1.5, radiusX: 3.2, radiusZ: 4.4, count: 72, scaleMin: 0.75, scaleMax: 1.25 },
  { x: 9.0, z: 6.8, radiusX: 4.4, radiusZ: 2.8, count: 70, scaleMin: 0.7, scaleMax: 1.2 },
  { x: 15.2, z: 10.2, radiusX: 3.2, radiusZ: 3.2, count: 68, scaleMin: 0.85, scaleMax: 1.35 },
  { x: 0.8, z: 3.2, radiusX: 4.6, radiusZ: 3.2, count: 62, scaleMin: 0.6, scaleMax: 1.0 },
  { x: 4.4, z: 2.4, radiusX: 3.4, radiusZ: 2.8, count: 56, scaleMin: 0.65, scaleMax: 1.1 },
  { x: -4.2, z: 4.4, radiusX: 3.2, radiusZ: 2.6, count: 52, scaleMin: 0.6, scaleMax: 1.05 },
  // Margenes naturales exteriores (densos junto a taludes rocosos)
  { x: 17.8, z: -3.0, radiusX: 2.6, radiusZ: 9.0, count: 110, scaleMin: 0.85, scaleMax: 1.45 },
  { x: 17.5, z: 7.0, radiusX: 2.6, radiusZ: 6.0, count: 80, scaleMin: 0.85, scaleMax: 1.45 },
  { x: -17.6, z: 2.5, radiusX: 2.5, radiusZ: 9.0, count: 95, scaleMin: 0.8, scaleMax: 1.4 },
  { x: 0.0, z: 14.2, radiusX: 16.0, radiusZ: 2.2, count: 120, scaleMin: 0.8, scaleMax: 1.35 },
  { x: 7.5, z: -13.6, radiusX: 10.0, radiusZ: 2.0, count: 85, scaleMin: 0.8, scaleMax: 1.35 },
]

export function isPointBlocked(x: number, z: number, radius: number, level: Level = LEVEL): boolean {
  if (
    x - radius < level.bounds.minX ||
    x + radius > level.bounds.maxX ||
    z - radius < level.bounds.minZ ||
    z + radius > level.bounds.maxZ
  ) {
    return true
  }
  for (const w of level.walls) {
    const cx = Math.max(w.minX, Math.min(x, w.maxX))
    const cz = Math.max(w.minZ, Math.min(z, w.maxZ))
    const dx = x - cx
    const dz = z - cz
    if (dx * dx + dz * dz < radius * radius) {
      return true
    }
  }
  return false
}
