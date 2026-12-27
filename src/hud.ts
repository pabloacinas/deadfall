import type { CombatFrame, CombatEvent } from './combat-contracts'

export type Mode = 'ready' | 'playing' | 'paused' | 'result'
const node = (id: string) => document.getElementById(id)!
const two = (n: number) => String(n).padStart(2, '0')
function write(id: string, value: string) {
  const el = node(id)
  if (el.textContent !== value) el.textContent = value
}

export function createHud(action: () => void) {
  node('action').onclick = action
  let damage = 0, hit = 0
  function show(mode: Mode, frame: CombatFrame) {
    node('menu').hidden = mode === 'playing'
    node('hud').hidden = mode !== 'playing'
    node('sight').hidden = true
    damage = hit = 0
    node('damage').style.opacity = '0'
    node('sight').classList.remove('hit')
    const result = mode === 'result'
    const paused = mode === 'paused'
    write('title', result ? frame.stage === 'won' ? 'Sector asegurado' : 'Sector perdido' :
      paused ? 'En pausa' : 'Defensa de S-04')
    write('objective', result || paused ? 'Oleada ' + frame.wave + ' de 3 · ' + frame.kills + ' bajas' :
      'Sobrevive a tres oleadas. Recarga entre ataques y usa los contenedores como cobertura.')
    write('action', (result ? 'REINTENTAR' : paused ? 'REANUDAR' : 'INICIAR') + '   [ INTRO ]')
  }
  function update(dt: number, f: CombatFrame, events: CombatEvent[]) {
    damage = Math.max(0, damage - dt * 2.4)
    hit = Math.max(0, hit - dt)
    for (const event of events) {
      if (event.kind === 'hurt') damage = 1
      if (event.kind === 'shot' && event.hit === 'zombie') hit = 0.12
    }
    node('damage').style.opacity = String(damage)
    node('sight').classList.toggle('hit', hit > 0)
    write('round', 'OLEADA ' + two(f.wave) + ' / 03    ·    ' + two(f.remaining) + ' RESTANTES')
    write('notice', f.seconds > 0 ? 'OLEADA ' + two(f.wave + Number(f.stage === 'break')) +
      ' EN ' + Math.ceil(f.seconds) + ' S' : '')
    write('health', '+  ' + Math.ceil(f.health) + '   ·   ' + two(f.kills) + ' BAJAS')
    node('bar').style.transform = 'scaleX(' + f.health / 100 + ')'
    node('bar').style.background = f.health <= 33 ? '#ff7254' : ''
    write('weapon', f.weapon === 'pistol' ? '1   PISTOLA' : '2   FUSIL')
    write('ammo', two(f.ammo) + ' / ' + f.capacity)
    write('reload', f.reload > 0 ? 'RECARGANDO  ' + f.reload.toFixed(1) + ' s' :
      f.ammo === 0 ? 'R   RECARGAR' : '')
  }
  return { show, update, sight: node('sight') }
}
