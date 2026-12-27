import {
  Color,
  DirectionalLight,
  InstancedBufferAttribute,
  FogExp2,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Scene,
  Vector3,
} from 'three'
import type { Point } from '../contracts'
import { DUST_ZONES } from './layout'
import { createDustTexture, createIndustrialEnvMap } from './textures'

export interface AtmosphereRig {
  update(dt: number, focus: Point): void
}

interface DustQuad {
  baseX: number
  baseY: number
  baseZ: number
  scaleX: number
  scaleY: number
  speed: number
  phase: number
}

const SUN_OFFSET = new Vector3(22, 23, 13)
const SHADOW_HALF_W = 16
const SHADOW_HALF_H = 14
const SHADOW_MAP_SIZE = 1024

export function setupLightingAndAtmosphere(scene: Scene): AtmosphereRig {
  scene.background = new Color(0x1b2330)
  scene.fog = new FogExp2(0x1e2736, 0.0105)

  // Entorno PBR procedural para reflejos creibles en maquinaria y metal
  scene.environment = createIndustrialEnvMap()
  scene.environmentIntensity = 0.6

  // 1. Luz direccional principal calida lateral con mapa de sombras 1024x1024 anclado a texels
  // Reduce un 75% el relleno de sombras frente a 2048x2048 manteniendo nitidez alrededor del operador
  const sun = new DirectionalLight(0xffcf88, 2.95)
  sun.position.copy(SUN_OFFSET)
  sun.target.position.set(0, 0, 0)
  sun.castShadow = true
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
  sun.shadow.camera.near = 6
  sun.shadow.camera.far = 68
  sun.shadow.camera.left = -SHADOW_HALF_W
  sun.shadow.camera.right = SHADOW_HALF_W
  sun.shadow.camera.top = SHADOW_HALF_H
  sun.shadow.camera.bottom = -SHADOW_HALF_H
  sun.shadow.bias = -0.00055
  sun.shadow.normalBias = 0.036
  scene.add(sun)
  scene.add(sun.target)

  // Base ortonormal de la camara solar para snapping exacto a texels (cero vibracion de sombras)
  const sunForward = SUN_OFFSET.clone().normalize().negate()
  const sunRight = new Vector3().crossVectors(new Vector3(0, 1, 0), sunForward).normalize()
  const sunUp = new Vector3().crossVectors(sunForward, sunRight).normalize()
  const texelW = (SHADOW_HALF_W * 2) / SHADOW_MAP_SIZE
  const texelH = (SHADOW_HALF_H * 2) / SHADOW_MAP_SIZE
  let lastSnapX = Number.NaN
  let lastSnapZ = Number.NaN

  function updateShadowFrustum(focus: Point): void {
    // Proyectar focus al plano de la luz y cuantizar a paso exacto de texel
    const fx = Math.max(-14, Math.min(14, focus.x))
    const fz = Math.max(-10, Math.min(10, focus.z))
    const u = Math.round((fx * sunRight.x + fz * sunRight.z) / texelW) * texelW
    const v = Math.round((fx * sunUp.x + fz * sunUp.z) / texelH) * texelH
    // Intersección del rayo solar con y=0 sin perder el ajuste a texeles.
    const depth = -v * sunUp.y / sunForward.y
    const sx = u * sunRight.x + v * sunUp.x + depth * sunForward.x
    const sz = u * sunRight.z + v * sunUp.z + depth * sunForward.z
    if (sx === lastSnapX && sz === lastSnapZ) return
    lastSnapX = sx
    lastSnapZ = sz
    sun.target.position.set(sx, 0, sz)
    sun.position.set(sx + SUN_OFFSET.x, SUN_OFFSET.y, sz + SUN_OFFSET.z)
    sun.target.updateMatrixWorld()
  }
  updateShadowFrustum({ x: 0, z: 5.0 })

  // 2. Luz hemisferica fria reforzada (absorbe el relleno azulado de sombras sin luz direccional extra)
  const hemi = new HemisphereLight(0x7ca2d6, 0x352b23, 1.12)
  scene.add(hemi)

  // 3. Un unico foco puntual ambar centrado en la nave S-04 para iluminacion dinamica interior
  // (las balizas exteriores mantienen bombilla emisiva y halo calido pintado en el suelo para ahorrar shader PBR)
  const hangarBaseIntensity = 24
  const hangarLight = new PointLight(0xffaa4c, hangarBaseIntensity, 16, 1.75)
  hangarLight.position.set(-9.0, 3.6, -8.6)
  scene.add(hangarLight)

  // 4. Polvo atmosferico localizado en 1 SOLA llamada de dibujo (InstancedMesh en lugar de 24 Sprites)
  const dustTex = createDustTexture()
  const dustQuads: DustQuad[] = []
  for (let idx = 0; idx < DUST_ZONES.length; idx++) {
    const zone = DUST_ZONES[idx]
    dustQuads.push({
      baseX: zone.x,
      baseY: zone.y,
      baseZ: zone.z,
      scaleX: zone.scale * 1.38,
      scaleY: zone.scale * 0.96,
      speed: zone.speed,
      phase: zone.phase,
    })
    // Segunda capa solo en zonas clave centrales para profundidad con minimo overdraw
    if (idx < 6) {
      dustQuads.push({
        baseX: zone.x + 1.0,
        baseY: zone.y + 0.22,
        baseZ: zone.z - 0.7,
        scaleX: zone.scale * 1.02,
        scaleY: zone.scale * 0.74,
        speed: zone.speed * 1.15,
        phase: zone.phase + 2.1,
      })
    }
  }

  const dustGeom = new PlaneGeometry(1, 1)
  const dustMat = new MeshBasicMaterial({
    map: dustTex,
    color: 0xf2cb9a,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  })
  const dustInst = new InstancedMesh(dustGeom, dustMat, dustQuads.length)

  dustInst.name = 'localized-dust-instanced'
  dustInst.frustumCulled = false
  dustInst.renderOrder = 2

  // Inclinacion fija hacia la camara cenital (+Z a 65-73 deg)
  const dustRot = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2 + 0.36)
  const mat4 = new Matrix4()
  const pos = new Vector3()
  const scl = new Vector3()

  // Subir las matrices una vez. Solo el reloj cambia durante la partida.
  const motion = new Float32Array(dustQuads.length * 2)
  dustQuads.forEach((q, i) => {
    pos.set(q.baseX, q.baseY, q.baseZ)
    scl.set(q.scaleX, q.scaleY, 1)
    dustInst.setMatrixAt(i, mat4.compose(pos, dustRot, scl))
    motion.set([q.speed, q.phase], i * 2)
  })
  dustGeom.setAttribute('dustMotion', new InstancedBufferAttribute(motion, 2))
  const clock = { value: 0 }
  dustMat.onBeforeCompile = shader => {
    shader.uniforms.dustTime = clock
    shader.vertexShader = 'uniform float dustTime; attribute vec2 dustMotion;\n' +
      shader.vertexShader.replace('#include <project_vertex>', `
        float t = dustTime * dustMotion.x + dustMotion.y;
        vec4 dustPosition = instanceMatrix * vec4(transformed * (1.0 + sin(t * 0.9) * 0.07), 1.0);
        dustPosition.xyz += vec3(sin(t) * 0.62, sin(t * 1.25) * 0.06, cos(t * 0.75) * 0.4);
        vec4 mvPosition = modelViewMatrix * dustPosition;
        gl_Position = projectionMatrix * mvPosition;
      `)
  }
  scene.add(dustInst)

  let elapsed = 0
  return {
    update(dt: number, focus: Point) {
      elapsed += dt
      updateShadowFrustum(focus)
      clock.value = elapsed
      const hum = 1 + Math.sin(elapsed * 4.2) * 0.025 + Math.sin(elapsed * 13.7) * 0.012
      hangarLight.intensity = hangarBaseIntensity * hum
    },
  }
}
