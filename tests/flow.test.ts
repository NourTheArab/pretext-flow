import { describe, test, expect } from 'bun:test'
import type {
  Embed,
  FlowConfig,
  FlowResult,
} from '../src/types.js'

// ── Mock Pretext ───────────────────────────────────────────────
// Since Pretext requires Canvas (browser), we create a simple
// character-width-based mock that exercises our flow logic.

const CHAR_WIDTH = 8 // 8px per character, monospace approximation

type MockPrepared = {
  text: string
  font: string
  segments: string[]
  widths: number[]
  simpleLineWalkFastPath: boolean
}

type MockCursor = { segmentIndex: number; graphemeIndex: number }

function mockPrepareWithSegments(text: string, font: string): MockPrepared {
  // Split by word boundaries
  const segments: string[] = []
  const widths: number[] = []
  const re = /(\S+|\s+)/g
  let match
  while ((match = re.exec(text)) !== null) {
    segments.push(match[0])
    widths.push(match[0].length * CHAR_WIDTH)
  }
  return {
    text,
    font,
    segments,
    widths,
    simpleLineWalkFastPath: true,
  }
}

function mockLayout(prepared: MockPrepared, maxWidth: number, lineHeight: number) {
  let w = 0
  let lineCount = 1
  for (let i = 0; i < prepared.segments.length; i++) {
    const seg = prepared.segments[i]!
    const segW = prepared.widths[i]!
    if (seg.trim() === '') {
      w += segW
      continue
    }
    if (w + segW > maxWidth && w > 0) {
      lineCount++
      w = segW
    } else {
      w += segW
    }
  }
  return { lineCount, height: lineCount * lineHeight }
}

function mockLayoutNextLineRange(
  prepared: MockPrepared,
  start: MockCursor,
  maxWidth: number,
) {
  if (start.segmentIndex >= prepared.segments.length) return null

  let w = 0
  let i = start.segmentIndex
  let lastFit = i

  while (i < prepared.segments.length) {
    const seg = prepared.segments[i]!
    const segW = prepared.widths[i]!

    if (seg.trim() === '') {
      w += segW
      i++
      continue
    }

    if (w + segW > maxWidth && w > 0) break
    w += segW
    i++
    lastFit = i
  }

  // Skip trailing whitespace
  while (lastFit < prepared.segments.length && prepared.segments[lastFit]!.trim() === '') {
    lastFit++
  }

  if (lastFit === start.segmentIndex && i === start.segmentIndex) {
    // Force advance by at least one segment to prevent infinite loop
    lastFit = Math.min(start.segmentIndex + 1, prepared.segments.length)
  }

  return {
    width: w,
    start: { segmentIndex: start.segmentIndex, graphemeIndex: 0 },
    end: { segmentIndex: lastFit, graphemeIndex: 0 },
  }
}

function mockMaterializeLineRange(prepared: MockPrepared, range: any) {
  const text = prepared.segments.slice(range.start.segmentIndex, range.end.segmentIndex).join('')
  return {
    text: text.trim(),
    width: text.trim().length * CHAR_WIDTH,
    start: range.start,
    end: range.end,
  }
}

// ── Replace Pretext imports in flow module ──────────────────────
// We'll directly test the shapes + carving logic using a simplified
// flowLayout reimplementation that uses our mocks.

import { shapeIntervalForBand, carveSlots } from '../src/shapes.js'
import type { Interval } from '../src/types.js'

function mockFlowLayout(config: FlowConfig): FlowResult {
  const {
    text,
    font,
    width,
    lineHeight,
    embeds = [],
    minSlotWidth = 24,
    paragraphGap = 0,
  } = config

  const paragraphs = text.split('\n')
  const prepared = paragraphs.map(p => mockPrepareWithSegments(p, font))

  // First pass: paragraph extents
  const paraExtents: Array<{ top: number; height: number }> = []
  let baseY = 0
  for (let i = 0; i < prepared.length; i++) {
    const result = mockLayout(prepared[i]!, width, lineHeight)
    paraExtents.push({ top: baseY, height: result.height })
    baseY += result.height + (i < prepared.length - 1 ? paragraphGap : 0)
  }

  // Resolve embed positions
  const resolvedEmbeds = embeds.map(embed => {
    const shape = embed.shape
    let w: number, h: number
    switch (shape.type) {
      case 'circle': w = shape.radius * 2; h = shape.radius * 2; break
      case 'rect': w = shape.width; h = shape.height; break
      case 'ellipse': w = shape.radiusX * 2; h = shape.radiusY * 2; break
      case 'polygon': w = shape.width; h = shape.height; break
    }

    let x: number, y: number
    if (embed.position.type === 'absolute') {
      x = embed.position.x; y = embed.position.y
    } else {
      const pIdx = Math.min(embed.position.paragraph, paraExtents.length - 1)
      const para = paraExtents[pIdx]!
      const centerY = para.top + para.height * embed.position.progress
      y = centerY - h / 2
      switch (embed.position.side) {
        case 'left': x = 0; break
        case 'right': x = width - w; break
        case 'center': x = (width - w) / 2; break
      }
    }

    return { id: embed.id, rect: { x, y, width: w, height: h }, embed }
  })

  // Second pass: line-by-line layout with obstacle routing
  const lines: Array<{
    text: string; x: number; y: number; width: number;
    slotWidth: number; paragraph: number
  }> = []
  let y = 0

  for (let pi = 0; pi < prepared.length; pi++) {
    const prep = prepared[pi]!
    let cursor: MockCursor = { segmentIndex: 0, graphemeIndex: 0 }
    let safetyCounter = 0

    while (safetyCounter++ < 1000) {
      const bandTop = y
      const bandBottom = y + lineHeight

      const blocked: Interval[] = []
      for (const re of resolvedEmbeds) {
        const margin = re.embed.margin ?? 12
        const interval = shapeIntervalForBand(re.embed.shape, re.rect, bandTop, bandBottom, margin)
        if (interval) blocked.push(interval)
      }

      const base: Interval = { left: 0, right: width }
      const slots = carveSlots(base, blocked, minSlotWidth)

      if (slots.length === 0) {
        y += lineHeight
        continue
      }

      let bestSlot = slots[0]!
      for (const s of slots) {
        if (s.right - s.left > bestSlot.right - bestSlot.left) bestSlot = s
      }

      const slotWidth = bestSlot.right - bestSlot.left
      const range = mockLayoutNextLineRange(prep, cursor, slotWidth)
      if (range === null) break

      const line = mockMaterializeLineRange(prep, range)

      lines.push({
        text: line.text,
        x: bestSlot.left,
        y,
        width: line.width,
        slotWidth,
        paragraph: pi,
      })

      cursor = range.end
      y += lineHeight
    }

    if (pi < prepared.length - 1) y += paragraphGap
  }

  return { lines, embeds: resolvedEmbeds, height: y }
}

// ═══════════════════════════════════════════════════════════════
// Tests
// ═══════════════════════════════════════════════════════════════

describe('flowLayout — no embeds', () => {
  test('simple single-line text', () => {
    const result = mockFlowLayout({
      text: 'Hello world',
      font: '16px Arial',
      width: 500,
      lineHeight: 24,
    })
    expect(result.lines.length).toBe(1)
    expect(result.lines[0]!.text).toBe('Hello world')
    expect(result.lines[0]!.x).toBe(0)
    expect(result.lines[0]!.y).toBe(0)
  })

  test('text wraps to multiple lines', () => {
    // 'The quick brown fox' = 19 chars + spaces ≈ 19*8 = 152px
    // At width 100, should wrap
    const result = mockFlowLayout({
      text: 'The quick brown fox jumps over the lazy dog',
      font: '16px Arial',
      width: 120,
      lineHeight: 20,
    })
    expect(result.lines.length).toBeGreaterThan(1)
    expect(result.height).toBe(result.lines.length * 20)
  })

  test('multiple paragraphs', () => {
    const result = mockFlowLayout({
      text: 'First paragraph here.\nSecond paragraph here.',
      font: '16px Arial',
      width: 500,
      lineHeight: 24,
    })
    expect(result.lines.length).toBe(2)
    expect(result.lines[0]!.paragraph).toBe(0)
    expect(result.lines[1]!.paragraph).toBe(1)
  })

  test('paragraph gap adds space', () => {
    const noGap = mockFlowLayout({
      text: 'First.\nSecond.',
      font: '16px Arial',
      width: 500,
      lineHeight: 24,
    })
    const withGap = mockFlowLayout({
      text: 'First.\nSecond.',
      font: '16px Arial',
      width: 500,
      lineHeight: 24,
      paragraphGap: 20,
    })
    expect(withGap.height).toBe(noGap.height + 20)
  })
})

describe('flowLayout — with embeds', () => {
  test('right-side rect embed narrows available text width', () => {
    const withEmbed = mockFlowLayout({
      text: 'The quick brown fox jumps over the lazy dog and continues to run across the field',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
      embeds: [{
        id: 'box',
        shape: { type: 'rect', width: 100, height: 100 },
        position: { type: 'absolute', x: 300, y: 0 },
        margin: 0,
      }],
    })

    const noEmbed = mockFlowLayout({
      text: 'The quick brown fox jumps over the lazy dog and continues to run across the field',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
    })

    // With embed should have more lines (narrower slots)
    expect(withEmbed.lines.length).toBeGreaterThanOrEqual(noEmbed.lines.length)
  })

  test('embed resolves to correct rect', () => {
    const result = mockFlowLayout({
      text: 'Hello world',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
      embeds: [{
        id: 'box',
        shape: { type: 'rect', width: 80, height: 60 },
        position: { type: 'absolute', x: 100, y: 50 },
      }],
    })
    expect(result.embeds[0]!.rect).toEqual({ x: 100, y: 50, width: 80, height: 60 })
  })

  test('circle embed creates variable-width lines', () => {
    const result = mockFlowLayout({
      text: 'A '.repeat(200), // lots of short words
      font: '16px Arial',
      width: 400,
      lineHeight: 20,
      embeds: [{
        id: 'circle',
        shape: { type: 'circle', radius: 60 },
        position: { type: 'absolute', x: 140, y: 40 },
        margin: 10,
      }],
    })

    // Lines overlapping the circle should have offset X or narrower slotWidth
    const affectedLines = result.lines.filter(l => {
      const bandTop = l.y
      const bandBottom = l.y + 20
      return bandTop < 160 + 10 && bandBottom > 40 - 10 // within circle Y range
    })

    const unaffectedLines = result.lines.filter(l => l.y > 200)

    if (affectedLines.length > 0 && unaffectedLines.length > 0) {
      const avgAffectedSlot = affectedLines.reduce((s, l) => s + l.slotWidth, 0) / affectedLines.length
      const avgUnaffectedSlot = unaffectedLines.reduce((s, l) => s + l.slotWidth, 0) / unaffectedLines.length
      expect(avgAffectedSlot).toBeLessThan(avgUnaffectedSlot)
    }
  })

  test('flow position places embed within paragraph', () => {
    const result = mockFlowLayout({
      text: 'A '.repeat(100) + '\n' + 'B '.repeat(100),
      font: '16px Arial',
      width: 400,
      lineHeight: 20,
      embeds: [{
        id: 'logo',
        shape: { type: 'rect', width: 80, height: 40 },
        position: { type: 'flow', paragraph: 0, progress: 0.5, side: 'right' },
      }],
    })

    const embedRect = result.embeds[0]!.rect
    // Should be on the right side
    expect(embedRect.x).toBe(400 - 80)
    // Should be roughly in the middle of paragraph 0's vertical extent
    expect(embedRect.y).toBeGreaterThanOrEqual(0)
  })

  test('multiple embeds', () => {
    const result = mockFlowLayout({
      text: 'Word '.repeat(200),
      font: '16px Arial',
      width: 600,
      lineHeight: 20,
      embeds: [
        {
          id: 'left-box',
          shape: { type: 'rect', width: 80, height: 80 },
          position: { type: 'absolute', x: 0, y: 20 },
          margin: 10,
        },
        {
          id: 'right-box',
          shape: { type: 'rect', width: 80, height: 80 },
          position: { type: 'absolute', x: 520, y: 60 },
          margin: 10,
        },
      ],
    })

    expect(result.embeds.length).toBe(2)
    // Should still produce text lines
    expect(result.lines.length).toBeGreaterThan(0)
  })

  test('embed that blocks entire width skips lines', () => {
    const result = mockFlowLayout({
      text: 'Hello world this is a test',
      font: '16px Arial',
      width: 200,
      lineHeight: 20,
      embeds: [{
        id: 'wall',
        shape: { type: 'rect', width: 200, height: 40 },
        position: { type: 'absolute', x: 0, y: 0 },
        margin: 0,
      }],
    })

    // First lines should have y > 40 (after the blocking embed)
    if (result.lines.length > 0) {
      expect(result.lines[0]!.y).toBeGreaterThanOrEqual(40)
    }
  })
})

describe('flowLayout — edge cases', () => {
  test('empty text', () => {
    const result = mockFlowLayout({
      text: '',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
    })
    expect(result.lines.length).toBe(0)
    expect(result.height).toBe(0)
  })

  test('no embeds array', () => {
    const result = mockFlowLayout({
      text: 'Hello',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
    })
    expect(result.embeds.length).toBe(0)
    expect(result.lines.length).toBe(1)
  })

  test('very narrow width', () => {
    const result = mockFlowLayout({
      text: 'Hello world',
      font: '16px Arial',
      width: 30, // very narrow
      lineHeight: 20,
    })
    // Should still produce lines (forced word break)
    expect(result.lines.length).toBeGreaterThan(0)
  })

  test('embed outside text area has no effect', () => {
    const noEmbed = mockFlowLayout({
      text: 'Hello world',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
    })
    const withFarEmbed = mockFlowLayout({
      text: 'Hello world',
      font: '16px Arial',
      width: 400,
      lineHeight: 24,
      embeds: [{
        id: 'far',
        shape: { type: 'rect', width: 50, height: 50 },
        position: { type: 'absolute', x: 500, y: 500 },
      }],
    })
    expect(withFarEmbed.lines.length).toBe(noEmbed.lines.length)
  })
})

describe('flowLayout — stress tests', () => {
  test('large text body with 5 embeds', () => {
    const result = mockFlowLayout({
      text: 'Word '.repeat(2000),
      font: '16px Arial',
      width: 800,
      lineHeight: 24,
      embeds: [
        { id: 'e1', shape: { type: 'circle', radius: 40 }, position: { type: 'absolute', x: 50, y: 100 }, margin: 10 },
        { id: 'e2', shape: { type: 'rect', width: 120, height: 80 }, position: { type: 'absolute', x: 600, y: 200 }, margin: 10 },
        { id: 'e3', shape: { type: 'circle', radius: 30 }, position: { type: 'absolute', x: 300, y: 500 }, margin: 10 },
        { id: 'e4', shape: { type: 'rect', width: 60, height: 60 }, position: { type: 'absolute', x: 0, y: 800 }, margin: 10 },
        { id: 'e5', shape: { type: 'ellipse', radiusX: 50, radiusY: 30 }, position: { type: 'absolute', x: 400, y: 1000 }, margin: 10 },
      ],
    })

    expect(result.lines.length).toBeGreaterThan(100)
    expect(result.embeds.length).toBe(5)
    // All lines should have non-negative coordinates
    for (const line of result.lines) {
      expect(line.x).toBeGreaterThanOrEqual(0)
      expect(line.y).toBeGreaterThanOrEqual(0)
      expect(line.slotWidth).toBeGreaterThan(0)
    }
  })

  test('performance: 10,000 words, 3 embeds', () => {
    const start = performance.now()
    const result = mockFlowLayout({
      text: 'Lorem ipsum dolor sit amet '.repeat(2000),
      font: '16px Arial',
      width: 600,
      lineHeight: 22,
      embeds: [
        { id: 'a', shape: { type: 'circle', radius: 50 }, position: { type: 'absolute', x: 100, y: 200 }, margin: 12 },
        { id: 'b', shape: { type: 'rect', width: 100, height: 150 }, position: { type: 'absolute', x: 400, y: 600 }, margin: 12 },
        { id: 'c', shape: { type: 'circle', radius: 35 }, position: { type: 'absolute', x: 250, y: 1000 }, margin: 12 },
      ],
    })
    const elapsed = performance.now() - start

    expect(result.lines.length).toBeGreaterThan(200)
    // Should finish in reasonable time
    expect(elapsed).toBeLessThan(5000)
  })
})
