import { expect, test } from 'vitest'
import { createSimulation, OPERATOR_RADIUS } from './game/simulation'
import { LEVEL, isPointBlocked } from './world/layout'

const routes = {
  west: [[-14,5],[-14,-3],[-9,-3],[-9,-8],[0,-8],[0,5]],
  east: [[0,-5],[14,-5],[14,4],[4,4],[4,10],[0,10],[0,5]],
}
for (const [name, route] of Object.entries(routes)) {
  test('operator completes the ' + name + ' circuit at 60 Hz', () => {
    const sim = createSimulation(LEVEL)
    for (const [x,z] of route) {
      for (let frame=0; frame<300; frame++) {
        const p = sim.sample(1)
        const d = Math.hypot(x-p.x,z-p.z)
        if (d < 0.06) break
        sim.step(1/60,{move:{x:(x-p.x)/d,z:(z-p.z)/d},aim:null})
        const next = sim.sample(1)
        expect(isPointBlocked(next.x,next.z,OPERATOR_RADIUS-1e-6)).toBe(false)
      }
      const end = sim.sample(1)
      expect(Math.hypot(x-end.x,z-end.z), 'target '+x+','+z).toBeLessThan(0.06)
    }
  })
}
