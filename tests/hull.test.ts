import { describe, test, expect } from 'bun:test'
import { hullFromImage } from '../src/hull.js'

function makeImageData(
  width: number,
  height: number,
  pixels: Array<{ x: number; y: number; alpha: number }>,
): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)

  for (const pixel of pixels) {
    const index = (pixel.y * width + pixel.x) * 4
    data[index + 3] = pixel.alpha
  }

  return { width, height, data, colorSpace: 'srgb' } as ImageData
}

describe('hullFromImage', () => {
  test('returns an empty polygon when no pixels pass the threshold', () => {
    const hull = hullFromImage(makeImageData(4, 4, []))

    expect(hull).toEqual({
      type: 'polygon',
      width: 4,
      height: 4,
      points: [],
    })
  })

  test('builds a hull from edge pixels and normalizes the points', () => {
    const hull = hullFromImage(
      makeImageData(4, 4, [
        { x: 1, y: 1, alpha: 255 },
        { x: 2, y: 1, alpha: 255 },
        { x: 1, y: 2, alpha: 255 },
        { x: 2, y: 2, alpha: 255 },
      ]),
    )

    expect(hull.type).toBe('polygon')
    expect(hull.width).toBe(4)
    expect(hull.height).toBe(4)
    expect(hull.points.length).toBe(4)
    expect(hull.points.every(point => point.x >= 0 && point.x <= 1)).toBe(true)
    expect(hull.points.every(point => point.y >= 0 && point.y <= 1)).toBe(true)
  })

  test('respects the alpha threshold', () => {
    const hull = hullFromImage(
      makeImageData(3, 3, [
        { x: 1, y: 1, alpha: 31 },
        { x: 1, y: 2, alpha: 64 },
      ]),
      32,
    )

    expect(hull.points.length).toBe(1)
  })
})
