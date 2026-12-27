import { afterEach, expect, it, vi } from 'vitest'
import { createHud } from './hud'
import type { CombatFrame } from './combat-contracts'

afterEach(() => { vi.unstubAllGlobals() })

it('limpia daño e impacto al pausar y al terminar sin esperar otro fotograma', () => {
  const elements: Record<string, ReturnType<typeof element>> = {}
  function element() {
    const classes = new Set<string>()
    return {
      style: { opacity: '' },
      classes,
      classList: {
        toggle: (key: string, on: boolean) => on ? classes.add(key) : classes.delete(key),
        remove: (key: string) => classes.delete(key),
      },
    }
  }
  vi.stubGlobal('document', { getElementById: (id: string) => elements[id] ??= element() })
  const hud = createHud(() => {})
  const at = { x: 0, z: 0 }
  const frame: CombatFrame = {
    player: { ...at, yaw: 0, speed: 0 }, health: 78, zombies: [], stage: 'wave',
    seconds: 0, wave: 1, remaining: 3, kills: 1, weapon: 'pistol', ammo: 7, capacity: 9, reload: 0,
  }
  for (const mode of ['paused', 'result'] as const) {
    hud.show('playing', frame)
    hud.update(1 / 60, frame, [
      { kind: 'hurt', at },
      { kind: 'shot', weapon: 'pistol', from: at, to: at, hit: 'zombie' },
    ])
    expect(elements.damage.style.opacity).toBe('1')
    expect(elements.sight.classes.has('hit')).toBe(true)
    hud.show(mode, frame)
    expect(elements.damage.style.opacity).toBe('0')
    expect(elements.sight.classes.has('hit')).toBe(false)
  }
})
