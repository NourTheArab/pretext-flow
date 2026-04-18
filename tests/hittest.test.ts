import { describe, test, expect } from 'bun:test'
import { hitTest, hitTestCharacter } from '../src/hittest.js'
import type { FlowResult, FlowLine, CharacterPosition } from '../src/types.js'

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

const result: FlowResult = {
  lines: [
    makeLine('Hello world', 0, 0, 88, 0),
    makeLine('Second line', 0, 24, 88, 0),
  ],
  embeds: [
    {
      id: 'box1',
      rect: { x: 100, y: 50, width: 80, height: 60 },
      embed: {
        id: 'box1',
        shape: { type: 'rect', width: 80, height: 60 },
        position: { type: 'absolute', x: 100, y: 50 },
      },
    },
  ],
  height: 48,
}

describe('hitTest', () => {
  test('point inside embed returns id', () => {
    expect(hitTest(result, { x: 120, y: 70 })).toBe('box1')
  })

  test('point outside embed returns null', () => {
    expect(hitTest(result, { x: 0, y: 0 })).toBeNull()
  })

  test('point on edge returns id', () => {
    expect(hitTest(result, { x: 100, y: 50 })).toBe('box1')
  })

  test('tolerance expands hit area', () => {
    // Just outside the rect
    expect(hitTest(result, { x: 95, y: 70 }, 0)).toBeNull()
    expect(hitTest(result, { x: 95, y: 70 }, 10)).toBe('box1')
  })

  test('no embeds returns null', () => {
    const empty: FlowResult = { lines: [], embeds: [], height: 0 }
    expect(hitTest(empty, { x: 50, y: 50 })).toBeNull()
  })
})

describe('hitTestCharacter', () => {
  test('point on first character returns it', () => {
    const hit = hitTestCharacter(result, { x: 2, y: 10 }, 24)
    expect(hit).not.toBeNull()
    expect(hit!.line).toBe(0)
    expect(hit!.character).toBe(0)
    expect(hit!.char).toBe('H')
  })

  test('point on second line returns correct line', () => {
    const hit = hitTestCharacter(result, { x: 2, y: 30 }, 24)
    expect(hit).not.toBeNull()
    expect(hit!.line).toBe(1)
    expect(hit!.char).toBe('S')
  })

  test('point outside all lines returns null', () => {
    expect(hitTestCharacter(result, { x: 0, y: 100 }, 24)).toBeNull()
  })

  test('point between characters resolves correctly', () => {
    // Each char is 8px wide, so x=36 is char index 4 ('o')
    const hit = hitTestCharacter(result, { x: 36, y: 10 }, 24)
    expect(hit).not.toBeNull()
    expect(hit!.character).toBe(4)
    expect(hit!.char).toBe('o')
  })

  test('works without character positions (fallback)', () => {
    const noChars: FlowResult = {
      lines: [{ text: 'ABCD', x: 0, y: 0, width: 32, slotWidth: 32, paragraph: 0 }],
      embeds: [],
      height: 24,
    }
    const hit = hitTestCharacter(noChars, { x: 10, y: 10 }, 24)
    expect(hit).not.toBeNull()
    expect(hit!.character).toBe(1) // 10/8 = 1.25 → floor = 1
    expect(hit!.char).toBe('B')
  })

  test('point beyond line width returns null', () => {
    const hit = hitTestCharacter(result, { x: 200, y: 10 }, 24)
    // x=200 is beyond line width of 88
    expect(hit).toBeNull()
  })

  test('point before line x returns null (no chars mode)', () => {
    const noChars: FlowResult = {
      lines: [{ text: 'ABCD', x: 50, y: 0, width: 32, slotWidth: 32, paragraph: 0 }],
      embeds: [],
      height: 24,
    }
    const hit = hitTestCharacter(noChars, { x: 30, y: 10 }, 24)
    expect(hit).toBeNull()
  })

  test('empty lines are skipped', () => {
    const empty: FlowResult = {
      lines: [{ text: '', x: 0, y: 0, width: 0, slotWidth: 100, paragraph: 0 }],
      embeds: [],
      height: 24,
    }
    const hit = hitTestCharacter(empty, { x: 5, y: 10 }, 24)
    expect(hit).toBeNull()
  })

  test('multiple embeds returns first hit', () => {
    const overlapping: FlowResult = {
      lines: [],
      embeds: [
        {
          id: 'a',
          rect: { x: 0, y: 0, width: 100, height: 100 },
          embed: { id: 'a', shape: { type: 'rect', width: 100, height: 100 }, position: { type: 'absolute', x: 0, y: 0 } },
        },
        {
          id: 'b',
          rect: { x: 50, y: 50, width: 100, height: 100 },
          embed: { id: 'b', shape: { type: 'rect', width: 100, height: 100 }, position: { type: 'absolute', x: 50, y: 50 } },
        },
      ],
      height: 150,
    }
    // Point in overlap region should return first embed
    expect(hitTest(overlapping, { x: 75, y: 75 })).toBe('a')
  })
})
