import { describe, expect, it } from 'vitest'
import { LEVEL, OPERATOR_RADIUS, isPointBlocked } from './layout'
import {
  HANGAR_CANOPY_ZONE,
  createCanopyController,
  isInsideBox,
  rayHitsOverhead,
} from './visibility'

describe('Visibilidad de cubierta del hangar S-04 (65° y 73°)', () => {
  it('mantiene la cubierta visible en spawn y en el patio exterior', () => {
    expect(isInsideBox(LEVEL.spawn, HANGAR_CANOPY_ZONE.exit)).toBe(false)
    const ctrl = createCanopyController()
    const st = ctrl.update(0, LEVEL.spawn)
    expect(st.hidden).toBe(false)
    expect(st.opacity).toBe(1)
  })

  it('cubre con la zona de ocultacion cada punto transitable donde la cubierta podria tapar al operador en 65° o 73°', () => {
    const step = 0.25
    for (let x = LEVEL.bounds.minX; x <= LEVEL.bounds.maxX; x += step) {
      for (let z = LEVEL.bounds.minZ; z <= LEVEL.bounds.maxZ; z += step) {
        if (isPointBlocked(x, z, OPERATOR_RADIUS, LEVEL)) continue
        const p = { x, z }
        if (rayHitsOverhead(p, 65) || rayHitsOverhead(p, 73)) {
          expect(
            isInsideBox(p, HANGAR_CANOPY_ZONE.enter),
            `Punto (${x.toFixed(2)}, ${z.toFixed(2)}) ocluido por cubierta debe activar ocultacion`
          ).toBe(true)
        }
      }
    }
  })

  it('retira la cubierta antes de cruzar el umbral a velocidad de carrera (5,4 m/s) y sin parpadeos por histeresis', () => {
    const ctrl = createCanopyController()
    const dt = 1 / 60
    const speed = 5.4

    // 1. Acercamiento desde el sur (z = 2.0 -> -8.5) por x = -8.5
    let z = 2.0
    let transitions = 0
    let prevHidden = ctrl.state.hidden
    while (z > -8.5) {
      z -= speed * dt
      const st = ctrl.update(dt, { x: -8.5, z })
      if (st.hidden !== prevHidden) {
        transitions++
        prevHidden = st.hidden
      }
      // Al cruzar el borde sur de vigas (z = -4.85), la cubierta ya debe estar practicamente retirada
      if (z <= -4.85) {
        expect(st.hidden).toBe(true)
        expect(st.opacity).toBeLessThan(0.05)
      }
    }
    expect(transitions).toBe(1)

    // 2. Oscilacion justo sobre el umbral sur (-3.0 +/- 0.55 m): 0 cambios de estado (sin parpadeo)
    let flickerCount = 0
    for (let i = 0; i < 120; i++) {
      const oscZ = -3.0 + Math.sin(i * 0.25) * 0.55
      const st = ctrl.update(dt, { x: -8.5, z: oscZ })
      if (st.hidden !== prevHidden) {
        flickerCount++
        prevHidden = st.hidden
      }
    }
    expect(flickerCount).toBe(0)

    // 3. Cruce interno y salida por la puerta este (x = -8.5 -> 3.0 en z = -8.5)
    let x = -8.5
    while (x < 3.0) {
      x += speed * dt
      const st = ctrl.update(dt, { x, z: -8.5 })
      if (st.hidden !== prevHidden) {
        transitions++
        prevHidden = st.hidden
      }
      // Mientras esta cerca del dintel este (x <= 0.2), sigue oculta
      if (x <= 0.2) {
        expect(st.hidden).toBe(true)
      }
    }
    expect(transitions).toBe(2) // 1 entrada + 1 salida limpia
    // Al alejarse hacia el patio este, la cubierta se restaura suavemente
    for (let i = 0; i < 45; i++) ctrl.update(dt, { x: 4.0, z: -8.5 })
    expect(ctrl.state.hidden).toBe(false)
    expect(ctrl.state.opacity).toBe(1)
  })
})

it.each([30, 60])('mantiene visible al operador al cruzar el vano este a %i FPS', fps => {
  const ctrl = createCanopyController()
  for (const dir of [-1, 1]) {
    const start = dir < 0 ? 3 : -9
    for (let frame = 0; frame <= Math.ceil(12 * fps / 5.4); frame++) {
      const point = { x: start + dir * 5.4 * frame / fps, z: -7.2 }
      const state = ctrl.update(1 / fps, point)
      if (rayHitsOverhead(point, 65) || rayHitsOverhead(point, 73)) {
        expect(state.opacity).toBeLessThanOrEqual(0.015)
      }
    }
    expect(ctrl.state.hidden).toBe(dir < 0)
  }
  for (let i = 0; i < fps; i++) ctrl.update(1 / fps, { x: 3, z: -7.2 })
  expect(ctrl.state.opacity).toBe(1)
})
