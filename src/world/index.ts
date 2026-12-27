import type { Scene } from 'three'
import type { Point, World } from '../contracts'
import { buildGroundAndArchitecture } from './architecture'
import { LEVEL } from './layout'
import { setupLightingAndAtmosphere } from './lighting'
import { buildNature } from './nature'
import { loadSimReadyProps } from './props'

export async function createWorld(scene: Scene): Promise<World> {
  const atmosphere = setupLightingAndAtmosphere(scene)
  buildGroundAndArchitecture(scene)
  const nature = buildNature(scene)
  await loadSimReadyProps(scene)

  return {
    level: LEVEL,
    update(dt: number, focus: Point) {
      atmosphere.update(dt, focus)
      nature.update(dt)
    },
  }
}
