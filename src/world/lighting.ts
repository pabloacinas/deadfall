import {
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  PointLight,
  Scene,
  Sprite,
  SpriteMaterial,
} from 'three'
import type { Point } from '../contracts'
import { DUST_ZONES, LAMPS } from './layout'
import { createDustTexture, createIndustrialEnvMap } from './textures'

export interface AtmosphereRig {
  update(dt: number, focus: Point): void
}

interface DustPuff {
  sprite: Sprite
  baseX: number
  baseY: number
  baseZ: number
  baseScale: number
  baseOpacity: number
  speed: number
  phase: number
}

export function setupLightingAndAtmosphere(scene: Scene): AtmosphereRig {
  // Fondo y niebla atmosferica sutil (sin lavar contraste en el rango de camara 15-21 m)
  scene.background = new Color(0x1b2330)
  scene.fog = new FogExp2(0x1e2736, 0.0105)

  // Entorno PBR procedural para reflejos creibles en maquinaria y metal
  scene.environment = createIndustrialEnvMap()
  scene.environmentIntensity = 0.62

  // 1. Luz direccional principal calida lateral (contraste calido/frio inspirado en referencia)
  const sun = new DirectionalLight(0xffcf88, 2.85)
  sun.position.set(22, 23, 13)
  sun.target.position.set(0, 0, 0)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 6
  sun.shadow.camera.far = 72
  sun.shadow.camera.left = -22
  sun.shadow.camera.right = 22
  sun.shadow.camera.top = 19
  sun.shadow.camera.bottom = -19
  sun.shadow.bias = -0.00045
  sun.shadow.normalBias = 0.032
  scene.add(sun)
  scene.add(sun.target)

  // 2. Luz hemisferica fria para rellenar sombras con tono azulado-pizarra
  const hemi = new HemisphereLight(0x7498c8, 0x2c241d, 0.92)
  scene.add(hemi)

  // 3. Contraluz fria sutil opuesta al sol (separa siluetas y da volumen en sombra)
  const coolFill = new DirectionalLight(0x567cb5, 0.62)
  coolFill.position.set(-20, 14, -14)
  scene.add(coolFill)

  // 4. Focos ambar localizados (bajo nave parcial y balizas del patio, sin sombra para 60 FPS)
  const practicalLights: Array<{ light: PointLight; base: number; phase: number }> = []
  LAMPS.forEach((spec, idx) => {
    const light = new PointLight(spec.color, spec.intensity, spec.distance, 1.85)
    light.position.set(spec.x, spec.y, spec.z)
    scene.add(light)
    practicalLights.push({ light, base: spec.intensity, phase: idx * 1.7 + 0.4 })
  })

  // 5. Polvo atmosferico localizado en claros soleados y junto a contenedores/rocas
  const dustTex = createDustTexture()
  const dustGroup = new Group()
  dustGroup.name = 'localized-dust'
  const puffs: DustPuff[] = []

  for (const zone of DUST_ZONES) {
    // Dos capas por zona para efecto volumetrico suave con minimo overdraw
    for (let layer = 0; layer < 2; layer++) {
      const mat = new SpriteMaterial({
        map: dustTex,
        color: layer === 0 ? 0xf4cfa0 : 0xe0b580,
        transparent: true,
        opacity: zone.opacity * (layer === 0 ? 1.55 : 1.05),
        depthWrite: false,
      })
      const sprite = new Sprite(mat)
      const ox = layer === 0 ? 0 : 1.05
      const oz = layer === 0 ? 0 : -0.75
      const sc = zone.scale * (layer === 0 ? 1.15 : 0.88)
      sprite.position.set(zone.x + ox, zone.y + layer * 0.24, zone.z + oz)
      sprite.scale.set(sc * 1.25, sc * 0.72, 1)
      dustGroup.add(sprite)
      puffs.push({
        sprite,
        baseX: zone.x + ox,
        baseY: zone.y + layer * 0.24,
        baseZ: zone.z + oz,
        baseScale: sc,
        baseOpacity: mat.opacity,
        speed: zone.speed * (layer === 0 ? 1 : 1.18),
        phase: zone.phase + layer * 2.1,
      })
    }
  }
  scene.add(dustGroup)

  let elapsed = 0
  return {
    update(dt: number, _focus: Point) {
      elapsed += dt
      for (const p of puffs) {
        const t = elapsed * p.speed + p.phase
        p.sprite.position.x = p.baseX + Math.sin(t) * 0.65
        p.sprite.position.z = p.baseZ + Math.cos(t * 0.75) * 0.42
        p.sprite.position.y = p.baseY + Math.sin(t * 1.3) * 0.08
        const pulse = 1 + Math.sin(t * 0.9) * 0.08
        p.sprite.scale.set(p.baseScale * 1.25 * pulse, p.baseScale * 0.72 * pulse, 1)
        ;(p.sprite.material as SpriteMaterial).opacity =
          p.baseOpacity * (0.86 + 0.14 * Math.sin(t * 1.1))
      }
      for (const item of practicalLights) {
        // Sutil vibracion electrica industrial en las lamparas ambar
        const hum =
          1 +
          Math.sin(elapsed * 4.2 + item.phase) * 0.025 +
          Math.sin(elapsed * 13.7 + item.phase * 2) * 0.012
        item.light.intensity = item.base * hum
      }
    },
  }
}
