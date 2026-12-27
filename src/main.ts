import { ACESFilmicToneMapping, PCFSoftShadowMap, PerspectiveCamera, Plane,
  Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import { createResolutionControl, pixelRatio } from './resolution'
import { createWorld } from './world'
import { createOperator } from './game'
import type { Point } from './contracts'
import { createCombat } from './combat'
import { createCombatView } from './combat-view'
import type { CombatInput, Weapon } from './combat-contracts'
import { createHud, type Mode } from './hud'

const status = document.querySelector('#status')!
const query = new URLSearchParams(location.search)

async function start() {
  const renderer = new WebGLRenderer({ antialias: query.get("quality") !== "fast", powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1
  document.body.append(renderer.domElement)
  const scene = new Scene()
  const camera = new PerspectiveCamera(38, 1, 0.1, 120)
  let wide = query.get('view') === 'wide'
  let quality = createResolutionControl()
  function setBuffer() {
    renderer.setDrawingBufferSize(innerWidth, innerHeight,
      pixelRatio(innerWidth, innerHeight, devicePixelRatio, quality.scale))
  }
  let resized = true
  function resize() {
    resized = true
    quality = createResolutionControl()
    renderer.domElement.style.width = innerWidth + "px"
    renderer.domElement.style.height = innerHeight + "px"
    setBuffer()
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const [world, operator] = await Promise.all([createWorld(scene), createOperator()])
  scene.add(operator.root)
  let combat = createCombat(world.level)
  const view = await createCombatView(scene, operator)
  const focus = { ...world.level.spawn }
  function frameCamera(p: Point, dt: number) {
    const follow = 1 - Math.exp(-12 * dt)
    focus.x += (p.x - focus.x) * follow
    focus.z += (p.z - focus.z) * follow
    const pitch = (wide ? 73 : 65) * Math.PI / 180
    const distance = (wide ? 21 : 15) * Math.max(1, 1.3 / camera.aspect)
    camera.position.set(focus.x, 0.5 + distance * Math.sin(pitch), focus.z + distance * Math.cos(pitch))
    camera.lookAt(focus.x, 0.5, focus.z)
    camera.updateMatrixWorld()
  }
  frameCamera(focus, 0)
  const keys = new Set<string>()
  const pointer = new Vector2()
  const ray = new Raycaster()
  const plane = new Plane(new Vector3(0, 1, 0), -1.1)
  const hit = new Vector3()
  const step = 1 / 60
  let accumulator = 0, first = true
  let aiming = false, shooting = false, clicked = false, reload = false
  let select: Weapon | undefined
  let mode: Mode = 'ready'
  const hud = createHud(activate)
  const canvas = renderer.domElement
  function change(next: Mode) {
    mode = next
    keys.clear()
    shooting = clicked = aiming = reload = false
    select = undefined
    hud.show(mode, combat.sample(1))
  }
  function activate() {
    if (first || mode === 'playing') return
    if (mode === 'result') {
      combat = createCombat(world.level)
      view.reset()
      accumulator = 0
      Object.assign(focus, world.level.spawn)
      frameCamera(focus, 0)
    }
    change('playing')
  }
  function pause() {
    if (mode === 'playing') change('paused')
  }
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if (e.code === 'Enter') { e.preventDefault(); activate(); return }
    if (e.code === 'Escape') { if (mode === 'paused') activate(); else pause(); return }
    if (mode !== 'playing') return
    if (e.code === 'KeyC') wide = !wide
    if (e.code === 'KeyR') reload = true
    if (e.code === 'Digit1') select = 'pistol'
    if (e.code === 'Digit2') select = 'rifle'
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  function aim(e: PointerEvent) {
    if (mode !== 'playing') return
    pointer.set(2 * e.clientX / innerWidth - 1, 1 - 2 * e.clientY / innerHeight)
    hud.sight.hidden = false
    hud.sight.style.left = e.clientX + 'px'
    hud.sight.style.top = e.clientY + 'px'
    aiming = true
  }
  canvas.addEventListener('pointermove', aim)
  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'playing' || e.button !== 0) return
    aim(e)
    clicked = shooting = true
  })
  window.addEventListener('pointerup', e => { if (!e.button) shooting = false })
  function leave() {
    shooting = clicked = aiming = false
    hud.sight.hidden = true
  }
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', leave)
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  function readInput(p: Point): CombatInput {
    const x = held('KeyD','ArrowRight') - held('KeyA','ArrowLeft')
    const z = held('KeyS','ArrowDown') - held('KeyW','ArrowUp')
    const length = Math.max(1, Math.hypot(x,z))
    const input: CombatInput = { move: { x: x/length, z: z/length }, aim: null,
      fire: shooting || clicked, reload, select }
    clicked = reload = false
    select = undefined
    if (aiming) {
      ray.setFromCamera(pointer,camera)
      if (ray.ray.intersectPlane(plane,hit)) {
        const dx = hit.x-p.x, dz = hit.z-p.z, d = Math.hypot(dx,dz)
        if (d > 0.1) input.aim = { x: dx/d, z: dz/d }
      }
    }
    return input
  }

  await renderer.compileAsync(scene, camera)
  let last = performance.now()
  const samples: number[][] = []
  if (query.has('qa')) Object.assign(window, { deadfall: {
    state: () => combat.sample(1), mode: () => mode,
    project(x: number, z: number) {
      const v = new Vector3(x, 1.1, z).project(camera)
      return [(1 + v.x) * innerWidth / 2, (1 - v.y) * innerHeight / 2]
    },
    samples, level: world.level, size: () => [renderer.domElement.width, renderer.domElement.height]
  } })
  renderer.info.autoReset = false
  function render(now: number) {
    const startFrame = query.has("qa") ? performance.now() : 0
    const elapsed = Math.max(0, (now-last)/1000)
    last = now

    if (mode === 'paused' || mode === 'result') {
      if (resized) {
        frameCamera(focus, 0)
        renderer.render(scene, camera)
        resized = false
      }
      requestAnimationFrame(render)
      return
    }
    resized = false
    if (!first && !(query.has("qa") && query.has("fixed")) && quality.observe(elapsed)) setBuffer()
    const dt = Math.min(elapsed, 0.1)
    if (mode === 'playing') accumulator += dt
    while (accumulator >= step) {
      combat.step(step, readInput(combat.sample(1).player))
      accumulator -= step
    }
    const frame = combat.sample(accumulator / step)
    const events = combat.drain()
    const pose = frame.player
    frameCamera(pose,dt)
    world.update(dt,pose)
    operator.update(dt,pose)
    view.update(dt, frame, events)
    if (mode === 'playing') hud.update(dt, frame, events)
    if (frame.stage === 'won' || frame.stage === 'lost') change('result')
    renderer.info.reset()
    renderer.render(scene,camera)
    if (first) {
      performance.mark('deadfall-first-render')
      status.remove()
      first = false
      change('ready')
    } else if (query.has('qa') && samples.length < 36000) {
      const { calls, triangles } = renderer.info.render
      samples.push([now, elapsed*1000, calls, triangles, pose.x, pose.z, pose.speed, quality.scale,
        performance.now() - startFrame, renderer.info.programs?.length ?? 0, frame.zombies.length, frame.kills, frame.wave])
    }
    requestAnimationFrame(render)
  }
  requestAnimationFrame(render)
}
start().catch(error => {
  console.error(error)
  status.textContent = 'No se pudo cargar el patio. Comprueba WebGL 2 y los recursos locales.'
})
