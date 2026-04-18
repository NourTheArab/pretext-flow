import { hitTest } from './hittest.js'
import type { FlowResult, Point } from './types.js'

export type EmbedEventHandlers = {
  onPointerEnter?: (embedId: string, point: Point) => void
  onPointerLeave?: (embedId: string, point: Point) => void
  onClick?: (embedId: string, point: Point) => void
}

export type EmbedEventDispatcher = {
  handlePointerMove(result: FlowResult, point: Point): void
  handleClick(result: FlowResult, point: Point): void
  handlePointerLeave(): void
}

export function createEmbedEventDispatcher(
  handlers: EmbedEventHandlers,
  tolerance: number = 0,
): EmbedEventDispatcher {
  let activeEmbedId: string | null = null
  let lastPoint: Point = { x: 0, y: 0 }

  return {
    handlePointerMove(result: FlowResult, point: Point) {
      lastPoint = point
      const nextEmbedId = hitTest(result, point, tolerance)

      if (nextEmbedId === activeEmbedId) return

      if (activeEmbedId) {
        handlers.onPointerLeave?.(activeEmbedId, point)
      }

      if (nextEmbedId) {
        handlers.onPointerEnter?.(nextEmbedId, point)
      }

      activeEmbedId = nextEmbedId
    },

    handleClick(result: FlowResult, point: Point) {
      lastPoint = point
      const embedId = hitTest(result, point, tolerance)
      if (embedId) {
        handlers.onClick?.(embedId, point)
      }
    },

    handlePointerLeave() {
      if (!activeEmbedId) return
      handlers.onPointerLeave?.(activeEmbedId, lastPoint)
      activeEmbedId = null
    },
  }
}
