// Keep the CSS viewport and input coordinates independent of GPU workload.
export function pixelRatio(width: number, height: number, density: number, scale: number) {
  const limit = Math.sqrt(1920 * 1080 / (width * height))
  // Evitar reescalar todo el lienzo por unos pocos píxeles de margen.
  if (limit >= 0.98 && limit < 1) return Math.min(density, 1) * scale
  return Math.min(density, 1.5, limit) * scale
}

export function createResolutionControl() {
  const scales = [1, 0.88, 0.76, 0.67]
  let index = 0, seconds = 0, frames = 0, late = 0, slow = 0, fast = 0
  let recovery = 10
  return {
    get scale() { return scales[index] },
    observe(dt: number) {
      // Ignore background pauses, startup and isolated long frames.
      if (dt <= 0 || dt > 0.25) {
        seconds = frames = late = slow = fast = 0
        return false
      }
      seconds += dt
      if (dt > 0.025) late++
      frames++
      if (seconds < 1) return false
      const fps = frames / seconds
      // Try one step for recurring missed refreshes. Do not keep
      // sacrificing detail if they persist at otherwise playable rates.
      const stuttering = late / frames > 0.05
      seconds = frames = late = 0
      slow = fps < 52 || (index === 0 && stuttering) ? slow + 1 : 0
      fast = fps >= 58 && !stuttering ? fast + 1 : 0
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
