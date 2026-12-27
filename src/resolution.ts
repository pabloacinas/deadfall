// Keep the CSS viewport and input coordinates independent of GPU workload.
export function pixelRatio(width: number, height: number, density: number, scale: number) {
  return Math.min(density, 1.5, Math.sqrt(1920 * 1080 / (width * height))) * scale
}

export function createResolutionControl() {
  const scales = [1, 0.88, 0.76, 0.67]
  let index = 0, seconds = 0, frames = 0, slow = 0, fast = 0
  let recovery = 10
  return {
    get scale() { return scales[index] },
    observe(dt: number) {
      // Ignore background pauses, startup and isolated long frames.
      if (dt <= 0 || dt > 0.25) {
        seconds = frames = slow = fast = 0
        return false
      }
      seconds += dt
      frames++
      if (seconds < 1) return false
      const fps = frames / seconds
      seconds = frames = 0
      slow = fps < 52 ? slow + 1 : 0
      fast = fps >= 58 ? fast + 1 : 0
      if (slow >= 2 && index < scales.length - 1) {
        index++
      } else if (fast >= recovery && index > 0) {
        index--
        // Back off after each upward probe to avoid repeated resizing.
        recovery = Math.min(120, recovery * 2)
      } else return false
      slow = fast = 0
      return true
    },
  }
}
