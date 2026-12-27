import type { Object3D } from 'three'

// Metros, Y vertical, +X derecha, +Z abajo. Yaw en radianes desde +Z hacia +X.
export interface Point { x: number; z: number }
export interface Box { minX: number; maxX: number; minZ: number; maxZ: number }
export interface Level { spawn: Point; bounds: Box; walls: readonly Box[] }
export interface World { level: Level; update(dt: number, focus: Point): void }
export interface Controls { move: Point; aim: Point | null } // vectores, no posiciones
export interface Pose extends Point { yaw: number; speed: number }
export interface Simulation {
  step(dt: number, input: Controls): void
  sample(alpha: number): Pose
}
export interface Operator { root: Object3D; update(dt: number, pose: Pose): void }
