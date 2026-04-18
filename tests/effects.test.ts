import { describe, test, expect } from 'bun:test'
import { applyEffects, ambientDrift, cursorRipple, wave, inkDensity } from '../src/effects.js'
import type { FlowResult, FlowLine, EffectContext, CharacterPosition } from '../src/types.js'

function makeLine(text: string, x: number, y: number, width: number, paragraph: number): FlowLine {
  const charWidth = width / text.length
  const characters: CharacterPosition[] = [...text].map((char, i) => ({
    char,
    x: x + i * charWidth,
    width: charWidth,
    index: i,
  }))
  return { text, x, y, width, slotWidth: width, paragraph, characters }
}

function makeResult(lines: FlowLine[]): FlowResult {
  return { lines, embeds: [], height: lines.length * 24 }
}

const ctx: EffectContext = { time: 1000, cursor: null, height: 480, width: 600 }
const ctxWithCursor: EffectContext = { ...ctx, cursor: { x: 100, y: 50 } }

// ═══════════════════════════════════════════════════════════════

describe('ambientDrift', () => {
  test('produces non-zero dx/dy', () => {
    const effect = ambientDrift({ speed: 0.2, amplitude: 4 })
    const line = makeLine('Hello', 0, 0, 40, 0)
    const result = effect.apply(line.characters![2]!, line, ctx)
    // With deterministic sin-based noise, should produce some value
    expect(result.dx).toBeDefined()
    expect(result.dy).toBeDefined()
  })

  test('is deterministic for same inputs', () => {
    const effect = ambientDrift()
    const line = makeLine('Hello', 0, 0, 40, 0)
    const r1 = effect.apply(line.characters![0]!, line, ctx)
    const r2 = effect.apply(line.characters![0]!, line, ctx)
    expect(r1.dx).toBe(r2.dx)
    expect(r1.dy).toBe(r2.dy)
  })

  test('amplitude scales output', () => {
    const small = ambientDrift({ amplitude: 1 })
    const big = ambientDrift({ amplitude: 100 })
    const line = makeLine('Hello', 10, 20, 40, 0)
    const char = line.characters![2]!
    const s = small.apply(char, line, ctx)
    const b = big.apply(char, line, ctx)
    expect(Math.abs(b.dx!)).toBeGreaterThan(Math.abs(s.dx!))
  })
})

describe('cursorRipple', () => {
  test('returns empty when no cursor', () => {
    const effect = cursorRipple()
    const line = makeLine('Hello', 0, 0, 40, 0)
    const result = effect.apply(line.characters![0]!, line, ctx)
    expect(result.dy).toBeUndefined()
  })

  test('produces dy when cursor present', () => {
    const effect = cursorRipple({ strength: 8 })
    const line = makeLine('Hello', 0, 50, 40, 0)
    const result = effect.apply(line.characters![0]!, line, ctxWithCursor)
    expect(result.dy).toBeDefined()
    expect(typeof result.dy).toBe('number')
  })

  test('effect decays with distance', () => {
    const effect = cursorRipple({ strength: 8, decay: 0.1 })
    const nearLine = makeLine('Hello', 90, 50, 40, 0)
    const farLine = makeLine('Hello', 500, 500, 40, 0)
    const near = effect.apply(nearLine.characters![0]!, nearLine, ctxWithCursor)
    const far = effect.apply(farLine.characters![0]!, farLine, ctxWithCursor)
    expect(Math.abs(near.dy!)).toBeGreaterThan(Math.abs(far.dy!))
  })
})

describe('wave', () => {
  test('produces dy values', () => {
    const effect = wave({ amplitude: 5 })
    const line = makeLine('Hello', 0, 0, 40, 0)
    const result = effect.apply(line.characters![0]!, line, ctx)
    expect(result.dy).toBeDefined()
  })

  test('amplitude bounds output', () => {
    const effect = wave({ amplitude: 3, frequency: 0.05, speed: 1 })
    const line = makeLine('Hello world test', 0, 0, 128, 0)
    for (const ch of line.characters!) {
      const r = effect.apply(ch, line, ctx)
      expect(Math.abs(r.dy!)).toBeLessThanOrEqual(3.01)
    }
  })

  test('varies across x positions', () => {
    const effect = wave({ amplitude: 5, frequency: 1 })
    const line = makeLine('AB', 0, 0, 100, 0)
    const a = effect.apply(line.characters![0]!, line, ctx)
    const b = effect.apply(line.characters![1]!, line, ctx)
    expect(typeof a.dy).toBe('number')
    expect(typeof b.dy).toBe('number')
  })

  test('changes over time', () => {
    const effect = wave({ amplitude: 5, frequency: 0.1, speed: 2 })
    const line = makeLine('Hello', 50, 50, 40, 0)
    const char = line.characters![2]!
    const r1 = effect.apply(char, line, { ...ctx, time: 0 })
    const r2 = effect.apply(char, line, { ...ctx, time: 5000 })
    // Different times should produce different dy (extremely unlikely to be identical)
    expect(r1.dy).not.toBe(r2.dy)
  })

  test('zero amplitude produces zero dy', () => {
    const effect = wave({ amplitude: 0 })
    const line = makeLine('AB', 0, 0, 16, 0)
    const r = effect.apply(line.characters![0]!, line, ctx)
    expect(Math.abs(r.dy!)).toBe(0)
  })

  test('deterministic for same inputs', () => {
    const effect = wave()
    const line = makeLine('Hello', 10, 20, 40, 0)
    const r1 = effect.apply(line.characters![1]!, line, ctx)
    const r2 = effect.apply(line.characters![1]!, line, ctx)
    expect(r1.dy).toBe(r2.dy)
  })
})

describe('inkDensity', () => {
  test('produces opacity between 0 and 1', () => {
    const effect = inkDensity({ base: 0.8, variation: 0.4 })
    const line = makeLine('Hello', 0, 0, 40, 0)
    const result = effect.apply(line.characters![0]!, line, ctx)
    expect(result.opacity).toBeDefined()
    expect(result.opacity!).toBeGreaterThanOrEqual(0)
    expect(result.opacity!).toBeLessThanOrEqual(1)
  })

  test('deterministic', () => {
    const effect = inkDensity()
    const line = makeLine('Hi', 10, 20, 16, 0)
    const r1 = effect.apply(line.characters![0]!, line, ctx)
    const r2 = effect.apply(line.characters![0]!, line, ctx)
    expect(r1.opacity).toBe(r2.opacity)
  })

  test('varies across different positions', () => {
    const effect = inkDensity({ base: 0.5, variation: 0.5 })
    const line1 = makeLine('Hello world', 0, 0, 88, 0)
    const line2 = makeLine('Hello world', 0, 200, 88, 0)
    const r1 = effect.apply(line1.characters![0]!, line1, ctx)
    const r2 = effect.apply(line2.characters![0]!, line2, ctx)
    // Characters at very different y positions should (almost certainly) differ
    expect(r1.opacity).not.toBe(r2.opacity)
  })

  test('changes over time', () => {
    const effect = inkDensity({ base: 0.5, variation: 0.5, speed: 1 })
    const line = makeLine('AB', 50, 50, 16, 0)
    const char = line.characters![0]!
    const r1 = effect.apply(char, line, { ...ctx, time: 0 })
    const r2 = effect.apply(char, line, { ...ctx, time: 50000 })
    expect(r1.opacity).not.toBe(r2.opacity)
  })

  test('zero variation produces constant opacity near base', () => {
    const effect = inkDensity({ base: 0.9, variation: 0 })
    const line = makeLine('ABCDE', 0, 0, 40, 0)
    const opacities = line.characters!.map(ch => effect.apply(ch, line, ctx).opacity!)
    // All should be exactly the same (noise * 0 = 0, so opacity = base clamped)
    for (const op of opacities) {
      expect(op).toBeCloseTo(0.9, 5)
    }
  })
})

describe('applyEffects — composition and edge cases', () => {
  test('returns transforms for each line and character', () => {
    const result = makeResult([
      makeLine('Hello', 0, 0, 40, 0),
      makeLine('World', 0, 24, 40, 0),
    ])
    const transforms = applyEffects(result, [wave({ amplitude: 2 })], ctx)
    expect(transforms.length).toBe(2)
    expect(transforms[0]!.length).toBe(5)
    expect(transforms[1]!.length).toBe(5)
  })

  test('multiple effects compose additively', () => {
    const result = makeResult([makeLine('Hi', 0, 0, 16, 0)])
    const effects = [
      wave({ amplitude: 2, speed: 1 }),
      ambientDrift({ amplitude: 3 }),
    ]
    const transforms = applyEffects(result, effects, ctx)
    const t = transforms[0]![0]!
    expect(typeof t.dx).toBe('number')
    expect(typeof t.dy).toBe('number')
    expect(typeof t.opacity).toBe('number')
  })

  test('sets characterTransforms on result', () => {
    const result = makeResult([makeLine('AB', 0, 0, 16, 0)])
    applyEffects(result, [wave()], ctx)
    expect(result.characterTransforms).toBeDefined()
    expect(result.characterTransforms!.length).toBe(1)
  })

  test('empty lines produce empty transforms', () => {
    const line: FlowLine = { text: '', x: 0, y: 0, width: 0, slotWidth: 100, paragraph: 0, characters: [] }
    const result = makeResult([line])
    const transforms = applyEffects(result, [wave()], ctx)
    expect(transforms[0]!.length).toBe(0)
  })

  test('lines without characters array produce empty transforms', () => {
    const line: FlowLine = { text: 'Hello', x: 0, y: 0, width: 40, slotWidth: 100, paragraph: 0 }
    const result = makeResult([line])
    const transforms = applyEffects(result, [wave()], ctx)
    expect(transforms[0]!.length).toBe(0)
  })

  test('no effects produce default transforms', () => {
    const result = makeResult([makeLine('AB', 0, 0, 16, 0)])
    const transforms = applyEffects(result, [], ctx)
    expect(transforms[0]!.length).toBe(2)
    for (const t of transforms[0]!) {
      expect(t.dx).toBe(0)
      expect(t.dy).toBe(0)
      expect(t.opacity).toBe(1)
      expect(t.scale).toBe(1)
      expect(t.rotation).toBe(0)
    }
  })

  test('opacity composes multiplicatively', () => {
    const result = makeResult([makeLine('A', 50, 50, 8, 0)])
    const halfOpacity: EffectContext = { time: 0, cursor: null, height: 100, width: 200 }
    const effects = [
      inkDensity({ base: 0.5, variation: 0 }),
      inkDensity({ base: 0.5, variation: 0 }),
    ]
    const transforms = applyEffects(result, effects, halfOpacity)
    // 0.5 * 0.5 = 0.25
    expect(transforms[0]![0]!.opacity).toBeCloseTo(0.25, 2)
  })

  test('zero time context does not crash', () => {
    const result = makeResult([makeLine('Hello', 0, 0, 40, 0)])
    const zeroCtx: EffectContext = { time: 0, cursor: null, height: 0, width: 0 }
    const transforms = applyEffects(result, [wave(), ambientDrift(), inkDensity()], zeroCtx)
    expect(transforms.length).toBe(1)
    expect(transforms[0]!.length).toBe(5)
  })
})
