import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2d(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function valueNoise2d(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2d(ix, iy, seed)
  const b = hash2d(ix + 1, iy, seed)
  const c = hash2d(ix, iy + 1, seed)
  const d = hash2d(ix + 1, iy + 1, seed)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function fbm2d(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0
  let amp = 0.5
  let freq = 1
  let norm = 0
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise2d(x * freq, y * freq, seed + o * 97) * amp
    norm += amp
    amp *= 0.5
    freq *= 2.02
  }
  return sum / norm
}

function createNoiseCanvas(
  gridSize: number,
  seed: number,
  scale: number,
  colorFn: (n: number, fine: number) => [number, number, number, number]
): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = gridSize
  c.height = gridSize
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(gridSize, gridSize)
  const data = img.data
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const nx = (x / gridSize) * scale
      const ny = (y / gridSize) * scale
      const n = fbm2d(nx, ny, seed, 4)
      const fine = valueNoise2d(nx * 5.3, ny * 5.3, seed + 511)
      const [r, g, b, a] = colorFn(n, fine)
      const idx = (y * gridSize + x) * 4
      data[idx] = r
      data[idx + 1] = g
      data[idx + 2] = b
      data[idx + 3] = a
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export interface GroundTextureSet {
  map: CanvasTexture
  roughnessMap: CanvasTexture
  bumpMap: CanvasTexture
}

export interface MaterialTextureSet {
  map: CanvasTexture
  roughnessMap: CanvasTexture
  bumpMap: CanvasTexture
}

export const GROUND_WIDTH = 56
export const GROUND_DEPTH = 44

function worldToCanvas(x: number, z: number, size: number): [number, number] {
  const u = (x + GROUND_WIDTH / 2) / GROUND_WIDTH
  const v = (z + GROUND_DEPTH / 2) / GROUND_DEPTH
  return [u * size, v * size]
}

export function createGroundTextures(): GroundTextureSet {
  const albedoSize = 2048
  const auxSize = 1024

  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = albedoSize
  albedoCanvas.height = albedoSize
  const ctx = albedoCanvas.getContext('2d')!

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = auxSize
  roughCanvas.height = auxSize
  const rctx = roughCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = auxSize
  bumpCanvas.height = auxSize
  const bctx = bumpCanvas.getContext('2d')!

  const rand = mulberry32(202604)

  // 1. Base de tierra organica con fBm continuo (cero manchas circulares)
  const dirtNoise = createNoiseCanvas(256, 4109, 9.5, (n, fine) => {
    const mix = n * 0.78 + fine * 0.22
    // Transicion rica entre tierra oscura fria (#332c28) y tierra arenosa ocre (#6d563f)
    const r = Math.round(48 + mix * 64)
    const g = Math.round(42 + mix * 49)
    const b = Math.round(37 + mix * 33)
    return [r, g, b, 255]
  })
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(dirtNoise, 0, 0, albedoSize, albedoSize)

  const roughNoise = createNoiseCanvas(192, 5113, 12.0, (n, fine) => {
    const v = Math.round(220 + (n * 0.7 + fine * 0.3) * 32)
    return [v, v, v, 255]
  })
  rctx.drawImage(roughNoise, 0, 0, auxSize, auxSize)

  const bumpNoise = createNoiseCanvas(256, 6119, 18.0, (n, fine) => {
    const v = Math.round(86 + (n * 0.55 + fine * 0.45) * 92)
    return [v, v, v, 255]
  })
  bctx.drawImage(bumpNoise, 0, 0, auxSize, auxSize)

  // 2. Variaciones de color por zonas (claros polvorientos calidos vs tierra humeda sombreada)
  const dirtPatches = [
    { x: 0.4, z: 4.5, rx: 6.8, rz: 5.0, color: 'rgba(148, 114, 76, 0.34)' },
    { x: -4.8, z: 2.0, rx: 5.4, rz: 4.4, color: 'rgba(142, 110, 72, 0.28)' },
    { x: 5.0, z: 2.4, rx: 5.8, rz: 4.6, color: 'rgba(148, 115, 76, 0.30)' },
    { x: -11.5, z: 5.8, rx: 5.5, rz: 4.8, color: 'rgba(136, 106, 72, 0.26)' },
    { x: 8.6, z: -4.6, rx: 5.4, rz: 3.8, color: 'rgba(140, 108, 72, 0.26)' },
    { x: 14.2, z: 1.5, rx: 4.0, rz: 6.4, color: 'rgba(132, 102, 68, 0.25)' },
    // Bolsas de tierra fria mas oscura bajo rocas y contenedores
    { x: -2.2, z: -0.6, rx: 4.4, rz: 3.8, color: 'rgba(28, 30, 36, 0.40)' },
    { x: -10.2, z: 1.2, rx: 4.6, rz: 5.2, color: 'rgba(26, 28, 34, 0.38)' },
    { x: 11.4, z: -1.5, rx: 4.4, rz: 5.4, color: 'rgba(26, 28, 34, 0.36)' },
    { x: 7.4, z: -8.6, rx: 5.4, rz: 4.0, color: 'rgba(28, 30, 38, 0.36)' },
    { x: 9.0, z: 6.8, rx: 5.2, rz: 3.8, color: 'rgba(26, 28, 34, 0.34)' },
  ]
  for (const p of dirtPatches) {
    const [cx, cy] = worldToCanvas(p.x, p.z, albedoSize)
    const rx = (p.rx / GROUND_WIDTH) * albedoSize
    const ry = (p.rz / GROUND_DEPTH) * albedoSize
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, ry / rx)
    const grad = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx)
    grad.addColorStop(0, p.color)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Granulado fino y gravilla mineral (microtextura nitida a 65 y 73 grados)
  for (let i = 0; i < 24000; i++) {
    const px = rand() * albedoSize
    const py = rand() * albedoSize
    const sz = 1 + rand() * 2.4
    const light = rand() > 0.5
    ctx.fillStyle = light ? 'rgba(176, 148, 114, 0.16)' : 'rgba(20, 18, 17, 0.22)'
    ctx.fillRect(px, py, sz, sz)

    if (i < 10000) {
      const bx = (px / albedoSize) * auxSize
      const by = (py / albedoSize) * auxSize
      bctx.fillStyle = light ? 'rgba(176,176,176,0.28)' : 'rgba(78,78,78,0.28)'
      bctx.fillRect(bx, by, sz * 0.85, sz * 0.85)
    }
  }

  // 3. Rodadas curvas suaves de maquinaria (trazado organico con curvas cuadraticas)
  const drawSmoothTracks = (points: Array<[number, number]>, widthM: number) => {
    const trace = (targetCtx: CanvasRenderingContext2D, size: number, offset: number) => {
      const pts = points.map(([wx, wz]) => worldToCanvas(wx + offset, wz, size))
      targetCtx.beginPath()
      targetCtx.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i][0] + pts[i + 1][0]) * 0.5
        const midY = (pts[i][1] + pts[i + 1][1]) * 0.5
        targetCtx.quadraticCurveTo(pts[i][0], pts[i][1], midX, midY)
      }
      const last = pts[pts.length - 1]
      targetCtx.lineTo(last[0], last[1])
      targetCtx.stroke()
    }

    for (const offset of [-0.46, 0.46]) {
      ctx.save()
      ctx.strokeStyle = 'rgba(26, 22, 19, 0.18)'
      ctx.lineWidth = (widthM / GROUND_WIDTH) * albedoSize
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      trace(ctx, albedoSize, offset)
      ctx.restore()

      bctx.save()
      bctx.strokeStyle = 'rgba(92, 92, 92, 0.24)'
      bctx.lineWidth = (widthM / GROUND_WIDTH) * auxSize
      bctx.lineCap = 'round'
      trace(bctx, auxSize, offset)
      bctx.restore()
    }
  }

  drawSmoothTracks(
    [
      [-8.5, -5.2],
      [-7.2, -1.5],
      [-6.8, 3.2],
      [-9.5, 6.2],
      [-11.8, 8.2],
    ],
    0.32
  )
  drawSmoothTracks(
    [
      [-3.5, -4.8],
      [-0.4, -3.5],
      [3.8, -4.0],
      [7.2, -4.6],
      [8.6, 1.5],
      [4.5, 4.6],
      [-0.8, 5.2],
    ],
    0.30
  )

  // Halos ambar calidos horneados bajo las dos balizas exteriores (ahorra 2 PointLights por pixel)
  for (const [lx, lz, lrad] of [
    [10.15, -7.1, 4.2],
    [-8.35, 4.45, 4.2],
  ]) {
    const [gx, gy] = worldToCanvas(lx, lz, albedoSize)
    const gr = (lrad / GROUND_WIDTH) * albedoSize
    const lg = ctx.createRadialGradient(gx, gy, gr * 0.06, gx, gy, gr)
    lg.addColorStop(0, 'rgba(255, 186, 98, 0.34)')
    lg.addColorStop(0.5, 'rgba(225, 148, 68, 0.14)')
    lg.addColorStop(1, 'rgba(225, 148, 68, 0)')
    ctx.fillStyle = lg
    ctx.beginPath()
    ctx.arc(gx, gy, gr, 0, Math.PI * 2)
    ctx.fill()
  }

  // 4. Losa de hormigon desgastado en la Nave Parcial (con ruido fBm real, sin circulos)
  const [hx0, hz0] = worldToCanvas(-16.5, -12.5, albedoSize)
  const [hx1, hz1] = worldToCanvas(-2.0, -4.5, albedoSize)
  const hw = hx1 - hx0
  const hh = hz1 - hz0

  ctx.save()
  const concNoise = createNoiseCanvas(192, 7307, 7.5, (n, fine) => {
    const m = n * 0.72 + fine * 0.28
    const r = Math.round(72 + m * 36)
    const g = Math.round(77 + m * 36)
    const b = Math.round(84 + m * 38)
    return [r, g, b, 255]
  })
  ctx.drawImage(concNoise, hx0, hz0, hw, hh)

  // Grietas sutiles y suaves en la losa de hormigon
  ctx.strokeStyle = 'rgba(24, 28, 34, 0.18)'
  ctx.lineWidth = 1.1
  for (let i = 0; i < 8; i++) {
    let gx = hx0 + rand() * hw
    let gy = hz0 + rand() * hh
    ctx.beginPath()
    ctx.moveTo(gx, gy)
    for (let s = 0; s < 3; s++) {
      gx += (rand() - 0.5) * 26
      gy += (rand() - 0.5) * 20
      ctx.lineTo(gx, gy)
    }
    ctx.stroke()
  }

  // Juntas de dilatacion
  ctx.strokeStyle = 'rgba(24, 28, 34, 0.56)'
  ctx.lineWidth = 3
  for (let c = 1; c < 5; c++) {
    const x = hx0 + (hw * c) / 5
    ctx.beginPath()
    ctx.moveTo(x, hz0)
    ctx.lineTo(x, hz1)
    ctx.stroke()
  }
  for (let r = 1; r < 3; r++) {
    const y = hz0 + (hh * r) / 3
    ctx.beginPath()
    ctx.moveTo(hx0, y)
    ctx.lineTo(hx1, y)
    ctx.stroke()
  }

  // Franja amarilla de seguridad desgastada en el borde sur del muelle
  const stripeH = 14
  ctx.fillStyle = 'rgba(202, 148, 56, 0.76)'
  ctx.fillRect(hx0 + 18, hz1 - stripeH - 12, hw - 36, stripeH)
  ctx.fillStyle = 'rgba(38, 42, 48, 0.70)'
  for (let sx = hx0 + 18; sx < hx1 - 24; sx += 36) {
    ctx.beginPath()
    ctx.moveTo(sx, hz1 - stripeH - 12)
    ctx.lineTo(sx + 16, hz1 - stripeH - 12)
    ctx.lineTo(sx + 6, hz1 - 12)
    ctx.lineTo(sx - 10, hz1 - 12)
    ctx.closePath()
    ctx.fill()
  }

  // Estarcido "S-04" desgastado
  ctx.fillStyle = 'rgba(218, 188, 130, 0.36)'
  ctx.font = '700 72px sans-serif'
  ctx.fillText('S-04', hx0 + hw * 0.42, hz0 + hh * 0.66)

  // Polvo invadiendo el borde de la losa
  const edgeGrad = ctx.createLinearGradient(0, hz1 - 48, 0, hz1 + 12)
  edgeGrad.addColorStop(0, 'rgba(92, 76, 58, 0)')
  edgeGrad.addColorStop(1, 'rgba(84, 68, 52, 0.72)')
  ctx.fillStyle = edgeGrad
  ctx.fillRect(hx0 - 12, hz1 - 48, hw + 24, 62)

  // Manchas de aceite cerca del generador y bidones
  const oilSpots = [
    { x: -13.8, z: -9.7, r: 1.05 },
    { x: -11.5, z: -8.2, r: 0.72 },
    { x: -6.4, z: -10.1, r: 0.78 },
  ]
  for (const oil of oilSpots) {
    const [ox, oy] = worldToCanvas(oil.x, oil.z, albedoSize)
    const orad = (oil.r / GROUND_WIDTH) * albedoSize
    const og = ctx.createRadialGradient(ox, oy, orad * 0.08, ox, oy, orad)
    og.addColorStop(0, 'rgba(18, 20, 24, 0.56)')
    og.addColorStop(1, 'rgba(18, 20, 24, 0)')
    ctx.fillStyle = og
    ctx.beginPath()
    ctx.arc(ox, oy, orad, 0, Math.PI * 2)
    ctx.fill()

    const [rox, roy] = worldToCanvas(oil.x, oil.z, auxSize)
    const rorad = (oil.r / GROUND_WIDTH) * auxSize
    const rg = rctx.createRadialGradient(rox, roy, rorad * 0.08, rox, roy, rorad)
    rg.addColorStop(0, 'rgba(116, 116, 116, 0.85)')
    rg.addColorStop(1, 'rgba(205, 205, 205, 0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(rox, roy, rorad, 0, Math.PI * 2)
    rctx.fill()
  }
  ctx.restore()

  const [rhx0, rhz0] = worldToCanvas(-16.5, -12.5, auxSize)
  const [rhx1, rhz1] = worldToCanvas(-2.0, -4.5, auxSize)
  rctx.fillStyle = 'rgba(204, 204, 204, 0.65)'
  rctx.fillRect(rhx0, rhz0, rhx1 - rhx0, rhz1 - rhz0)
  bctx.fillStyle = 'rgb(140, 140, 140)'
  bctx.fillRect(rhx0, rhz0, rhx1 - rhx0, rhz1 - rhz0)

  // Sombra ambiental sutil en margenes exteriores
  const vig = ctx.createRadialGradient(
    albedoSize * 0.5,
    albedoSize * 0.5,
    albedoSize * 0.28,
    albedoSize * 0.5,
    albedoSize * 0.5,
    albedoSize * 0.62
  )
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(16, 20, 28, 0.42)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, albedoSize, albedoSize)

  const map = new CanvasTexture(albedoCanvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8

  const roughnessMap = new CanvasTexture(roughCanvas)
  roughnessMap.anisotropy = 4

  const bumpMap = new CanvasTexture(bumpCanvas)
  bumpMap.anisotropy = 4

  return { map, roughnessMap, bumpMap }
}

export function createCorrugatedTextures(
  baseHex: string,
  darkHex: string,
  seed: number,
  rustAmount = 0.28
): MaterialTextureSet {
  const size = 512
  const rand = mulberry32(seed)

  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!

  const rc = document.createElement('canvas')
  rc.width = size
  rc.height = size
  const rctx = rc.getContext('2d')!

  const bc = document.createElement('canvas')
  bc.width = size
  bc.height = size
  const bctx = bc.getContext('2d')!

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, size, size)
  rctx.fillStyle = 'rgb(202,202,202)'
  rctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)

  const ribs = 16
  const ribW = size / ribs
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0)
    g.addColorStop(0.0, 'rgba(18, 22, 28, 0.30)')
    g.addColorStop(0.24, 'rgba(255, 244, 222, 0.14)')
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.0)')
    g.addColorStop(0.84, 'rgba(16, 20, 26, 0.24)')
    g.addColorStop(1.0, 'rgba(18, 22, 28, 0.30)')
    ctx.fillStyle = g
    ctx.fillRect(x, 0, ribW, size)

    const bg = bctx.createLinearGradient(x, 0, x + ribW, 0)
    bg.addColorStop(0.0, 'rgb(76,76,76)')
    bg.addColorStop(0.25, 'rgb(208,208,208)')
    bg.addColorStop(0.65, 'rgb(196,196,196)')
    bg.addColorStop(0.9, 'rgb(86,86,86)')
    bg.addColorStop(1.0, 'rgb(76,76,76)')
    bctx.fillStyle = bg
    bctx.fillRect(x, 0, ribW, size)
  }

  const botGrad = ctx.createLinearGradient(0, size * 0.65, 0, size)
  botGrad.addColorStop(0, 'rgba(54, 42, 34, 0)')
  botGrad.addColorStop(1, `rgba(48, 36, 28, ${0.42 + rustAmount * 0.25})`)
  ctx.fillStyle = botGrad
  ctx.fillRect(0, size * 0.65, size, size * 0.35)

  const topGrad = ctx.createLinearGradient(0, 0, 0, size * 0.14)
  topGrad.addColorStop(0, 'rgba(20, 24, 30, 0.36)')
  topGrad.addColorStop(1, 'rgba(20, 24, 30, 0)')
  ctx.fillStyle = topGrad
  ctx.fillRect(0, 0, size, size * 0.14)

  for (let i = 0; i < Math.floor(85 * (0.5 + rustAmount)); i++) {
    const rx = rand() * size
    const ry = rand() * size
    const rw = 4 + rand() * 18
    const rh = 10 + rand() * 64
    ctx.fillStyle =
      rand() > 0.38 ? `rgba(98, 56, 32, ${0.12 + rand() * 0.18})` : `${darkHex}40`
    ctx.fillRect(rx, ry, rw, rh)
    rctx.fillStyle = 'rgb(236,236,236)'
    rctx.fillRect(rx, ry, rw, rh)
  }

  ctx.strokeStyle = 'rgba(235, 224, 200, 0.16)'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 40; i++) {
    const sx = rand() * size
    const sy = rand() * size
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx + 10 + rand() * 44, sy + (rand() - 0.5) * 4)
    ctx.stroke()
  }

  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4

  const roughnessMap = new CanvasTexture(rc)
  roughnessMap.wrapS = roughnessMap.wrapT = RepeatWrapping

  const bumpMap = new CanvasTexture(bc)
  bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping

  return { map, roughnessMap, bumpMap }
}

export function createRockTextures(): MaterialTextureSet {
  const size = 512
  const rand = mulberry32(9011)

  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!

  const rc = document.createElement('canvas')
  rc.width = size
  rc.height = size
  const rctx = rc.getContext('2d')!

  const bc = document.createElement('canvas')
  bc.width = size
  bc.height = size
  const bctx = bc.getContext('2d')!

  const stoneNoise = createNoiseCanvas(160, 9013, 6.5, (n, fine) => {
    const m = n * 0.72 + fine * 0.28
    const r = Math.round(74 + m * 38)
    const g = Math.round(85 + m * 42)
    const b = Math.round(98 + m * 46)
    return [r, g, b, 255]
  })
  ctx.drawImage(stoneNoise, 0, 0, size, size)

  rctx.fillStyle = 'rgb(236,236,236)'
  rctx.fillRect(0, 0, size, size)

  const bNoise = createNoiseCanvas(160, 9029, 9.0, (n, fine) => {
    const v = Math.round(96 + (n * 0.65 + fine * 0.35) * 74)
    return [v, v, v, 255]
  })
  bctx.drawImage(bNoise, 0, 0, size, size)

  // Vetas minerales sutiles sin trazos poligonales duros
  ctx.strokeStyle = 'rgba(34, 42, 52, 0.12)'
  bctx.strokeStyle = 'rgba(84, 84, 84, 0.18)'
  ctx.lineWidth = 1.4
  bctx.lineWidth = 1.6
  for (let i = 0; i < 10; i++) {
    const x0 = rand() * size
    const y0 = rand() * size
    const cx = x0 + (rand() - 0.5) * 90
    const cy = y0 + (rand() - 0.5) * 60
    const x1 = cx + (rand() - 0.5) * 90
    const y1 = cy + (rand() - 0.5) * 60
    ctx.beginPath()
    bctx.beginPath()
    ctx.moveTo(x0, y0)
    bctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    bctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
    bctx.stroke()
  }

  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4

  const roughnessMap = new CanvasTexture(rc)
  roughnessMap.wrapS = roughnessMap.wrapT = RepeatWrapping

  const bumpMap = new CanvasTexture(bc)
  bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping

  return { map, roughnessMap, bumpMap }
}

export function createConcreteTextures(): MaterialTextureSet {
  const size = 512

  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!

  const rc = document.createElement('canvas')
  rc.width = size
  rc.height = size
  const rctx = rc.getContext('2d')!

  const bc = document.createElement('canvas')
  bc.width = size
  bc.height = size
  const bctx = bc.getContext('2d')!

  const conc = createNoiseCanvas(160, 4409, 7.0, (n, fine) => {
    const m = n * 0.72 + fine * 0.28
    const r = Math.round(78 + m * 38)
    const g = Math.round(83 + m * 38)
    const b = Math.round(90 + m * 40)
    return [r, g, b, 255]
  })
  ctx.drawImage(conc, 0, 0, size, size)

  rctx.fillStyle = 'rgb(222,222,222)'
  rctx.fillRect(0, 0, size, size)

  const bn = createNoiseCanvas(160, 4421, 10.0, (n, fine) => {
    const v = Math.round(96 + (n * 0.5 + fine * 0.5) * 68)
    return [v, v, v, 255]
  })
  bctx.drawImage(bn, 0, 0, size, size)

  ctx.strokeStyle = 'rgba(30, 34, 40, 0.34)'
  ctx.lineWidth = 2
  for (let y = 128; y < size; y += 128) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
    ctx.stroke()
  }

  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4

  const roughnessMap = new CanvasTexture(rc)
  roughnessMap.wrapS = roughnessMap.wrapT = RepeatWrapping

  const bumpMap = new CanvasTexture(bc)
  bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping

  return { map, roughnessMap, bumpMap }
}

export function createDustTexture(): CanvasTexture {
  const size = 256
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const data = img.data

  // Nube de polvo pictorica con fBm radial (bordes organicos, efecto volumetrico suave)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ux = (x / size) * 2 - 1
      const uy = (y / size) * 2 - 1
      const r = Math.hypot(ux * 0.92, uy * 1.08)
      const falloff = Math.max(0, 1 - r)
      const smooth = falloff * falloff * (3 - 2 * falloff)
      const n = fbm2d((x / size) * 4.5, (y / size) * 4.5, 7717, 4)
      const density = Math.max(0, Math.min(1, smooth * (0.48 + n * 0.95)))
      const idx = (y * size + x) * 4
      data[idx] = Math.round(238 + n * 16)
      data[idx + 1] = Math.round(196 + n * 22)
      data[idx + 2] = Math.round(142 + n * 24)
      data[idx + 3] = Math.round(density * 205)
    }
  }
  ctx.putImageData(img, 0, 0)

  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  return tex
}

export function createIndustrialEnvMap(): CanvasTexture {
  const w = 512
  const h = 256
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h)
  skyGrad.addColorStop(0.0, '#2a3d5a')
  skyGrad.addColorStop(0.42, '#5e7ca2')
  skyGrad.addColorStop(0.50, '#b58d63')
  skyGrad.addColorStop(0.56, '#43382e')
  skyGrad.addColorStop(1.0, '#1e1b18')
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, w, h)

  const sun = ctx.createRadialGradient(w * 0.24, h * 0.34, 4, w * 0.24, h * 0.34, 68)
  sun.addColorStop(0, 'rgba(255, 232, 186, 1)')
  sun.addColorStop(0.35, 'rgba(255, 198, 124, 0.55)')
  sun.addColorStop(1, 'rgba(255, 180, 100, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)

  const tex = new CanvasTexture(c)
  tex.mapping = EquirectangularReflectionMapping
  tex.colorSpace = SRGBColorSpace
  return tex
}
