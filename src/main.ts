import { ACESFilmicToneMapping, PCFSoftShadowMap, PerspectiveCamera, Plane,
  Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import { createResolutionControl, pixelRatio } from './resolution'
import { createWorld } from './world'
import { createOperator, createSimulation } from './game'
import type { Controls, Point } from './contracts'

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
  function resize() {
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
  const sim = createSimulation(world.level)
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
  const plane = new Plane(new Vector3(0, 1, 0), 0)
  const hit = new Vector3()
  let aiming = false
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'KeyC' && !e.repeat) wide = !wide
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('pointermove', e => {
    pointer.set(2 * e.clientX / innerWidth - 1, 1 - 2 * e.clientY / innerHeight)
    aiming = true
  })
  renderer.domElement.addEventListener('pointerleave', () => { aiming = false })
  window.addEventListener('blur', () => { keys.clear(); aiming = false })
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  function readInput(p: Point): Controls {
    const x = held('KeyD','ArrowRight') - held('KeyA','ArrowLeft')
    const z = held('KeyS','ArrowDown') - held('KeyW','ArrowUp')
    const length = Math.max(1, Math.hypot(x,z))
    const input: Controls = { move: { x: x/length, z: z/length }, aim: null }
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
  const step = 1 / 60
  let last = performance.now(), accumulator = 0, first = true
  const samples: number[][] = []
  if (query.has('qa')) Object.assign(window, { deadfall: {
    samples, level: world.level, size: () => [renderer.domElement.width, renderer.domElement.height]
  } })
  renderer.info.autoReset = false
  function render(now: number) {
    const startFrame = query.has("qa") ? performance.now() : 0
    const elapsed = Math.max(0, (now-last)/1000)
    last = now
    if (!first && !(query.has("qa") && query.has("fixed")) && quality.observe(elapsed)) setBuffer()
    const dt = Math.min(elapsed, 0.1)
    accumulator += dt
    while (accumulator >= step) {
      sim.step(step, readInput(sim.sample(1)))
      accumulator -= step
    }
    const pose = sim.sample(accumulator / step)
    frameCamera(pose,dt)
    world.update(dt,pose)
    operator.update(dt,pose)
    renderer.info.reset()
    renderer.render(scene,camera)
    if (first) {
      performance.mark('deadfall-first-render')
      status.remove()
      first = false
    } else if (query.has('qa') && samples.length < 36000) {
      const { calls, triangles } = renderer.info.render
      samples.push([now, elapsed*1000, calls, triangles, pose.x, pose.z, pose.speed, quality.scale,
        performance.now() - startFrame, renderer.info.programs?.length ?? 0])
    }
    requestAnimationFrame(render)
  }
  requestAnimationFrame(render)
}
start().catch(error => {
  console.error(error)
  status.textContent = 'No se pudo cargar el patio. Comprueba WebGL 2 y los recursos locales.'
})
