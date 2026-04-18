import { describe, test, expect } from 'bun:test'
import { createEmbedEventDispatcher } from '../src/events.js'
import type { FlowResult, Point } from '../src/types.js'

const result: FlowResult = {
  lines: [],
  embeds: [
    {
      id: 'pool',
      rect: { x: 10, y: 10, width: 80, height: 80 },
      embed: {
        id: 'pool',
        shape: { type: 'circle', radius: 40 },
        position: { type: 'absolute', x: 10, y: 10 },
      },
    },
    {
      id: 'note',
      rect: { x: 120, y: 10, width: 80, height: 60 },
      embed: {
        id: 'note',
        shape: { type: 'rect', width: 80, height: 60 },
        position: { type: 'absolute', x: 120, y: 10 },
      },
    },
  ],
  height: 120,
}

describe('createEmbedEventDispatcher', () => {
  test('fires enter and leave when the pointer moves between embeds', () => {
    const events: string[] = []
    const dispatcher = createEmbedEventDispatcher({
      onPointerEnter: embedId => events.push(`enter:${embedId}`),
      onPointerLeave: embedId => events.push(`leave:${embedId}`),
    })

    dispatcher.handlePointerMove(result, { x: 20, y: 20 })
    dispatcher.handlePointerMove(result, { x: 140, y: 20 })
    dispatcher.handlePointerMove(result, { x: 260, y: 20 })

    expect(events).toEqual([
      'enter:pool',
      'leave:pool',
      'enter:note',
      'leave:note',
    ])
  })

  test('fires click for the hit embed only', () => {
    const clicks: Array<{ embedId: string; point: Point }> = []
    const dispatcher = createEmbedEventDispatcher({
      onClick: (embedId, point) => clicks.push({ embedId, point }),
    })

    dispatcher.handleClick(result, { x: 30, y: 30 })
    dispatcher.handleClick(result, { x: 250, y: 30 })

    expect(clicks).toEqual([
      {
        embedId: 'pool',
        point: { x: 30, y: 30 },
      },
    ])
  })

  test('handlePointerLeave uses the last known pointer point', () => {
    const leaves: Array<{ embedId: string; point: Point }> = []
    const dispatcher = createEmbedEventDispatcher({
      onPointerLeave: (embedId, point) => leaves.push({ embedId, point }),
    })

    dispatcher.handlePointerMove(result, { x: 25, y: 25 })
    dispatcher.handlePointerLeave()

    expect(leaves).toEqual([
      {
        embedId: 'pool',
        point: { x: 25, y: 25 },
      },
    ])
  })
})
