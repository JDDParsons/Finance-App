interface ChartElement {
  datasetIndex: number
  index: number
}

/**
 * Chart.js opens a tooltip when a chart is tapped, but tapping again leaves it
 * open. This makes a second tap on the same place close it. Give `onClick` to
 * the chart's options, and call `reset` when the chart starts showing other data.
 * A chart whose tooltip only opens on some places also needs `onHover`.
 * Add `closeOutside` to the chart's plugins when a tap that misses every element
 * must close the tooltip, including a tap on the legend or an axis.
 */
export function createTooltipToggle(defer: (task: () => void) => void = task => { setTimeout(task, 0) }) {
  let openKey: string | null = null

  function onClick(event: { x?: number | null, y?: number | null }, elements: ChartElement[], chart: any) {
    // A line chart gives one element for each line at the tapped day.
    const tapped: ChartElement[] = elements.length ? elements : chart.tooltip?.getActiveElements() ?? []
    if (!tapped.length) return

    const selected = tapped.map(({ datasetIndex, index }) => ({ datasetIndex, index }))
    const key = selected.map(element => `${element.datasetIndex}:${element.index}`).join()
    const position = { x: event.x ?? 0, y: event.y ?? 0 }

    if (openKey === key) {
      openKey = null
      // Chart.js also handles click events internally. Clear after that handler
      // finishes so it cannot immediately restore the tooltip we just closed.
      defer(() => {
        chart.tooltip?.setActiveElements([], position)
        chart.setActiveElements([])
        chart.update('none')
      })
      return
    }

    openKey = key
    chart.tooltip?.setActiveElements(selected, position)
    chart.setActiveElements(selected)
    chart.update()
  }

  // Chart.js has already closed the tooltip when the pointer is on nothing, so
  // the next tap on the place that was open must open it again.
  function onHover(_event: unknown, elements: ChartElement[]) {
    if (!elements.length) openKey = null
  }

  // Chart.js neither calls `onClick` nor closes the tooltip for a tap outside
  // the drawing area, so this is a plugin, which sees every tap.
  const closeOutside = {
    id: 'closeTooltipOutside',
    afterEvent(chart: any, args: { event: { type: string, x?: number | null, y?: number | null }, changed?: boolean }) {
      const { event } = args
      if (event.type !== 'click') return
      if (chart.getElementsAtEventForMode(event, 'nearest', { intersect: true }, false).length) return

      openKey = null
      chart.tooltip?.setActiveElements([], { x: event.x ?? 0, y: event.y ?? 0 })
      chart.setActiveElements([])
      args.changed = true
    },
  }

  return { onClick, onHover, closeOutside, reset: () => { openKey = null } }
}
