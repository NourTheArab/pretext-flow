import { describe, test, expect } from 'bun:test'
import { mergeTemplate, TEMPLATES } from '../src/template.js'

describe('mergeTemplate', () => {
  test('merges required flow config fields from template and overrides', () => {
    const result = mergeTemplate(
      {
        ...TEMPLATES.pullQuoteRight,
        text: 'Template text',
        font: '16px Inter',
        width: 600,
      },
      {
        lineHeight: 28,
      },
    )

    expect(result.text).toBe('Template text')
    expect(result.font).toBe('16px Inter')
    expect(result.width).toBe(600)
    expect(result.lineHeight).toBe(28)
    expect(result.embeds?.[0]?.id).toBe('pullquote')
  })

  test('override embeds win on id collision and are appended otherwise', () => {
    const result = mergeTemplate(
      {
        text: 'Article',
        font: '16px Inter',
        width: 600,
        lineHeight: 28,
        embeds: [
          {
            id: 'shared',
            shape: { type: 'rect', width: 80, height: 80 },
            position: { type: 'absolute', x: 0, y: 0 },
          },
          {
            id: 'template-only',
            shape: { type: 'rect', width: 60, height: 60 },
            position: { type: 'absolute', x: 20, y: 20 },
          },
        ],
      },
      {
        embeds: [
          {
            id: 'shared',
            shape: { type: 'rect', width: 120, height: 50 },
            position: { type: 'absolute', x: 40, y: 40 },
          },
          {
            id: 'override-only',
            shape: { type: 'circle', radius: 20 },
            position: { type: 'absolute', x: 10, y: 10 },
          },
        ],
      },
    )

    expect(result.embeds?.map(embed => embed.id)).toEqual([
      'template-only',
      'shared',
      'override-only',
    ])
    expect(result.embeds?.find(embed => embed.id === 'shared')?.shape).toEqual({
      type: 'rect',
      width: 120,
      height: 50,
    })
  })

  test('throws when required flow fields are still missing', () => {
    expect(() => mergeTemplate(TEMPLATES.heroInset, { text: 'Only text' })).toThrow(
      'mergeTemplate: result is missing required FlowConfig fields (text, font, width, lineHeight)',
    )
  })
})
