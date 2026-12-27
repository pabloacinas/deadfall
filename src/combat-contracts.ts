import type { Scene } from 'three'
import type { Controls, Operator, Point, Pose } from './contracts'

export type Weapon = 'pistol' | 'rifle'
export type Stage = 'countdown' | 'wave' | 'break' | 'won' | 'lost'
export interface CombatInput extends Controls {
  fire: boolean // held, including short clicks latched for one simulation step
  reload: boolean // edge
  select?: Weapon // edge
}
export interface Zombie extends Pose {
  id: number
  health: number // fraction 0..1
  attack: number // 0..1 attack animation intensity
  hit: number // 0..1 impact flash
}
export interface CombatFrame {
  player: Pose
  health: number // 0..100
  zombies: readonly Zombie[]
  stage: Stage
  seconds: number // seconds left in countdown or break, zero otherwise
  wave: number // 1..3, during break refers to completed wave
  remaining: number // alive + pending this wave
  kills: number
  weapon: Weapon
  ammo: number
  capacity: number
  reload: number // seconds remaining
}
export type CombatEvent =
  | { kind: 'shot'; weapon: Weapon; from: Point; to: Point; hit: 'wall' | 'zombie' | 'miss' }
  | { kind: 'kill'; id: number; at: Point }
  | { kind: 'hurt'; at: Point }
  | { kind: 'reload' | 'switch'; weapon: Weapon }
export interface Combat {
  step(dt: number, input: CombatInput): void
  sample(alpha: number): CombatFrame // pure, sample(1) current state
  drain(): CombatEvent[] // consume once per render, including multiple fixed steps
}
export interface CombatView {
  update(dt: number, frame: CombatFrame, events: readonly CombatEvent[]): void
  reset(): void // clear transient effects on restart, reuse meshes
}
export type CreateCombatView = (scene: Scene, operator: Operator) => Promise<CombatView>
