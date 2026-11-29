interface GradientChart {
  ctx: {
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
      addColorStop: (offset: number, color: string) => void
    }
  }
  chartArea?: { left: number, right: number, top: number, bottom: number }
}

/**
 * A gradient across a chart's drawing area, left to right or top to bottom, with
 * the colors evenly spaced. Chart.js asks for colors before it has laid the
 * chart out; the first color stands in until then.
 */
export function chartGradient(chart: GradientChart, direction: 'across' | 'down', colors: string[]): any {
  const area = chart.chartArea
  if (!area) return colors[0]

  const gradient = direction === 'across'
    ? chart.ctx.createLinearGradient(area.left, 0, area.right, 0)
    : chart.ctx.createLinearGradient(0, area.top, 0, area.bottom)
  colors.forEach((color, index) => gradient.addColorStop(index / Math.max(colors.length - 1, 1), color))
  return gradient
}
