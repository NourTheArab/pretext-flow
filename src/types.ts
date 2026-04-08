// ── Core types for flowtxt ──────────────────────────────────────

/** A 2D point. */
export type Point = { x: number; y: number }

/** An axis-aligned rectangle. */
export type Rect = { x: number; y: number; width: number; height: number }

/** A horizontal interval on one line band. */
export type Interval = { left: number; right: number }

// ── Shapes ─────────────────────────────────────────────────────

export type CircleShape = {
  type: 'circle'
  radius: number
}

export type RectShape = {
  type: 'rect'
  width: number
  height: number
  borderRadius?: number
}

export type PolygonShape = {
  type: 'polygon'
  /** Normalized points (0–1 range) — will be scaled to width × height. */
  points: Point[]
  /** Pixel width of the polygon bounding box. */
  width: number
  /** Pixel height of the polygon bounding box. */
  height: number
}

export type EllipseShape = {
  type: 'ellipse'
  radiusX: number
  radiusY: number
}

export type Shape = CircleShape | RectShape | PolygonShape | EllipseShape

// ── Embed placement ────────────────────────────────────────────

export type AbsolutePosition = {
  type: 'absolute'
  x: number
  y: number
}

export type FlowPosition = {
  type: 'flow'
  /**
   * Which paragraph (0-indexed) to anchor to.
   * Paragraphs are split by `\n`.
   */
  paragraph: number
  /**
   * Fractional progress through the paragraph's vertical extent (0–1).
   * 0.5 = vertically centered within that paragraph's lines.
   */
  progress: number
  /**
   * Which side of the column to place the embed on.
   * 'left' | 'right' | 'center'
   */
  side: 'left' | 'right' | 'center'
}

export type EmbedPosition = AbsolutePosition | FlowPosition

// ── Embed definition ───────────────────────────────────────────

export type Embed = {
  /** Unique id for this embed (used in results). */
  id: string
  /** Collision shape — text flows around this. */
  shape: Shape
  /** Where to place the embed. */
  position: EmbedPosition
  /**
   * Extra breathing room (px) around the shape
   * where text will not be placed.
   * @default 12
   */
  margin?: number
  /** Arbitrary user data passed through to results. */
  data?: unknown
}

// ── Flow configuration ─────────────────────────────────────────

export type FlowConfig = {
  /** The text content. Newlines (`\n`) delimit paragraphs. */
  text: string
  /** CSS font shorthand, e.g. `'16px Georgia'`. */
  font: string
  /** Available width for the text column (px). */
  width: number
  /** Line height in pixels. */
  lineHeight: number
  /** Embeds to place within the text flow. */
  embeds?: Embed[]
  /**
   * Minimum usable text slot width (px).
   * Slots narrower than this are discarded.
   * @default 24
   */
  minSlotWidth?: number
  /**
   * Gap between paragraphs (px).
   * @default 0
   */
  paragraphGap?: number
}

// ── Flow results ───────────────────────────────────────────────

export type FlowLine = {
  /** The text content of this line. */
  text: string
  /** X offset of this line within the column. */
  x: number
  /** Y position of the top of this line. */
  y: number
  /** Rendered width of this line (px). */
  width: number
  /** Available slot width that was given to Pretext for this line. */
  slotWidth: number
  /** Which paragraph (0-indexed) this line belongs to. */
  paragraph: number
}

export type ResolvedEmbed = {
  /** The embed id. */
  id: string
  /** Computed bounding rect in the flow coordinate space. */
  rect: Rect
  /** The original embed definition. */
  embed: Embed
}

export type FlowResult = {
  /** All positioned text lines. */
  lines: FlowLine[]
  /** Resolved embed positions and bounding rects. */
  embeds: ResolvedEmbed[]
  /** Total height of the laid-out content. */
  height: number
}
