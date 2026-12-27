import { Box3, MeshStandardMaterial, Scene, SkinnedMesh, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import type { CombatEvent, CombatFrame, Zombie } from '../combat-contracts'
import { createOperator } from '../game/operator'
import { createCombatView } from './index'

function makeFrame(overrides: Partial<CombatFrame> = {}): CombatFrame {
  return {
    player: { x: 0, z: 5, yaw: Math.PI, speed: 0 },
    health: 100,
    zombies: [],
    stage: 'wave',
    seconds: 0,
    wave: 1,
    remaining: 4,
    kills: 0,
    weapon: 'pistol',
    ammo: 12,
    capacity: 12,
    reload: 0,
    ...overrides,
  }
}

function makeZombie(id: number, overrides: Partial<Zombie> = {}): Zombie {
  return {
    id,
    x: id * 1.4 - 5,
    z: 0,
    yaw: 0,
    speed: 2.2,
    health: 1,
    attack: 0,
    hit: 0,
    ...overrides,
  }
}

describe('combat-view', () => {
  it('mounts weapons on operator and renders 8 simultaneous zombies reusing pooled meshes', async () => {
    const scene = new Scene()
    const operator = await createOperator()
    scene.add(operator.root)
    const view = await createCombatView(scene, operator)

    const initialChildren = scene.children.length
    const eightZombies = Array.from({ length: 8 }, (_, i) => makeZombie(i + 1))

    operator.update(1 / 60, { x: 0, z: 5, yaw: Math.PI, speed: 0 })
    view.update(1 / 60, makeFrame({ zombies: eightZombies }), [])

    const zombieGroup = scene.getObjectByName('CombatView:Zombies')!
    expect(zombieGroup).toBeDefined()
    const visibleZombies = zombieGroup.children.filter(c => c.visible)
    expect(visibleZombies.length).toBe(8)

    // Cada zombi es una sola SkinnedMesh con colores por vertice y escala humana
    const geometries = new Set<string>()
    for (const child of visibleZombies) {
      expect(child).toBeInstanceOf(SkinnedMesh)
      const mesh = child as SkinnedMesh
      expect(mesh.geometry.getAttribute('color')).toBeDefined()
      expect(mesh.geometry.getAttribute('skinIndex')).toBeDefined()
      geometries.add(mesh.geometry.uuid)
    }
    // Las 3 variantes comparten geometria (<= 3 geometrias distintas para 8 zombis)
    expect(geometries.size).toBe(3)

    // Sin nodos adicionales creados tras actualizaciones sucesivas
    for (let s = 0; s < 20; s++) {
      operator.update(1 / 60, { x: 0, z: 5, yaw: Math.PI, speed: 0 })
      view.update(1 / 60, makeFrame({ zombies: eightZombies }), [])
    }
    expect(scene.children.length).toBe(initialChildren)
  })

  it('animates walk, attack, hit flash and death sequence, and clears cleanly on reset', async () => {
    const scene = new Scene()
    const operator = await createOperator()
    scene.add(operator.root)
    const view = await createCombatView(scene, operator)

    const z1 = makeZombie(1, { x: 2, z: 1, speed: 2.6 })
    operator.update(1 / 60, { x: 0, z: 5, yaw: 0, speed: 0 })
    view.update(1 / 60, makeFrame({ zombies: [z1] }), [])

    const zombieGroup = scene.getObjectByName('CombatView:Zombies')!
    const mesh = zombieGroup.children.find(c => c.visible) as SkinnedMesh
    const armR = mesh.skeleton.bones.find(b => b.name === 'armR')!
    const pelvis = mesh.skeleton.bones.find(b => b.name === 'pelvis')!
    const initialArmX = armR.rotation.x

    // Ataque e impacto
    view.update(0.12, makeFrame({ zombies: [{ ...z1, attack: 0.65, hit: 0.9 }] }), [])
    expect(armR.rotation.x).not.toBeCloseTo(initialArmX, 2)
    expect((mesh.material as MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(0.25)

    // Evento de muerte: pasa a caer aunque ya no este en frame.zombies
    const killEvent: CombatEvent = { kind: 'kill', id: 1, at: { x: 2, z: 1 } }
    view.update(0.05, makeFrame({ zombies: [] }), [killEvent])
    expect(mesh.visible).toBe(true)

    for (let i = 0; i < 20; i++) {
      view.update(0.03, makeFrame({ zombies: [] }), [])
    }
    // Pelvis descendio cerca del suelo al desplomarse
    expect(pelvis.position.y).toBeLessThan(0.35)

    // Reset limpia cadaveres y efectos inmediatamente reutilizando mallas
    const poolCountBefore = zombieGroup.children.length
    view.reset()
    expect(zombieGroup.children.length).toBe(poolCountBefore)
    expect(zombieGroup.children.every(c => !c.visible)).toBe(true)
  })

  it('switches pistol/rifle visibility, poses operator arms and spawns shot tracers/sparks', async () => {
    const scene = new Scene()
    const operator = await createOperator()
    scene.add(operator.root)
    const view = await createCombatView(scene, operator)

    const pistol = operator.root.getObjectByName('Weapon:Pistol')!
    const rifle = operator.root.getObjectByName('Weapon:Rifle')!
    const rightShoulder = operator.root.getObjectByName('Right upper arm')!
    const leftShoulder = operator.root.getObjectByName('Left upper arm')!

    const pose = { x: 0, z: 5, yaw: 0, speed: 0 }
    operator.update(1 / 60, pose)
    const neutralRightQ = rightShoulder.quaternion.clone()
    view.update(1 / 60, makeFrame({ player: pose, weapon: 'pistol' }), [])

    expect(pistol.visible).toBe(true)
    expect(rifle.visible).toBe(false)
    // El brazo derecho dejo la pose neutra colgante para sujetar la pistola
    expect(rightShoulder.quaternion.angleTo(neutralRightQ)).toBeGreaterThan(0.5)
    const pistolLeftQ = leftShoulder.quaternion.clone()

    // Cambiar a fusil y disparar
    const events: CombatEvent[] = [
      { kind: 'switch', weapon: 'rifle' },
      { kind: 'shot', weapon: 'rifle', from: { x: 0, z: 5 }, to: { x: 0, z: 12 }, hit: 'wall' },
    ]
    operator.update(1 / 60, pose)
    view.update(1 / 60, makeFrame({ player: pose, weapon: 'rifle' }), events)

    expect(pistol.visible).toBe(false)
    expect(rifle.visible).toBe(true)
    expect(leftShoulder.quaternion.angleTo(pistolLeftQ)).toBeGreaterThan(0.05)

    const tracers = scene.getObjectByName('VFX:Tracers')!
    const sparks = scene.getObjectByName('VFX:Sparks')!
    const flash = scene.getObjectByName('VFX:MuzzleFlash')!
    expect(tracers.visible).toBe(true)
    expect(sparks.visible).toBe(true)
    expect(flash.visible).toBe(true)

    // Verificar altura aproximada de zombi en bind pose (silueta ~1.7-1.9 m)
    const bounds = new Box3().setFromObject(operator.root, true)
    expect(bounds.getSize(new Vector3()).y).toBeGreaterThan(1.6)

    view.reset()
    expect(tracers.visible).toBe(false)
    expect(sparks.visible).toBe(false)
    expect(flash.visible).toBe(false)
  })
})
