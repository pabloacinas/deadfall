import { expect, test } from 'vitest'
import { createResolutionControl, pixelRatio } from './resolution'

test('limits high-density buffers without reducing a 720p viewport', () => {
  expect(pixelRatio(1936,1080,1,1)).toBe(1)
  expect(pixelRatio(1936,1080,2,1)).toBe(1)
  expect(pixelRatio(1280,720,1,1)).toBe(1)
  expect(pixelRatio(3840,2160,2,1)).toBe(0.5)
  expect(pixelRatio(1920,1080,2,0.76)).toBe(0.76)
})

test('ignores pauses, reduces on sustained overload and recovers gradually', () => {
  const quality = createResolutionControl()
  function run(fps: number, seconds: number) {
    for (let i=0; i<fps*seconds; i++) quality.observe(1/fps)
  }
  run(30,1)
  quality.observe(2)
  run(60,2)
  expect(quality.scale).toBe(1)
  run(30,3)
  expect(quality.scale).toBe(0.88)
  run(30,10)
  expect(quality.scale).toBe(0.67)
  run(55,20)
  expect(quality.scale).toBe(0.67)
  run(60,11)
  expect(quality.scale).toBe(0.76)
})

test('reacts once to recurring missed frames even when average FPS exceeds 52', () => {
  const quality = createResolutionControl()
  for (let frame=1; frame<=600; frame++) quality.observe(frame % 14 === 0 ? 2/60 : 1/60)
  expect(quality.scale).toBe(0.88)
})
