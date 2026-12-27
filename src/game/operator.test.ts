import { Box3, Mesh, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { createOperator } from './operator'

describe('field operator', () => {
  it('has a ground-level origin and an approximately 1.8 metre idle silhouette', async () => {
    const { root } = await createOperator()
    const bounds = new Box3().setFromObject(root, true)
    expect(bounds.min.y).toBeCloseTo(0, 5)
    expect(bounds.max.y).toBeCloseTo(1.8, 2)
    let meshes = 0
    root.traverse(object => {
      if (object instanceof Mesh) {
        expect(object.geometry.getAttribute('color').count).toBe(object.geometry.getAttribute('position').count)
        meshes++
      }
    })
    expect(meshes).toBe(12)
  })

  it('places and orients its root using the given pose', async () => {
    const operator = await createOperator()
    operator.update(0, { x: 3, z: -2, yaw: Math.PI / 2, speed: 0 })
    expect(operator.root.position.toArray()).toEqual([3, 0, -2])
    const forward = new Vector3(0, 0, 1).applyQuaternion(operator.root.quaternion)
    expect(forward.x).toBeCloseTo(1)
    expect(forward.z).toBeCloseTo(0)
  })

  it('animates idle and a run in a direction different from the visible heading', async () => {
    const operator = await createOperator()
    const helmet = operator.root.getObjectByName('Helmet and respirator')!
    const shin = operator.root.getObjectByName('Left shin')!
    const boot = operator.root.getObjectByName('Left boot')!
    const before = helmet.rotation.x
    const pose = { x: 0, z: 0, yaw: 0, speed: 0 }
    operator.update(0.1, pose)
    expect(helmet.rotation.x).not.toBe(before)

    const idleLeg = shin.quaternion.clone()
    const idleFoot = boot.position.clone()
    for (let i = 1; i <= 28; i++) operator.update(1 / 60, { ...pose, x: i * 0.09, speed: 5.4 })
    expect(operator.root.rotation.y).toBe(0)
    expect(shin.quaternion.angleTo(idleLeg)).toBeGreaterThan(0.1)
    expect(boot.position.distanceTo(idleFoot)).toBeGreaterThan(0.1)
  })
})
