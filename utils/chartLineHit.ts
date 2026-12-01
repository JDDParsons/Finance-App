export interface LinePoint {
  x: number
  y: number
  // Chart.js marks days without a value as skipped
  skip?: boolean
}

// How close, in pixels, a tap must be to a line. Wide enough for a fingertip.
export const LINE_HIT_DISTANCE = 14

function distanceToSegment(target: LinePoint, from: LinePoint, to: LinePoint) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  const along = length
    ? Math.min(Math.max(((target.x - from.x) * dx + (target.y - from.y) * dy) / length, 0), 1)
    : 0
  return Math.hypot(target.x - from.x - along * dx, target.y - from.y - along * dy)
}

// How far the tap is from the nearest part of a line, and the day closest across
// to the tap there. The line is measured as straight pieces between days, which
// stays close to a gently curved line.
function nearestOnLine(points: LinePoint[], target: LinePoint) {
  let best: { distance: number, day: number } | null = null

  for (let index = 0; index < points.length; index++) {
    const from = points[index]!
    if (from.skip) continue
    const next = points[index + 1]
    // The last point, or one before a gap, is measured on its own.
    const joined = next && !next.skip
    const to = joined ? next : from
    const distance = distanceToSegment(target, from, to)
    if (best && distance >= best.distance) continue
    const nextIsCloser = joined && Math.abs(to.x - target.x) < Math.abs(from.x - target.x)
    best = { distance, day: nextIsCloser ? index + 1 : index }
  }

  return best
}

/**
 * The day picked by tapping a chart's line. Null when the tap is not close
 * enough, or is closer to one of the other lines, so that tapping a line that
 * runs alongside does not count.
 */
export function dayNearLine(
  points: LinePoint[],
  target: LinePoint,
  otherLines: LinePoint[][] = [],
  maxDistance = LINE_HIT_DISTANCE
) {
  const hit = nearestOnLine(points, target)
  if (!hit || hit.distance > maxDistance) return null
  const onAnother = otherLines.some(other => (nearestOnLine(other, target)?.distance ?? Infinity) < hit.distance)
  return onAnother ? null : hit.day
}

// The space above a point that the tooltip and its arrow need
export const TOOLTIP_ROOM = 62

/**
 * Where a tooltip goes for one point: its arrow at the point, and the box above
 * it, or below when the point is too near the top. Left to itself, Chart.js lays
 * the box over the point, with no arrow, when it fits on neither side.
 */
export function tooltipAtPoint(point: { x: number, y: number }) {
  return { x: point.x, y: point.y, yAlign: point.y < TOOLTIP_ROOM ? 'top' as const : 'bottom' as const }
}
