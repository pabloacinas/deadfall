import {
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from 'three'
import type { Operator } from '../contracts'
import type { Stage, Weapon } from '../combat-contracts'
import { StaticMeshBuilder } from './geometry'

const UPPER_ARM_LEN = 0.263
const FOREARM_LEN = 0.286

export interface WeaponRig {
  update(
    dt: number,
    weapon: Weapon,
    reloadRemaining: number,
    stage: Stage,
  ): void
  triggerShot(weapon: Weapon): void
  triggerSwitch(): void
  getMuzzleWorldPosition(out: Vector3): Vector3
  getEjectWorldPosition(out: Vector3): Vector3
  getMuzzleWorldDirection(out: Vector3): Vector3
  reset(): void
  readonly weaponTriangles: { pistol: number; rifle: number }
}

function buildPistolMesh(material: MeshStandardMaterial): Mesh {
  const b = new StaticMeshBuilder()
  // Empuñadura inclinada (origen cerca del centro de agarre de la mano derecha)
  b.box(0x23292d, 0, -0.028, -0.008, 0.044, 0.132, 0.068, 0.011, 0.22)
  // Base cargador
  b.box(0x1a1e22, 0, -0.095, -0.022, 0.046, 0.022, 0.072, 0.006, 0.22)
  // Armazon inferior y guardamonte
  b.box(0x282f34, 0, 0.042, 0.088, 0.046, 0.040, 0.228, 0.008)
  b.box(0x1e2428, 0, 0.004, 0.078, 0.026, 0.044, 0.078, 0.006)
  // Corredera superior en acero cepillado oscuro (silueta limpia desde arriba)
  b.box(0x465159, 0, 0.076, 0.098, 0.050, 0.050, 0.268, 0.009)
  // Ventana de expulsion y estrias
  b.box(0x2c3338, 0.016, 0.088, 0.068, 0.022, 0.024, 0.064, 0.004)
  // Cañon saliente + linterna tactica compacta debajo
  b.box(0x1f2528, 0, 0.076, 0.244, 0.028, 0.028, 0.052, 0.006)
  b.box(0x323a3f, 0, 0.024, 0.174, 0.036, 0.032, 0.076, 0.007)
  // Miras con punto crema/ambar sutil para lectura cenital
  b.box(0x1f2427, 0, 0.104, -0.020, 0.036, 0.018, 0.022, 0.004)
  b.box(0xe7c178, 0, 0.105, 0.214, 0.014, 0.018, 0.018, 0.003)

  const mesh = new Mesh(b.build(), material)
  mesh.name = 'Weapon:Pistol'
  mesh.castShadow = true
  return mesh
}

function buildRifleMesh(material: MeshStandardMaterial): Mesh {
  const b = new StaticMeshBuilder()
  // Pistolete (origen en el agarre de mano derecha)
  b.box(0x23292d, 0, -0.038, -0.005, 0.046, 0.145, 0.068, 0.012, 0.26)
  // Cajon de mecanismos inferior y superior
  b.box(0x2c3439, 0, 0.044, 0.068, 0.064, 0.084, 0.256, 0.012)
  b.box(0x3f4950, 0, 0.084, 0.072, 0.060, 0.044, 0.268, 0.010)
  // Guardamonte y cargador curvo bien reconocible
  b.box(0x1d2327, 0, -0.004, 0.074, 0.032, 0.042, 0.074, 0.006)
  b.box(0x252c30, 0, -0.064, 0.132, 0.040, 0.155, 0.078, 0.010, -0.22)
  b.box(0x4a534c, 0, -0.125, 0.148, 0.044, 0.032, 0.082, 0.007, -0.22)
  // Culata tactica apoyada hacia el hombro derecho
  b.box(0x353e42, 0.006, 0.058, -0.145, 0.046, 0.054, 0.185, 0.010)
  b.box(0x23292c, 0.010, 0.036, -0.236, 0.052, 0.138, 0.074, 0.014)
  b.box(0x525c53, 0.008, 0.078, -0.178, 0.052, 0.036, 0.112, 0.008)
  // Guardamanos ventilado en tono oliva-gris para alto contraste cenital
  b.box(0x586359, 0, 0.058, 0.312, 0.066, 0.072, 0.275, 0.014)
  b.box(0x2c3338, 0, 0.094, 0.312, 0.038, 0.020, 0.265, 0.005)
  // Empuñadura angular delantera
  b.box(0x23292c, 0, 0.010, 0.285, 0.042, 0.042, 0.095, 0.009, 0.25)
  // Cañon largo + bloque de gases + bocacha apagallamas
  b.box(0x262d31, 0, 0.062, 0.525, 0.030, 0.030, 0.195, 0.007)
  b.box(0x1b2023, 0, 0.062, 0.632, 0.040, 0.040, 0.064, 0.008)
  // Optica holografica superior con linea ambar sutil
  b.box(0x21272b, 0, 0.122, 0.088, 0.056, 0.056, 0.105, 0.010)
  b.box(0x6d7d7c, 0, 0.124, 0.136, 0.038, 0.034, 0.014, 0.004)
  b.box(0xe7a94c, 0, 0.146, 0.086, 0.038, 0.010, 0.068, 0.003)

  const mesh = new Mesh(b.build(), material)
  mesh.name = 'Weapon:Rifle'
  mesh.castShadow = true
  return mesh
}

export function createWeaponRig(operator: Operator): WeaponRig {
  const jacket = operator.root.getObjectByName('Jacket and field pack') ?? operator.root
  const leftShoulder = operator.root.getObjectByName('Left upper arm')
  const leftElbow = operator.root.getObjectByName('Left forearm')
  const rightShoulder = operator.root.getObjectByName('Right upper arm')
  const rightElbow = operator.root.getObjectByName('Right forearm')

  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.34,
  })

  const mount = new Group()
  mount.name = 'CombatView:WeaponMount'
  jacket.add(mount)

  const pistol = buildPistolMesh(material)
  const rifle = buildRifleMesh(material)
  mount.add(pistol)
  mount.add(rifle)
  rifle.visible = false

  const pistolMuzzle = new Object3D()
  pistolMuzzle.position.set(0, 0.076, 0.275)
  pistol.add(pistolMuzzle)

  const pistolEject = new Object3D()
  pistolEject.position.set(0.032, 0.088, 0.068)
  pistol.add(pistolEject)

  const rifleMuzzle = new Object3D()
  rifleMuzzle.position.set(0, 0.062, 0.675)
  rifle.add(rifleMuzzle)

  const rifleEject = new Object3D()
  rifleEject.position.set(0.042, 0.078, 0.095)
  rifle.add(rifleEject)

  const weaponTriangles = {
    pistol: Math.round(pistol.geometry.getAttribute('position').count / 3),
    rifle: Math.round(rifle.geometry.getAttribute('position').count / 3),
  }

  let currentWeapon: Weapon = 'pistol'
  let recoil = 0
  let switchTimer = 0
  let reloadPhase = 0
  let wasReloading = false
  let reloadDurationEst = 1.4

  // Temporales pre-asignados para IK sin allocaciones
  const shoulderPos = new Vector3()
  const targetPos = new Vector3()
  const elbowPos = new Vector3()
  const toTarget = new Vector3()
  const poleVec = new Vector3()
  const bendDir = new Vector3()
  const segDir = new Vector3()
  const xAxis = new Vector3()
  const yAxis = new Vector3()
  const zAxis = new Vector3()
  const rotMat = new Matrix4()
  const qUpper = new Quaternion()
  const qLower = new Quaternion()
  const qInvUpper = new Quaternion()
  const rightHandTarget = new Vector3()
  const leftHandTarget = new Vector3()
  const tempMuzzleA = new Vector3()
  const tempMuzzleB = new Vector3()

  function orientSegment(dir: Vector3, hintZ: Vector3, outQuat: Quaternion): void {
    // En operator-model.ts: -Y apunta a lo largo del hueso y +Z hacia delante/pulgar
    yAxis.copy(dir).negate().normalize()
    xAxis.crossVectors(yAxis, hintZ)
    if (xAxis.lengthSq() < 1e-6) {
      xAxis.set(1, 0, 0)
    } else {
      xAxis.normalize()
    }
    zAxis.crossVectors(xAxis, yAxis).normalize()
    rotMat.makeBasis(xAxis, yAxis, zAxis)
    outQuat.setFromRotationMatrix(rotMat)
  }

  function solveArmIK(
    shoulder: Object3D | undefined,
    elbow: Object3D | undefined,
    side: -1 | 1,
    handTarget: Vector3,
    poleX: number,
    poleY: number,
    poleZ: number,
  ): void {
    if (!shoulder || !elbow) return
    shoulderPos.copy(shoulder.position)
    toTarget.subVectors(handTarget, shoulderPos)
    const rawDist = toTarget.length()
    const maxReach = UPPER_ARM_LEN + FOREARM_LEN - 0.004
    const minReach = Math.abs(UPPER_ARM_LEN - FOREARM_LEN) + 0.02
    const dist = Math.max(minReach, Math.min(maxReach, rawDist))
    if (rawDist < 1e-5) return
    toTarget.divideScalar(rawDist)
    targetPos.copy(shoulderPos).addScaledVector(toTarget, dist)

    // Ley de cosenos para ubicar el codo hacia el polo natural (abajo y afuera)
    const along = (dist * dist + UPPER_ARM_LEN * UPPER_ARM_LEN - FOREARM_LEN * FOREARM_LEN) / (2 * dist)
    const rise = Math.sqrt(Math.max(0, UPPER_ARM_LEN * UPPER_ARM_LEN - along * along))

    poleVec.set(poleX * side, poleY, poleZ)
    bendDir.copy(poleVec).addScaledVector(toTarget, -poleVec.dot(toTarget))
    if (bendDir.lengthSq() < 1e-6) bendDir.set(side, -1, 0)
    bendDir.normalize()

    elbowPos.copy(shoulderPos).addScaledVector(toTarget, along).addScaledVector(bendDir, rise)

    // Brazo superior: hombro -> codo
    segDir.subVectors(elbowPos, shoulderPos).normalize()
    // Hint de frente: apunta hacia la direccion del antebrazo para que la flexura del codo sea natural
    poleVec.subVectors(targetPos, elbowPos).normalize()
    orientSegment(segDir, poleVec, qUpper)
    shoulder.quaternion.copy(qUpper)

    // Antebrazo: codo -> mano (con hint arriba para mantener el pulgar/arma vertical)
    segDir.subVectors(targetPos, elbowPos).normalize()
    poleVec.set(-side * 0.22, 1, 0.1).normalize()
    orientSegment(segDir, poleVec, qLower)
    qInvUpper.copy(qUpper).invert()
    elbow.quaternion.copy(qInvUpper).multiply(qLower)
  }

  function update(dt: number, weapon: Weapon, reloadRemaining: number, stage: Stage): void {
    if (weapon !== currentWeapon) {
      currentWeapon = weapon
      switchTimer = 0.18
    }
    pistol.visible = currentWeapon === 'pistol'
    rifle.visible = currentWeapon === 'rifle'

    recoil = Math.max(0, recoil - dt * (currentWeapon === 'rifle' ? 8.5 : 6.2))
    switchTimer = Math.max(0, switchTimer - dt)

    const isReloading = reloadRemaining > 0.01
    if (isReloading) {
      if (!wasReloading) {
        reloadDurationEst = Math.max(0.6, reloadRemaining)
      }
      reloadPhase = Math.max(0, Math.min(1, 1 - reloadRemaining / reloadDurationEst))
    } else {
      reloadPhase = 0
    }
    wasReloading = isReloading

    const switchDip = Math.sin((switchTimer / 0.18) * Math.PI) * (switchTimer > 0 ? 1 : 0)
    const lostTilt = stage === 'lost' ? 1 : 0
    const reloadArc = isReloading ? Math.sin(reloadPhase * Math.PI) : 0

    // Compensar parcialmente inclinaciones del torso del operador para apuntado firme hacia +Z
    const compYaw = -jacket.rotation.y * 0.72
    const compPitch = -jacket.rotation.x * 0.55

    if (currentWeapon === 'pistol') {
      const kickZ = recoil * 0.048
      const kickPitch = -recoil * 0.26
      mount.position.set(
        0.048 - reloadArc * 0.02,
        0.348 + reloadArc * 0.03 - switchDip * 0.09 - lostTilt * 0.14,
        0.435 - kickZ - switchDip * 0.06 - lostTilt * 0.09,
      )
      mount.rotation.set(
        compPitch + kickPitch - reloadArc * 0.24 + switchDip * 0.42 + lostTilt * 0.65,
        compYaw - reloadArc * 0.25,
        -reloadArc * 0.48,
      )

      // Mano derecha en empuñadura, mano izquierda envolviendo en agarre tactico a dos manos
      rightHandTarget.set(0.012, -0.024, -0.010).applyEuler(mount.rotation).add(mount.position)
      if (isReloading) {
        // La mano izquierda baja al cinturon a buscar cargador y vuelve a insertarlo
        const dip = Math.sin(reloadPhase * Math.PI)
        leftHandTarget.set(-0.085 * dip + 0.0, 0.34 - 0.24 * dip, 0.41 - 0.18 * dip)
      } else {
        leftHandTarget.set(-0.026, -0.032, -0.002).applyEuler(mount.rotation).add(mount.position)
      }

      solveArmIK(rightShoulder, rightElbow, 1, rightHandTarget, 0.55, -0.78, -0.22)
      solveArmIK(leftShoulder, leftElbow, -1, leftHandTarget, 0.62, -0.74, -0.20)
    } else {
      const kickZ = recoil * 0.038
      const kickPitch = -recoil * 0.13
      mount.position.set(
        0.112 - reloadArc * 0.03,
        0.312 + reloadArc * 0.035 - switchDip * 0.09 - lostTilt * 0.14,
        0.255 - kickZ - switchDip * 0.05 - lostTilt * 0.06,
      )
      mount.rotation.set(
        compPitch + kickPitch - reloadArc * 0.22 + switchDip * 0.45 + lostTilt * 0.58,
        compYaw - 0.05 - reloadArc * 0.32,
        -reloadArc * 0.42,
      )

      // Mano derecha en el pistolete, mano izquierda adelantada en el guardamanos
      rightHandTarget.set(0.008, -0.038, -0.006).applyEuler(mount.rotation).add(mount.position)
      if (isReloading) {
        const dip = Math.sin(reloadPhase * Math.PI)
        leftHandTarget.set(-0.02, -0.08 - 0.16 * dip, 0.13 - 0.06 * dip)
          .applyEuler(mount.rotation)
          .add(mount.position)
      } else {
        leftHandTarget.set(-0.032, 0.028, 0.205).applyEuler(mount.rotation).add(mount.position)
      }

      solveArmIK(rightShoulder, rightElbow, 1, rightHandTarget, 0.65, -0.75, -0.35)
      solveArmIK(leftShoulder, leftElbow, -1, leftHandTarget, 0.48, -0.82, -0.15)
    }

    // Actualizar matrices mundiales para lectura precisa de boca de cañon en el mismo frame
    operator.root.updateMatrixWorld(true)
  }

  function triggerShot(weapon: Weapon): void {
    recoil = Math.min(1, recoil + (weapon === 'rifle' ? 0.55 : 0.85))
  }

  function triggerSwitch(): void {
    switchTimer = 0.18
  }

  function getMuzzleWorldPosition(out: Vector3): Vector3 {
    const anchor = currentWeapon === 'rifle' ? rifleMuzzle : pistolMuzzle
    return anchor.getWorldPosition(out)
  }

  function getEjectWorldPosition(out: Vector3): Vector3 {
    const anchor = currentWeapon === 'rifle' ? rifleEject : pistolEject
    return anchor.getWorldPosition(out)
  }

  function getMuzzleWorldDirection(out: Vector3): Vector3 {
    const base = currentWeapon === 'rifle' ? rifle : pistol
    const muzzle = currentWeapon === 'rifle' ? rifleMuzzle : pistolMuzzle
    base.getWorldPosition(tempMuzzleA)
    muzzle.getWorldPosition(tempMuzzleB)
    out.subVectors(tempMuzzleB, tempMuzzleA)
    out.y = 0
    if (out.lengthSq() < 1e-6) return out.set(0, 0, 1)
    return out.normalize()
  }

  function reset(): void {
    recoil = 0
    switchTimer = 0
    reloadPhase = 0
    wasReloading = false
  }

  return {
    update,
    triggerShot,
    triggerSwitch,
    getMuzzleWorldPosition,
    getEjectWorldPosition,
    getMuzzleWorldDirection,
    reset,
    weaponTriangles,
  }
}
