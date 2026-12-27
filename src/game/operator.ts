import { Vector3 } from 'three'
import type { Operator, Pose } from '../contracts'
import { buildOperatorRig } from './operator-model'
import { RUN_SPEED } from './simulation'

const REST_HIP = 0.945
const THIGH = 0.425
const SHIN = 0.447
const ANKLE = 0.105
const STRIDE = 0.68
const STRIDE_PERIOD_DISTANCE = 2.0
const STANCE_FRACTION = STRIDE / STRIDE_PERIOD_DISTANCE
const TAU = Math.PI * 2

export async function createOperator(): Promise<Operator> {
  const { root, jacket, helmet, arms, legs } = buildOperatorRig()
  const down = new Vector3(0, -1, 0)
  const hip = new Vector3(), knee = new Vector3(), ankle = new Vector3()
  const axis = new Vector3(), bend = new Vector3(), segment = new Vector3()
  let previousX = 0, previousZ = 0
  let initialized = false
  let travelYaw = 0
  let locomotion = 0, phase = 0, idle = 0

  function update(dt: number, pose: Pose) {
    root.position.set(pose.x, 0, pose.z)
    root.rotation.y = pose.yaw

    const dx = pose.x - previousX, dz = pose.z - previousZ
    const headingWeight = 1 - Math.exp(-18 * dt)
    if (!initialized) travelYaw = pose.yaw
    else if (dx * dx + dz * dz > 1e-8) {
      const turn = Math.atan2(dx, dz) - travelYaw
      travelYaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * headingWeight
    }
    initialized = true
    previousX = pose.x
    previousZ = pose.z

    const speed = Math.max(0, pose.speed)
    locomotion += (Math.min(1, speed / RUN_SPEED) - locomotion) * headingWeight
    phase = (phase + dt * speed / STRIDE_PERIOD_DISTANCE) % 1
    idle = (idle + dt * 1.65) % TAU

    const travelAngle = travelYaw - pose.yaw
    const forward = Math.cos(travelAngle), lateral = Math.sin(travelAngle)
    const breath = Math.sin(idle)
    const bounce = Math.cos(2 * phase * TAU)
    const hipHeight = REST_HIP + (1 - locomotion) * 0.0025 * breath -
      locomotion * (0.046 + 0.028 * bounce)
    const weightShift = Math.sin(phase * TAU) * 0.017 * locomotion

    jacket.position.set(weightShift, hipHeight, 0)
    jacket.rotation.set(0.13 * forward * locomotion, -weightShift * 6, -0.10 * lateral * locomotion)
    jacket.scale.y = 1 + breath * (1 - locomotion) * 0.003
    helmet.rotation.set(-jacket.rotation.x * 0.55 + breath * 0.022, -jacket.rotation.y * 0.52, -jacket.rotation.z * 0.6)

    for (const { side, shoulder, elbow } of arms) {
      const swing = side * Math.cos(phase * TAU) * locomotion
      shoulder.rotation.set(0.095 + swing * 0.53 * forward, 0, side * (0.12 + 0.07 * locomotion) - swing * 0.29 * lateral)
      elbow.rotation.set(-0.2 - locomotion * (0.54 + 0.17 * swing * forward), 0, -side * 0.09)
    }

    for (const { side, thigh, shin, foot } of legs) {
      const cycle = (phase + (side < 0 ? 0.5 : 0)) % 1
      const grounded = cycle < STANCE_FRACTION
      const swingTime = grounded ? 0 : (cycle - STANCE_FRACTION) / (1 - STANCE_FRACTION)
      const reach = grounded ? 0.5 - cycle / STANCE_FRACTION : -0.5 * Math.cos(Math.PI * swingTime)
      const shift = reach * STRIDE * locomotion
      const lift = Math.sin(Math.PI * swingTime) ** 2 * locomotion
      hip.set(side * 0.104 + weightShift, hipHeight, 0)
      ankle.set(side * (0.121 + 0.037 * locomotion) + lateral * shift,
        ANKLE + 0.224 * lift, 0.02 * side + forward * shift)

      // Solve two linked segments while keeping the knee facing the torso.
      axis.subVectors(ankle, hip)
      const length = Math.min(axis.length(), THIGH + SHIN - 0.0001)
      axis.normalize()
      ankle.copy(hip).addScaledVector(axis, length)
      bend.set(0, 0, 1).addScaledVector(axis, -axis.z).normalize()
      const along = (length * length + THIGH * THIGH - SHIN * SHIN) / (2 * length)
      const rise = Math.sqrt(Math.max(0, THIGH * THIGH - along * along))
      knee.copy(hip).addScaledVector(axis, along).addScaledVector(bend, rise)

      thigh.position.copy(hip)
      thigh.quaternion.setFromUnitVectors(down, segment.subVectors(knee, hip).normalize())
      shin.position.copy(knee)
      shin.quaternion.setFromUnitVectors(down, segment.subVectors(ankle, knee).normalize())
      foot.position.copy(ankle)
      foot.rotation.set(lift * 0.32 * forward, side * 0.07 + 0.24 * lateral * locomotion, 0)
    }
  }

  update(0, { x: 0, z: 0, yaw: 0, speed: 0 })
  initialized = false
  return { root, update }
}
