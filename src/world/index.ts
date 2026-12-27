import type { Scene } from 'three'
import type { Point, World } from '../contracts'
import { buildGroundAndArchitecture } from './architecture'
import { LEVEL } from './layout'
import { setupLightingAndAtmosphere } from './lighting'
import { buildNature } from './nature'
import { loadSimReadyProps } from './props'

export async function createWorld(scene: Scene): Promise<World> {
  const atmosphere = setupLightingAndAtmosphere(scene)
  const architecture = buildGroundAndArchitecture(scene)
  const nature = buildNature(scene)
  await loadSimReadyProps(scene)

  // Inicializar estado de visibilidad de la cubierta S-04 en el punto de spawn
  architecture.update(0, LEVEL.spawn)

  return {
    level: LEVEL,
    update(dt: number, focus: Point) {
      atmosphere.update(dt, focus)
      architecture.update(dt, focus)
      nature.update(dt)
    },
  }
}
