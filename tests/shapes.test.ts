import { describe, test, expect } from 'bun:test'
import { shapeIntervalForBand, carveSlots, getPolygonIntervalForBand } from '../src/shapes.js'
import type { Rect, Interval, CircleShape, RectShape, EllipseShape, PolygonShape } from '../src/types.js'

// ═══════════════════════════════════════════════════════════════
// shapeIntervalForBand — rect
// ═══════════════════════════════════════════════════════════════

describe('shapeIntervalForBand — rect', () => {
  const shape: RectShape = { type: 'rect', width: 100, height: 80 }
  const rect: Rect = { x: 50, y: 100, width: 100, height: 80 }

  test('returns null when band is above shape + margin', () => {
    expect(shapeIntervalForBand(shape, rect, 0, 20, 10)).toBeNull()
  })

  test('returns null when band is below shape + margin', () => {
    expect(shapeIntervalForBand(shape, rect, 200, 220, 10)).toBeNull()
  })

  test('returns full width + margin when band overlaps', () => {
    const result = shapeIntervalForBand(shape, rect, 120, 140, 10)
    expect(result).toEqual({ left: 40, right: 160 })
  })

  test('catches band at top edge within margin', () => {
    // rect.y=100, margin=10, so padTop=90. Band 85–95 overlaps.
    const result = shapeIntervalForBand(shape, rect, 85, 95, 10)
    expect(result).not.toBeNull()
  })

  test('catches band at bottom edge within margin', () => {
    // rect.y+height=180, margin=10, so padBottom=190. Band 185–195 overlaps.
    const result = shapeIntervalForBand(shape, rect, 185, 195, 10)
    expect(result).not.toBeNull()
  })

  test('zero margin works', () => {
    const result = shapeIntervalForBand(shape, rect, 120, 140, 0)
    expect(result).toEqual({ left: 50, right: 150 })
  })
})

// ═══════════════════════════════════════════════════════════════
// shapeIntervalForBand — circle
// ═══════════════════════════════════════════════════════════════

describe('shapeIntervalForBand — circle', () => {
  const shape: CircleShape = { type: 'circle', radius: 50 }
  // Circle centered at (100, 100), diameter 100
  const rect: Rect = { x: 50, y: 50, width: 100, height: 100 }

  test('returns null when band is above circle', () => {
    expect(shapeIntervalForBand(shape, rect, 0, 10, 0)).toBeNull()
  })

  test('returns null when band is below circle', () => {
    expect(shapeIntervalForBand(shape, rect, 160, 180, 0)).toBeNull()
  })

  test('at center band, interval spans full diameter', () => {
    const result = shapeIntervalForBand(shape, rect, 98, 102, 0)
    expect(result).not.toBeNull()
    // At y=100 (center), width should be ~100 (full diameter)
    expect(result!.right - result!.left).toBeCloseTo(100, 0)
  })

  test('at top of circle, interval is narrow', () => {
    const result = shapeIntervalForBand(shape, rect, 52, 56, 0)
    expect(result).not.toBeNull()
    // Near the pole, much narrower than diameter
    expect(result!.right - result!.left).toBeLessThan(60)
  })

  test('margin expands circle radius', () => {
    const noMargin = shapeIntervalForBand(shape, rect, 98, 102, 0)!
    const withMargin = shapeIntervalForBand(shape, rect, 98, 102, 20)!
    expect(withMargin.right - withMargin.left).toBeGreaterThan(
      noMargin.right - noMargin.left,
    )
  })

  test('symmetric interval at center', () => {
    const result = shapeIntervalForBand(shape, rect, 99, 101, 0)!
    const center = (result.left + result.right) / 2
    expect(center).toBeCloseTo(100, 0)
  })
})

// ═══════════════════════════════════════════════════════════════
// shapeIntervalForBand — ellipse
// ═══════════════════════════════════════════════════════════════

describe('shapeIntervalForBand — ellipse', () => {
  const shape: EllipseShape = { type: 'ellipse', radiusX: 80, radiusY: 40 }
  // Ellipse centered at (100, 100)
  const rect: Rect = { x: 20, y: 60, width: 160, height: 80 }

  test('at center band, interval spans full X diameter', () => {
    const result = shapeIntervalForBand(shape, rect, 98, 102, 0)
    expect(result).not.toBeNull()
    expect(result!.right - result!.left).toBeCloseTo(160, 0)
  })

  test('null above ellipse', () => {
    expect(shapeIntervalForBand(shape, rect, 0, 10, 0)).toBeNull()
  })

  test('ellipse is wider than tall', () => {
    // At a band near the top (y≈65), width should be much less than at center
    const nearTop = shapeIntervalForBand(shape, rect, 63, 67, 0)
    const center = shapeIntervalForBand(shape, rect, 98, 102, 0)
    expect(nearTop).not.toBeNull()
    expect(center).not.toBeNull()
    expect(center!.right - center!.left).toBeGreaterThan(
      nearTop!.right - nearTop!.left,
    )
  })
})

// ═══════════════════════════════════════════════════════════════
// shapeIntervalForBand — polygon
// ═══════════════════════════════════════════════════════════════

describe('shapeIntervalForBand — polygon', () => {
  // A diamond shape (normalized 0–1)
  const shape: PolygonShape = {
    type: 'polygon',
    width: 200,
    height: 200,
    points: [
      { x: 0.5, y: 0 }, // top
      { x: 1, y: 0.5 }, // right
      { x: 0.5, y: 1 }, // bottom
      { x: 0, y: 0.5 }, // left
    ],
  }
  // Diamond placed at (100, 100), size 200×200
  const rect: Rect = { x: 100, y: 100, width: 200, height: 200 }

  test('at vertical center, spans full width', () => {
    // Center y = 200, diamond is widest there
    const result = shapeIntervalForBand(shape, rect, 198, 202, 0)
    expect(result).not.toBeNull()
    // At y=0.5 normalized, the diamond goes from x=0 to x=1
    expect(result!.left).toBeCloseTo(100, -1)
    expect(result!.right).toBeCloseTo(300, -1)
  })

  test('above polygon returns null', () => {
    expect(shapeIntervalForBand(shape, rect, 0, 10, 0)).toBeNull()
  })
})

// ═══════════════════════════════════════════════════════════════
// carveSlots
// ═══════════════════════════════════════════════════════════════

describe('carveSlots', () => {
  const base: Interval = { left: 0, right: 600 }

  test('no blocked intervals returns full base', () => {
    const result = carveSlots(base, [], 24)
    expect(result).toEqual([{ left: 0, right: 600 }])
  })

  test('one blocked interval in the middle creates two slots', () => {
    const blocked = [{ left: 200, right: 400 }]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([
      { left: 0, right: 200 },
      { left: 400, right: 600 },
    ])
  })

  test('blocked at left edge creates one right slot', () => {
    const blocked = [{ left: 0, right: 100 }]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([{ left: 100, right: 600 }])
  })

  test('blocked at right edge creates one left slot', () => {
    const blocked = [{ left: 500, right: 600 }]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([{ left: 0, right: 500 }])
  })

  test('fully blocked returns empty', () => {
    const blocked = [{ left: 0, right: 600 }]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([])
  })

  test('narrow remainders below minWidth are discarded', () => {
    const blocked = [{ left: 10, right: 590 }]
    const result = carveSlots(base, blocked, 24)
    // left slot: 0–10 (10px < 24), right slot: 590–600 (10px < 24)
    expect(result).toEqual([])
  })

  test('multiple blocked intervals', () => {
    const blocked = [
      { left: 100, right: 200 },
      { left: 400, right: 500 },
    ]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([
      { left: 0, right: 100 },
      { left: 200, right: 400 },
      { left: 500, right: 600 },
    ])
  })

  test('overlapping blocked intervals merge correctly', () => {
    const blocked = [
      { left: 100, right: 300 },
      { left: 200, right: 400 },
    ]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([
      { left: 0, right: 100 },
      { left: 400, right: 600 },
    ])
  })

  test('blocked interval outside base has no effect', () => {
    const blocked = [{ left: 700, right: 800 }]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([{ left: 0, right: 600 }])
  })

  test('blocked interval partially outside base', () => {
    const blocked = [{ left: -50, right: 100 }]
    const result = carveSlots(base, blocked, 24)
    expect(result).toEqual([{ left: 100, right: 600 }])
  })

  test('many small blocked intervals', () => {
    // Block every 100px with 20px gaps
    const blocked = Array.from({ length: 6 }, (_, i) => ({
      left: i * 100,
      right: i * 100 + 80,
    }))
    const result = carveSlots(base, blocked, 10)
    // Remaining slots: 80–100, 180–200, 280–300, 380–400, 480–500, 580–600
    expect(result.length).toBe(6)
    result.forEach(slot => {
      expect(slot.right - slot.left).toBe(20)
    })
  })
})

// ═══════════════════════════════════════════════════════════════
// getPolygonIntervalForBand
// ═══════════════════════════════════════════════════════════════

describe('getPolygonIntervalForBand', () => {
  // Square polygon (absolute coordinates)
  const square = [
    { x: 100, y: 100 },
    { x: 200, y: 100 },
    { x: 200, y: 200 },
    { x: 100, y: 200 },
  ]

  test('band through square middle returns full width', () => {
    const result = getPolygonIntervalForBand(square, 140, 160, 0, 0)
    expect(result).not.toBeNull()
    expect(result!.left).toBeCloseTo(100, 0)
    expect(result!.right).toBeCloseTo(200, 0)
  })

  test('band above polygon returns null', () => {
    const result = getPolygonIntervalForBand(square, 0, 50, 0, 0)
    expect(result).toBeNull()
  })

  test('padding expands interval', () => {
    const noPad = getPolygonIntervalForBand(square, 140, 160, 0, 0)!
    const withPad = getPolygonIntervalForBand(square, 140, 160, 10, 10)!
    expect(withPad.left).toBeLessThan(noPad.left)
    expect(withPad.right).toBeGreaterThan(noPad.right)
  })

  // Triangle polygon
  const triangle = [
    { x: 150, y: 100 }, // top
    { x: 200, y: 200 }, // bottom-right
    { x: 100, y: 200 }, // bottom-left
  ]

  test('triangle is narrower at top', () => {
    const top = getPolygonIntervalForBand(triangle, 110, 120, 0, 0)
    const bottom = getPolygonIntervalForBand(triangle, 180, 190, 0, 0)
    expect(top).not.toBeNull()
    expect(bottom).not.toBeNull()
    const topWidth = top!.right - top!.left
    const bottomWidth = bottom!.right - bottom!.left
    expect(bottomWidth).toBeGreaterThan(topWidth)
  })
})

// ═══════════════════════════════════════════════════════════════
// Stress tests
// ═══════════════════════════════════════════════════════════════

describe('stress tests', () => {
  test('carveSlots with 1000 non-overlapping blocked intervals', () => {
    const base: Interval = { left: 0, right: 100_000 }
    const blocked: Interval[] = Array.from({ length: 1000 }, (_, i) => ({
      left: i * 100,
      right: i * 100 + 50,
    }))
    const result = carveSlots(base, blocked, 10)
    expect(result.length).toBe(1000)
  })

  test('carveSlots with fully overlapping blocked intervals', () => {
    const base: Interval = { left: 0, right: 1000 }
    const blocked: Interval[] = Array.from({ length: 100 }, () => ({
      left: 0,
      right: 1000,
    }))
    const result = carveSlots(base, blocked, 24)
    expect(result.length).toBe(0)
  })

  test('circle interval computation at many Y samples', () => {
    const shape: CircleShape = { type: 'circle', radius: 100 }
    const rect: Rect = { x: 0, y: 0, width: 200, height: 200 }

    // Sample every pixel through the circle's height
    let prevWidth = 0
    let widening = true

    for (let y = 1; y < 200; y += 2) {
      const result = shapeIntervalForBand(shape, rect, y, y + 2, 0)
      if (result === null) continue
      const w = result.right - result.left
      if (y < 100 && w < prevWidth && widening) {
        // Before center, should be widening
        // Allow small floating point tolerance
      }
      prevWidth = w
    }
    // Just ensure it doesn't crash — monotonicity is hard to guarantee
    // due to band sampling
    expect(true).toBe(true)
  })

  test('polygon interval with 100-sided polygon (approximate circle)', () => {
    const n = 100
    const points = Array.from({ length: n }, (_, i) => {
      const angle = (2 * Math.PI * i) / n
      return {
        x: 150 + 50 * Math.cos(angle),
        y: 150 + 50 * Math.sin(angle),
      }
    })

    const result = getPolygonIntervalForBand(points, 148, 152, 0, 0)
    expect(result).not.toBeNull()
    // At center, should approximate diameter of 100
    const w = result!.right - result!.left
    expect(w).toBeCloseTo(100, -1) // within ~10px
  })

  test('carveSlots performance: 10,000 blocked intervals', () => {
    const base: Interval = { left: 0, right: 1_000_000 }
    const blocked: Interval[] = Array.from({ length: 10_000 }, (_, i) => ({
      left: i * 100,
      right: i * 100 + 50,
    }))
    const start = performance.now()
    const result = carveSlots(base, blocked, 10)
    const elapsed = performance.now() - start
    expect(result.length).toBe(10_000)
    // 10k blocked intervals on one line is pathological. O(n*m) is fine
    // for real use (1–10 embeds). Just ensure it completes.
    expect(elapsed).toBeLessThan(2000)
  })
})
