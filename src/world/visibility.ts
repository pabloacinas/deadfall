import type { Box, Point } from '../contracts'

export interface CanopyZone {
  /** Zona de entrada/permanencia donde la cubierta debe retirarse (incluye margen de proyección 65°/73°). */
  enter: Box
  /** Zona más amplia que debe abandonarse para restaurar la cubierta (histéresis anti-parpadeo). */
  exit: Box
}

/**
 * Volumen de activación para la cubierta, cerchas, canalón, dintel este y lámparas colgantes del hangar S-04.
 *
 * Geometría de cámara (main.ts):
 * - Cámara en +Z mirando hacia -Z (65° a 15 m y 73° a 21 m), altura de piezas elevadas hasta y = 4,58 m.
 * - Proyección máxima en +Z sobre el operador (65°): 4,58 / tan(65°) ≈ 2,14 m.
 * - La nave ocupa x: [-16,6, -1,9], z: [-12,8, -4,5].
 * - Margen de entrada anticipada: 1,5 m al sur del borde frontal (-4,5 -> -3,0) y 2,1 m al este del vano (-1,9 -> +0,2)
 *   para que el desvanecimiento complete antes de entrar bajo vigas/dintel a 5,4 m/s.
 * - Banda de histéresis de 1,3 m al sur y al este para evitar parpadeos al rozar el umbral.
 */
export const HANGAR_CANOPY_ZONE: CanopyZone = {
  enter: {
    minX: -17.2,
    maxX: 0.2,
    minZ: -13.2,
    maxZ: -3.0,
  },
  exit: {
    minX: -17.6,
    maxX: 1.5,
    minZ: -13.6,
    maxZ: -1.7,
  },
}

/** Caja geométrica de las piezas elevadas del hangar S-04 (techo, cerchas, correas, canalón y dintel). */
export const HANGAR_OVERHEAD_BOUNDS = {
  minX: -16.65,
  maxX: -1.85,
  minZ: -12.75,
  maxZ: -4.85,
  minY: 3.4,
  maxY: 4.58,
} as const

export function isInsideBox(p: Point, box: Box): boolean {
  return p.x >= box.minX && p.x <= box.maxX && p.z >= box.minZ && p.z <= box.maxZ
}

export interface CanopyControllerState {
  hidden: boolean
  /** 1 = totalmente visible, 0 = retirada de cámara (solo sombra si aplica). */
  opacity: number
}

export interface CanopyController {
  readonly state: CanopyControllerState
  update(dt: number, focus: Point): CanopyControllerState
}

/**
 * Controlador determinista con histéresis espacial y suavizado exponencial.
 * Garantiza ausencia de parpadeos y transición limpia al entrar, cruzar y salir de S-04.
 */
export function createCanopyController(
  zone: CanopyZone = HANGAR_CANOPY_ZONE,
  fadeSpeed = 14
): CanopyController {
  const state: CanopyControllerState = {
    hidden: false,
    opacity: 1,
  }

  return {
    state,
    update(dt: number, focus: Point): CanopyControllerState {
      if (!state.hidden) {
        if (isInsideBox(focus, zone.enter)) {
          state.hidden = true
        }
      } else if (!isInsideBox(focus, zone.exit)) {
        state.hidden = false
      }

      const target = state.hidden ? 0 : 1
      if (dt <= 0) {
        state.opacity = target
      } else {
        const k = 1 - Math.exp(-fadeSpeed * dt)
        state.opacity += (target - state.opacity) * k
        if (Math.abs(state.opacity - target) < 0.008) {
          state.opacity = target
        }
      }
      return state
    },
  }
}

/**
 * Comprueba matemáticamente si el rayo desde la cámara (pitchDeg desde +Z) hasta el operador
 * (cuerpo de y=0..1.8m) intersecta la caja elevada del hangar.
 */
export function rayHitsOverhead(
  operator: Point,
  pitchDeg: number,
  overhead = HANGAR_OVERHEAD_BOUNDS
): boolean {
  const tanPitch = Math.tan((pitchDeg * Math.PI) / 180)
  // El operador tiene radio 0,35 m y altura 0..1,8 m
  const opMinX = operator.x - 0.35
  const opMaxX = operator.x + 0.35
  if (opMaxX < overhead.minX || opMinX > overhead.maxX) return false

  // A altura y del techo (minY..maxY), el rayo desde +Z hacia (x, yOp, z) cruza en z = zOp + (y - yOp) / tan(pitch)
  const rayMinZ = operator.z + (overhead.minY - 1.8) / tanPitch
  const rayMaxZ = operator.z + (overhead.maxY - 0.0) / tanPitch
  return rayMaxZ >= overhead.minZ && rayMinZ <= overhead.maxZ
}
