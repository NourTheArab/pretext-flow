<div align="center">

# pretext-flow

**Embed anything in text, now without the geometry code.**

The missing abstraction layer for [@chenglou/pretext](https://github.com/chenglou/pretext).

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![npm version](https://img.shields.io/npm/v/pretext-flow.svg)](https://www.npmjs.com/package/pretext-flow)
[![Built on Pretext](https://img.shields.io/badge/built%20on-pretext-e8a44a.svg)](https://github.com/chenglou/pretext)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)

[Live Demo](https://nourthearab.com/pretext-flow-demo/) · [npm](https://www.npmjs.com/package/pretext-flow) · [GitHub](https://github.com/nourthearab/pretext-flow)

</div>

---

## Why this exists

Pretext changed how text works on the web. It measures and positions text without touching the DOM, hundreds of times faster than traditional methods. But Pretext is a *measurement engine*. It tells you where characters go. It doesn't know about the things you want to put *between* them.

Every Pretext demo that embeds objects in text (the [Bun mascot](https://x.com/bunjavascript/status/2038113201246908503), the [Situational Awareness layout](https://x.com/Yuchenj_UW/status/2038303942606803178) and the [editorial engine](https://chenglou.me/pretext/editorial-engine/)) writes its own collision code from scratch. Circle intersection math. Interval carving. Line-by-line obstacle routing. 200 to 400 lines, every time, for every demo.

pretext-flow is that code, written once, tested, and published.

## What it does

```
┌──────────────────────────────────┐
│ Text text text text text text    │
│ text text text ┌──────┐ text     │
│ text text text │ logo │ text     │
│ text text text └──────┘ text     │
│ text text text text text text    │
└──────────────────────────────────┘
```

You give pretext-flow your text, your font, your container width, and an array of shapes to embed. It gives you back an array of positioned text lines with exact `x`, `y`, `width` values, and resolved bounding rects for each embed. You render the result however you want: Canvas, SVG, DOM, WebGL.

One function call. No geometry code. No collision math.

```ts
import { flowLayout } from 'pretext-flow'

const result = flowLayout({
  text: article,
  font: '18px Georgia',
  width: 600,
  lineHeight: 26,
  embeds: [
    {
      id: 'logo',
      shape: { type: 'circle', radius: 50 },
      position: { type: 'flow', paragraph: 1, progress: 0.4, side: 'right' },
      margin: 16,
    },
  ],
})

// result.lines  → positioned text lines
// result.embeds → resolved embed rects
// result.height → total content height
```

## The bigger picture

Print magazines have done this for a hundred years. Text flows around photographs, illustrations, pull quotes, and advertisements. The reader's eye moves naturally around the embedded content. It feels designed, not interrupted.

The web never had this. CSS `float` is static. CSS `shape-outside` requires alpha masks and doesn't respond to interaction. Every "text wrapping around an image" solution on the web is a hack built on top of layout primitives that were never designed for it.

Pretext removed the performance barrier. pretext-flow removes the complexity barrier. Together they make magazine-style text flow a first-class web capability, interactive and real-time, at 60fps.

This opens doors that didn't exist before:

- **Editorial layouts** where text wraps organically around photographs, charts, and illustrations
- **Branded content** where a company's logo or product lives inside the reading flow, not beside it
- **In-text interactive widgets** that readers engage with while reading, not in a separate block
- **Accessible advertising** that exists within the content experience rather than interrupting it
- **Creative typography** where text flows around animated shapes, user-controlled objects, or generative art

## Install

```bash
npm install pretext-flow @chenglou/pretext
```

`@chenglou/pretext` is a peer dependency. You bring your own version.

## Shapes

Text flows around shapes. Four types are supported:

```ts
// Circle: logos, avatars, icons
{ type: 'circle', radius: 50 }

// Rectangle: images, cards, banners
{ type: 'rect', width: 200, height: 120 }

// Ellipse: organic, asymmetric shapes
{ type: 'ellipse', radiusX: 80, radiusY: 40 }

// Polygon: arbitrary outlines (normalized 0-1 points)
{
  type: 'polygon',
  width: 200,
  height: 200,
  points: [
    { x: 0.5, y: 0 },
    { x: 1, y: 0.5 },
    { x: 0.5, y: 1 },
    { x: 0, y: 0.5 },
  ],
}
```

## Positioning

Two modes for placing embeds:

**Absolute** positions the embed at exact pixel coordinates. Good for draggable elements or fixed layouts.

```ts
position: { type: 'absolute', x: 300, y: 100 }
```

**Flow** anchors the embed relative to a paragraph's vertical extent. Good for editorial layouts where content length varies.

```ts
position: {
  type: 'flow',
  paragraph: 0,       // which paragraph (split by \n)
  progress: 0.4,      // 40% down the paragraph
  side: 'right',      // 'left' | 'right' | 'center'
}
```

## Rendering

pretext-flow is **renderer-agnostic**. It returns data. You draw it.

**Canvas:**

```ts
const { lines, embeds } = flowLayout(config)

for (const line of lines) {
  ctx.fillText(line.text, line.x, line.y + lineHeight)
}
for (const embed of embeds) {
  ctx.drawImage(img, embed.rect.x, embed.rect.y, embed.rect.width, embed.rect.height)
}
```

**DOM:**

```ts
for (const line of lines) {
  const span = document.createElement('span')
  span.textContent = line.text
  span.style.cssText = `position:absolute; left:${line.x}px; top:${line.y}px`
  container.appendChild(span)
}
```

**React:**

```tsx
function FlowText({ config }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const { lines } = flowLayout(config)
    const ctx = canvasRef.current.getContext('2d')
    ctx.font = config.font
    for (const line of lines) {
      ctx.fillText(line.text, line.x, line.y + config.lineHeight)
    }
  }, [config])

  return <canvas ref={canvasRef} />
}
```

## Multiple embeds

```ts
flowLayout({
  text: longArticle,
  font: '18px Palatino',
  width: 800,
  lineHeight: 28,
  embeds: [
    {
      id: 'hero-image',
      shape: { type: 'rect', width: 200, height: 150 },
      position: { type: 'flow', paragraph: 0, progress: 0.2, side: 'right' },
      margin: 20,
    },
    {
      id: 'pull-quote',
      shape: { type: 'circle', radius: 30 },
      position: { type: 'flow', paragraph: 2, progress: 0.5, side: 'left' },
      margin: 12,
    },
    {
      id: 'ad-unit',
      shape: { type: 'rect', width: 160, height: 120 },
      position: { type: 'flow', paragraph: 4, progress: 0.3, side: 'right' },
      margin: 16,
      data: { advertiser: 'acme', campaign: 'spring-2026' },
    },
  ],
})
```

## API reference

### `flowLayout(config: FlowConfig): FlowResult`

| Config field   | Type      | Default | Description                           |
| -------------- | --------- | ------- | ------------------------------------- |
| `text`         | `string`  |         | Text content. `\n` = paragraph break  |
| `font`         | `string`  |         | CSS font shorthand                    |
| `width`        | `number`  |         | Column width in px                    |
| `lineHeight`   | `number`  |         | Line height in px                     |
| `embeds`       | `Embed[]` | `[]`    | Objects to embed in the flow          |
| `minSlotWidth` | `number`  | `24`    | Discard text slots narrower than this |
| `paragraphGap` | `number`  | `0`     | Extra spacing between paragraphs (px) |

### `FlowResult`

| Field    | Type              | Description                   |
| -------- | ----------------- | ----------------------------- |
| `lines`  | `FlowLine[]`      | Positioned text lines         |
| `embeds` | `ResolvedEmbed[]` | Resolved embed bounding rects |
| `height` | `number`          | Total content height          |

### Low-level utilities

The geometry primitives are exported for advanced use:

```ts
import { shapeIntervalForBand, carveSlots } from 'pretext-flow'

// Blocked horizontal interval of a shape at a given Y band
const interval = shapeIntervalForBand(shape, rect, bandTop, bandBottom, margin)

// Carve available text slots from a base interval minus blocked intervals
const slots = carveSlots(baseInterval, blockedIntervals, minWidth)
```

## How it works

1. **Split** text into paragraphs at `\n` boundaries
2. **Prepare** each paragraph with Pretext's `prepareWithSegments()`
3. **First pass:** compute each paragraph's vertical extent (without embeds) to resolve `flow` positions
4. **Resolve** each embed's position to an absolute bounding rect
5. **Second pass:** for each text line band:
   - Compute which embeds overlap at this Y
   - Get the blocked horizontal interval for each overlapping shape
   - Carve available text slots from the full column width
   - Call Pretext's `layoutNextLine()` with the widest available slot
   - Record the positioned line
6. **Return** all positioned lines and resolved embed rects

All text measurement goes through Pretext. Zero DOM reads. Zero reflows.

## Performance

Tested in-browser against real Pretext, no mocks:

| Scenario                         | Result                    |
| -------------------------------- | ------------------------- |
| 10,000 words + 3 embeds          | ~1,200 lines in ~17ms     |
| 10 simultaneous embeds           | ~90 lines in ~2ms         |
| 60-frame drag simulation         | avg 0.4ms, max 1.0ms      |
| Headroom under 16ms frame budget | 40x                       |

53 unit tests + 17 browser stress tests. [Run them live.](https://nourthearab.com/pretext-flow-demo/)

## Development

Tests use [Bun](https://bun.sh/) as the test runner:

```bash
npm install         # install dependencies
bun test            # run 53 tests (requires Bun)
npx tsc --noEmit    # type-check
npm run build       # compile to dist/
```

Geometry tests (`tests/shapes.test.ts`) are pure math, no browser needed. Flow tests (`tests/flow.test.ts`) use a character-width mock for Pretext since Canvas is browser-only. The [live demo](https://nourthearab.com/pretext-flow-demo/) runs 17 additional stress tests against real Pretext with no mocks.

## Acknowledgments

- [Cheng Lou](https://github.com/chenglou) for [Pretext](https://github.com/chenglou/pretext). The foundation this is built on.
- The `wrap-geometry.ts` patterns in Pretext's demo source informed the collision math.

## License

[MIT](LICENSE)
