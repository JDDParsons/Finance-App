// A diagonally striped fill for chart bars: a colour with thin stripes of a second one.

const SIZE = 8
const STRIPE_WIDTH = 2.5

/** A repeating fill for a canvas. The plain colour stands in where one cannot be made. */
export function stripePattern(color: string, stripe: string): CanvasPattern | string {
  const tile = document.createElement('canvas')
  tile.width = SIZE
  tile.height = SIZE
  const ctx = tile.getContext('2d')
  if (!ctx) return color

  ctx.fillStyle = color
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.strokeStyle = stripe
  ctx.lineWidth = STRIPE_WIDTH
  // The middle line, and the ends of its neighbours, so that the tiles join up
  for (const shift of [-SIZE, 0, SIZE]) {
    ctx.beginPath()
    ctx.moveTo(shift, SIZE)
    ctx.lineTo(shift + SIZE, 0)
    ctx.stroke()
  }
  return ctx.createPattern(tile, 'repeat') ?? color
}
