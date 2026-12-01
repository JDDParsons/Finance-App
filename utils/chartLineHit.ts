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

/**
 * The day picked by tapping near one of a chart's lines: the day closest across
 * to the tap on the nearest line. Null when no line is close enough. Lines are
 * measured as straight pieces between days, which stays close to a gently
 * curved line.
 */
export function dayNearLine(lines: LinePoint[][], target: LinePoint, maxDistance = LINE_HIT_DISTANCE) {
  let best: { distance: number, day: number } | null = null

  for (const points of lines) {
    for (let index = 0; index < points.length; index++) {
      const from = points[index]!
      if (from.skip) continue
      const next = points[index + 1]
      // The last point, or one before a gap, is measured on its own.
      const joined = next && !next.skip
      const to = joined ? next : from
      const distance = distanceToSegment(target, from, to)
      if (distance > maxDistance || (best && distance >= best.distance)) continue
      const nextIsCloser = joined && Math.abs(to.x - target.x) < Math.abs(from.x - target.x)
      best = { distance, day: nextIsCloser ? index + 1 : index }
    }
  }

  return best ? best.day : null
}
