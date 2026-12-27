import { Bone, BufferGeometry, Skeleton } from 'three'
import { SkinnedBuilder, smoothstep, type SkinWeightFn } from './geometry'

export const ZOMBIE_BONES = {
  PELVIS: 0,
  CHEST: 1,
  HEAD: 2,
  ARM_L: 3,
  FOREARM_L: 4,
  ARM_R: 5,
  FOREARM_R: 6,
  THIGH_L: 7,
  SHIN_L: 8,
  THIGH_R: 9,
  SHIN_R: 10,
} as const

export type ZombieVariant = 'worker' | 'hazmat' | 'guard'

export interface ZombieRig {
  skeleton: Skeleton
  bones: Bone[]
  pelvis: Bone
  chest: Bone
  head: Bone
  armL: Bone
  forearmL: Bone
  armR: Bone
  forearmR: Bone
  thighL: Bone
  shinL: Bone
  thighR: Bone
  shinR: Bone
}

interface VariantPalette {
  skin: number
  skinShadow: number
  clothMain: number
  clothAlt: number
  pants: number
  accent: number
  detail: number
  boot: number
  hair: number
  stain: number
  bulk: number
}

const PALETTES: Record<ZombieVariant, VariantPalette> = {
  worker: {
    skin: 0x8e9d84,
    skinShadow: 0x5c6957,
    clothMain: 0x3b4d5a,
    clothAlt: 0x5a6362,
    pants: 0x2c363e,
    accent: 0xb7994c,
    detail: 0x2a2f33,
    boot: 0x212426,
    hair: 0x242322,
    stain: 0x552927,
    bulk: 1.0,
  },
  hazmat: {
    skin: 0x839678,
    skinShadow: 0x54634e,
    clothMain: 0x5a6845,
    clothAlt: 0x7a835a,
    pants: 0x3e4733,
    accent: 0xa89b52,
    detail: 0x383d36,
    boot: 0x1e221e,
    hair: 0x2a2d24,
    stain: 0x4c2b26,
    bulk: 1.07,
  },
  guard: {
    skin: 0x97a190,
    skinShadow: 0x667062,
    clothMain: 0x454d56,
    clothAlt: 0x783e40,
    pants: 0x323841,
    accent: 0x8f504a,
    detail: 0x282d33,
    boot: 0x1e2226,
    hair: 0x242223,
    stain: 0x562426,
    bulk: 0.94,
  },
}

const rigid = (bone: number): SkinWeightFn => () => [bone, bone, 1, 0]

const torsoSkin: SkinWeightFn = (_x, y) => {
  if (y > 1.44) {
    const t = smoothstep(1.44, 1.54, y)
    return [ZOMBIE_BONES.CHEST, ZOMBIE_BONES.HEAD, 1 - t, t]
  }
  const t = smoothstep(0.95, 1.24, y)
  return [ZOMBIE_BONES.PELVIS, ZOMBIE_BONES.CHEST, 1 - t, t]
}

const makeArmSkin = (side: -1 | 1): SkinWeightFn => {
  const upper = side < 0 ? ZOMBIE_BONES.ARM_L : ZOMBIE_BONES.ARM_R
  const lower = side < 0 ? ZOMBIE_BONES.FOREARM_L : ZOMBIE_BONES.FOREARM_R
  return (_x, y) => {
    if (y > 1.38) {
      const t = smoothstep(1.38, 1.47, y)
      return [upper, ZOMBIE_BONES.CHEST, 1 - t * 0.45, t * 0.45]
    }
    const t = smoothstep(1.19, 1.07, y)
    return [upper, lower, 1 - t, t]
  }
}

const makeLegSkin = (side: -1 | 1): SkinWeightFn => {
  const thigh = side < 0 ? ZOMBIE_BONES.THIGH_L : ZOMBIE_BONES.THIGH_R
  const shin = side < 0 ? ZOMBIE_BONES.SHIN_L : ZOMBIE_BONES.SHIN_R
  return (_x, y) => {
    if (y > 0.83) {
      const t = smoothstep(0.83, 0.93, y)
      return [thigh, ZOMBIE_BONES.PELVIS, 1 - t * 0.65, t * 0.65]
    }
    const t = smoothstep(0.51, 0.39, y)
    return [thigh, shin, 1 - t, t]
  }
}

export function createZombieSkeleton(): ZombieRig {
  const pelvis = new Bone()
  pelvis.name = 'pelvis'
  pelvis.position.set(0, 0.90, 0)

  const chest = new Bone()
  chest.name = 'chest'
  chest.position.set(0, 0.24, 0.01)
  pelvis.add(chest)

  const head = new Bone()
  head.name = 'head'
  head.position.set(0, 0.36, 0.03)
  chest.add(head)

  const armL = new Bone()
  armL.name = 'armL'
  armL.position.set(-0.22, 0.27, 0.01)
  chest.add(armL)

  const forearmL = new Bone()
  forearmL.name = 'forearmL'
  forearmL.position.set(0, -0.28, 0)
  armL.add(forearmL)

  const armR = new Bone()
  armR.name = 'armR'
  armR.position.set(0.22, 0.27, 0.01)
  chest.add(armR)

  const forearmR = new Bone()
  forearmR.name = 'forearmR'
  forearmR.position.set(0, -0.28, 0)
  armR.add(forearmR)

  const thighL = new Bone()
  thighL.name = 'thighL'
  thighL.position.set(-0.105, -0.02, 0)
  pelvis.add(thighL)

  const shinL = new Bone()
  shinL.name = 'shinL'
  shinL.position.set(0, -0.43, 0)
  thighL.add(shinL)

  const thighR = new Bone()
  thighR.name = 'thighR'
  thighR.position.set(0.105, -0.02, 0)
  pelvis.add(thighR)

  const shinR = new Bone()
  shinR.name = 'shinR'
  shinR.position.set(0, -0.43, 0)
  thighR.add(shinR)

  const bones = [
    pelvis,
    chest,
    head,
    armL,
    forearmL,
    armR,
    forearmR,
    thighL,
    shinL,
    thighR,
    shinR,
  ]
  pelvis.updateMatrixWorld(true)
  const skeleton = new Skeleton(bones)
  return {
    skeleton,
    bones,
    pelvis,
    chest,
    head,
    armL,
    forearmL,
    armR,
    forearmR,
    thighL,
    shinL,
    thighR,
    shinR,
  }
}

export function buildZombieGeometry(variant: ZombieVariant): BufferGeometry {
  const pal = PALETTES[variant]
  const b = pal.bulk
  const builder = new SkinnedBuilder((x, y, _z, _nx, ny) => {
    const heightAo = 0.78 + 0.28 * smoothstep(0.0, 1.72, y)
    const armpitAo = y > 1.24 && y < 1.44 && Math.abs(x) > 0.14 && Math.abs(x) < 0.24 ? 0.88 : 1.0
    const crownBoost = y > 1.56 && ny > 0.3 ? 1.08 : 1.0
    const normalShade = 0.90 + 0.15 * Math.max(-0.5, Math.min(1, ny))
    return heightAo * armpitAo * crownBoost * normalShade
  })

  // 1. Pelvis y torso encorvado organico (loft continuo pelvis -> pecho -> cuello)
  builder.loft(
    pal.clothMain,
    [
      [0.84, 0.145 * b, 0.102 * b, 0, -0.004],
      [0.93, 0.175 * b, 0.122 * b, 0, 0.0],
      [1.06, 0.158 * b, 0.114 * b, 0, 0.008],
      [1.22, 0.198 * b, 0.136 * b, 0, 0.016],
      [1.38, 0.228 * b, 0.144 * b, 0, 0.014],
      [1.46, 0.172 * b, 0.116 * b, 0, 0.022],
    ],
    torsoSkin,
    10,
  )

  // Cuello hundido y adelantado (piel necrotica)
  builder.loft(
    pal.skinShadow,
    [
      [1.43, 0.084, 0.082, 0, 0.02],
      [1.50, 0.072, 0.074, 0, 0.036],
      [1.56, 0.064, 0.068, 0, 0.044],
    ],
    torsoSkin,
    8,
  )

  // Cinturon / cadera y detalle asimetrico de torso
  builder.loft(
    pal.detail,
    [
      [0.90, 0.180 * b, 0.128 * b, 0, 0.0],
      [0.95, 0.178 * b, 0.126 * b, 0, 0.002],
    ],
    rigid(ZOMBIE_BONES.PELVIS),
    10,
  )

  // Joroba / omoplatos elevados para silueta cenital inequivoca de zombi
  builder.oval(pal.clothMain, -0.065 * b, 1.37, -0.095 * b, 0.115 * b, 0.105, 0.085, rigid(ZOMBIE_BONES.CHEST), 0.25, 0.18, 0.96)
  builder.oval(pal.clothMain, 0.072 * b, 1.35, -0.092 * b, 0.11 * b, 0.095, 0.082, rigid(ZOMBIE_BONES.CHEST), 0.22, -0.15, 0.96)
  // Mancha / desgarro frontal en el pecho
  builder.box(pal.stain, 0.03, 1.24, 0.128 * b, 0.14, 0.16, 0.03, 0, rigid(ZOMBIE_BONES.CHEST), -0.08, 0, 0.12, 0.88)

  // Detalles distintivos por variante (muy legibles desde 65-73 grados)
  if (variant === 'worker') {
    // Tirante y banda reflectante gastada/rota ceñida sobre el mono industrial
    builder.box(pal.accent, -0.095, 1.33, 0.014, 0.062, 0.21, 0.242, 0, rigid(ZOMBIE_BONES.CHEST), 0.04, 0, 0.06)
    builder.box(pal.accent, 0.095, 1.31, -0.004, 0.052, 0.17, 0.228, 0, rigid(ZOMBIE_BONES.CHEST), 0.08, 0, -0.10, 0.88)
    // Hombro derecho rasgado dejando piel expuesta
    builder.oval(pal.skin, 0.195, 1.40, 0.02, 0.075, 0.065, 0.072, makeArmSkin(1), 0, -0.2)
    // Resto de faja en la espalda
    builder.box(pal.clothAlt, 0, 1.15, -0.115, 0.28, 0.075, 0.04, 0, torsoSkin)
  } else if (variant === 'hazmat') {
    // Cuello/capucha caida alrededor de los hombros (silueta ancha inequivoca)
    builder.loft(
      pal.clothAlt,
      [
        [1.37, 0.235, 0.175, 0, -0.02],
        [1.45, 0.205, 0.165, 0, -0.035],
        [1.50, 0.145, 0.125, 0, -0.02],
      ],
      rigid(ZOMBIE_BONES.CHEST),
      10,
    )
    // Bombona/filtro dorsal roto ladeado sobre espalda
    builder.box(pal.detail, -0.09, 1.24, -0.175, 0.14, 0.26, 0.11, 0.03, rigid(ZOMBIE_BONES.CHEST), 0.16, 0.08, 0.24)
    builder.box(pal.accent, -0.09, 1.32, -0.225, 0.125, 0.055, 0.032, 0, rigid(ZOMBIE_BONES.CHEST), 0.16, 0.08, 0.24)
    // Banda quimica en pecho
    builder.box(pal.accent, 0, 1.28, 0.135, 0.28, 0.058, 0.028, 0, rigid(ZOMBIE_BONES.CHEST), -0.06)
  } else {
    // Guard: chaleco abierto sobre camisa granate desgarrada + hombrera suelta
    builder.box(pal.clothAlt, 0, 1.27, 0.11, 0.22, 0.24, 0.062, 0, rigid(ZOMBIE_BONES.CHEST))
    builder.box(pal.detail, -0.12, 1.27, 0.035, 0.105, 0.28, 0.215, 0.022, rigid(ZOMBIE_BONES.CHEST), 0, 0, 0.06)
    builder.box(pal.detail, 0.115, 1.26, 0.02, 0.105, 0.26, 0.205, 0.022, rigid(ZOMBIE_BONES.CHEST), 0, 0, -0.08)
    // Hombrera tactica desplazada en hombro izquierdo
    builder.box(pal.clothMain, -0.22, 1.40, 0.01, 0.105, 0.11, 0.15, 0.024, makeArmSkin(-1), 0, 0, -0.26)
  }

  // 2. Cabeza estilizada (craneo + mandibula caida + cuencas oculares oscuras)
  const headSkin = rigid(ZOMBIE_BONES.HEAD)
  builder.loft(
    pal.skin,
    [
      [1.52, 0.068, 0.082, 0, 0.062], // menton / mandibula adelantada
      [1.57, 0.095, 0.112, 0, 0.056], // mejillas
      [1.64, 0.108, 0.122, 0, 0.046], // frente
      [1.71, 0.102, 0.114, 0, 0.036], // coronilla baja
      [1.76, 0.074, 0.082, 0, 0.032], // coronilla
      [1.785, 0.036, 0.040, 0, 0.030],
    ],
    headSkin,
    10,
  )
  // Cuencas oculares hundidas y arco supraciliar (geometria ligera para detalles pequeños)
  builder.box(pal.skinShadow, 0, 1.665, 0.145, 0.155, 0.032, 0.042, 0, headSkin, 0.15, 0, 0, 0.85)
  builder.box(0x1f2520, -0.042, 1.638, 0.152, 0.044, 0.032, 0.026, 0, headSkin, 0, 0, 0, 0.65)
  builder.box(0x1f2520, 0.042, 1.638, 0.152, 0.044, 0.032, 0.026, 0, headSkin, 0, 0, 0, 0.65)
  // Boca oscura entreabierta
  builder.box(0x2a1a1a, 0, 1.562, 0.146, 0.068, 0.032, 0.028, 0, headSkin, 0.1, 0, 0, 0.65)

  // Detalle superior de cabeza por variante (mechones / restos de casco / vendas)
  if (variant === 'worker') {
    builder.oval(pal.hair, -0.015, 1.735, 0.015, 0.095, 0.055, 0.105, headSkin, -0.18, 0.12, 0.85)
    builder.box(pal.accent, 0.032, 1.745, 0.02, 0.125, 0.055, 0.145, 0.022, headSkin, -0.12, 0.15, -0.22, 0.92)
  } else if (variant === 'hazmat') {
    builder.oval(pal.hair, 0, 1.725, 0.018, 0.098, 0.058, 0.106, headSkin, -0.1, 0, 0.85)
    builder.box(pal.detail, -0.06, 1.57, 0.125, 0.068, 0.065, 0.072, 0.016, headSkin, 0.1, -0.35, 0.2)
  } else {
    builder.oval(pal.hair, 0.01, 1.73, 0.015, 0.102, 0.058, 0.108, headSkin, -0.15, -0.1, 0.8)
    builder.box(0x9a9788, 0, 1.69, 0.042, 0.195, 0.044, 0.185, 0, headSkin, -0.08, 0, 0.14, 0.94)
  }

  // 3. Brazos largos y garras (izquierdo y derecho)
  for (const side of [-1, 1] as const) {
    const armSkin = makeArmSkin(side)
    const forearmBone = side < 0 ? ZOMBIE_BONES.FOREARM_L : ZOMBIE_BONES.FOREARM_R
    const handSkin = rigid(forearmBone)
    const sx = side * 0.22 * (0.96 + 0.04 * b)
    const sleeveColor = variant === 'worker' && side > 0 ? pal.skin : pal.clothMain
    const forearmColor = variant === 'hazmat' ? pal.clothAlt : pal.skin

    // Brazo superior (manga)
    builder.loft(
      sleeveColor,
      [
        [1.14, 0.052 * b, 0.054 * b, sx, 0.01],
        [1.24, 0.066 * b, 0.068 * b, sx, 0.01],
        [1.36, 0.074 * b, 0.076 * b, sx, 0.01],
        [1.43, 0.056 * b, 0.060 * b, sx * 0.92, 0.01],
      ],
      armSkin,
      8,
    )

    // Antebrazo alargado (aspecto huesudo/desgastado)
    builder.loft(
      forearmColor,
      [
        [0.86, 0.038, 0.040, sx, 0.014],
        [0.98, 0.048, 0.050, sx, 0.012],
        [1.11, 0.055, 0.057, sx, 0.010],
        [1.16, 0.050, 0.052, sx, 0.010],
      ],
      armSkin,
      8,
    )

    // Manga rota / puño
    builder.box(pal.clothAlt, sx, 1.13, 0.01, 0.112, 0.042, 0.112, 0, armSkin, 0, 0, side * 0.14)

    // Palma y dedos en garra curvados hacia delante (+Z)
    const handColor = variant === 'hazmat' ? pal.detail : pal.skin
    builder.box(handColor, sx, 0.825, 0.022, 0.068, 0.088, 0.052, 0, handSkin, 0.22, 0, -side * 0.08)
    builder.box(handColor, sx - side * 0.018, 0.768, 0.044, 0.024, 0.078, 0.026, 0, handSkin, 0.45, 0, -side * 0.12)
    builder.box(handColor, sx + side * 0.016, 0.765, 0.046, 0.026, 0.082, 0.026, 0, handSkin, 0.48, 0, side * 0.06)
    builder.box(pal.skinShadow, sx - side * 0.036, 0.802, 0.045, 0.022, 0.052, 0.024, 0, handSkin, 0.35, 0, -side * 0.35)
  }

  // 4. Piernas y botas (izquierda y derecha)
  for (const side of [-1, 1] as const) {
    const legSkin = makeLegSkin(side)
    const shinBone = side < 0 ? ZOMBIE_BONES.SHIN_L : ZOMBIE_BONES.SHIN_R
    const lx = side * 0.105

    // Muslo + rodilla
    builder.loft(
      pal.pants,
      [
        [0.44, 0.064 * b, 0.068 * b, lx, 0],
        [0.62, 0.084 * b, 0.088 * b, lx, 0],
        [0.80, 0.094 * b, 0.098 * b, lx, 0],
        [0.90, 0.074 * b, 0.080 * b, lx, 0],
      ],
      legSkin,
      8,
    )

    // Pantorrilla
    builder.loft(
      pal.pants,
      [
        [0.11, 0.050, 0.054, lx, 0],
        [0.28, 0.062, 0.066, lx, -0.004],
        [0.43, 0.066, 0.070, lx, 0.002],
        [0.47, 0.060, 0.064, lx, 0.002],
      ],
      legSkin,
      8,
    )

    // Rodillera / desgarro asimetrico
    if (side < 0 || variant === 'guard') {
      builder.box(pal.detail, lx, 0.45, 0.056, 0.108, 0.105, 0.050, 0, legSkin, -0.12)
    }

    // Bota con suela y puntera apoyada exactamente en y = 0
    const bootSkin = rigid(shinBone)
    builder.box(pal.boot, lx, 0.022, 0.044, 0.132, 0.044, 0.272, 0, bootSkin)
    builder.box(pal.detail, lx, 0.068, 0.024, 0.122, 0.084, 0.228, 0.018, bootSkin)
    builder.box(pal.boot, lx, 0.118, -0.015, 0.116, 0.072, 0.128, 0, bootSkin)
  }

  return builder.build()
}
