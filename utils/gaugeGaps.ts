export const GAUGE_GAP_PX = 4

export interface ArcShape {
  startAngle: number
  endAngle: number
  circumference: number
  innerRadius: number
  outerRadius: number
}

// Angles this close to the end of a ring count as being at it.
const EPSILON = 0.001
// A small budget stays visible: trimming leaves a section at least this wide, and
// one already thinner is not trimmed.
const MIN_WIDTH_PX = 2

/**
 * How to draw one section of a two-ring gauge so that there is an even gap
 * between neighbouring sections and between the rings. Ring 0 is the outer one.
 * Each ring gives up half the gap between them. The two flat ends of the gauge
 * are left where they are.
 */
export function gappedArc(
  arc: ArcShape,
  ring: { index: number, start: number, end: number },
  gap = GAUGE_GAP_PX,
): ArcShape {
  const innerRadius = arc.innerRadius + (ring.index === 0 ? gap / 2 : 0)
  const outerRadius = arc.outerRadius - (ring.index === 0 ? 0 : gap / 2)
  const midRadius = (innerRadius + outerRadius) / 2
  const width = arc.endAngle - arc.startAngle
  const spare = midRadius > 0 ? Math.max(width - MIN_WIDTH_PX / midRadius, 0) : 0
  const trim = midRadius > 0 ? Math.min(gap / 2 / midRadius, spare / 2) : 0

  const startAngle = arc.startAngle + (arc.startAngle > ring.start + EPSILON ? trim : 0)
  const endAngle = arc.endAngle - (arc.endAngle < ring.end - EPSILON ? trim : 0)

  return { startAngle, endAngle, circumference: endAngle - startAngle, innerRadius, outerRadius }
}

/**
 * A Chart.js plugin that draws the gaps. The sections keep their own shapes
 * outside of drawing, so values, animation and tap areas are unaffected.
 * (Chart.js's `spacing` option gives wider gaps beside larger sections.)
 */
export function gaugeGapPlugin() {
  const originals = new Map<any, ArcShape>()

  return {
    id: 'gaugeGaps',
    beforeDatasetDraw(chart: any, args: { index: number }) {
      const arcs: any[] = chart.getDatasetMeta(args.index).data
      const shown = arcs.filter(arc => arc.circumference > 0)
      const start = Math.min(...shown.map(arc => arc.startAngle))
      const end = Math.max(...shown.map(arc => arc.endAngle))

      for (const arc of shown) {
        const { startAngle, endAngle, circumference, innerRadius, outerRadius } = arc
        const original = { startAngle, endAngle, circumference, innerRadius, outerRadius }
        originals.set(arc, original)
        Object.assign(arc, gappedArc(original, { index: args.index, start, end }))
      }
    },
    afterDatasetDraw() {
      for (const [arc, original] of originals) Object.assign(arc, original)
      originals.clear()
    },
  }
}
