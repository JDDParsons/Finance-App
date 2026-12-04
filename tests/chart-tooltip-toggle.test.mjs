import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { createTooltipToggle } from '../utils/chartTooltipToggle.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

function setup() {
  const shown = { tooltip: [], chart: [] }
  const chart = {
    tooltip: {
      setActiveElements: elements => { shown.tooltip = elements },
      getActiveElements: () => shown.tooltip,
    },
    setActiveElements: elements => { shown.chart = elements },
    update: () => {},
  }
  const toggle = createTooltipToggle(task => task())
  const tap = elements => toggle.onClick({ x: 1, y: 2 }, elements, chart)
  return { shown, toggle, tap }
}
// One element for each of a line chart's lines at a day.
const day = index => [0, 1].map(datasetIndex => ({ datasetIndex, index, element: {} }))
const at = index => [{ datasetIndex: 0, index }, { datasetIndex: 1, index }]

test('a second tap on the same day closes the tooltip, and a third reopens it', () => {
  const { shown, tap } = setup()

  tap(day(4))
  assert.deepEqual(shown, { tooltip: at(4), chart: at(4) })
  tap(day(4))
  assert.deepEqual(shown, { tooltip: [], chart: [] })
  tap(day(4))
  assert.deepEqual(shown.tooltip, at(4))
})

test('tapping another day moves the tooltip there', () => {
  const { shown, tap } = setup()

  tap(day(4))
  tap(day(5))
  assert.deepEqual(shown.tooltip, at(5))
})

test('after a reset, a tap on the same day opens the tooltip', () => {
  const { shown, toggle, tap } = setup()

  tap(day(4))
  shown.tooltip = []
  toggle.reset()
  tap(day(4))
  assert.deepEqual(shown.tooltip, at(4))
})

test('a tap on nothing closes an open tooltip or does nothing', () => {
  const { shown, tap } = setup()

  tap([])
  assert.deepEqual(shown.tooltip, [])
  tap(day(4))
  tap([])
  assert.deepEqual(shown.tooltip, [])
})

test('after the tooltip closes by itself, tapping the same place opens it again', () => {
  const tasks = []
  const shown = []
  const chart = {
    setActiveElements: elements => { shown.push(elements.length) },
    update: () => {},
  }
  const toggle = createTooltipToggle(task => tasks.push(task))

  toggle.onClick({}, day(2), chart)
  // A tap away from the lines: nothing is under the pointer.
  toggle.onHover({}, [])
  toggle.onClick({}, [], chart)
  toggle.onHover({}, day(2))
  toggle.onClick({}, day(2), chart)

  assert.equal(tasks.length, 0)
  assert.deepEqual(shown, [day(2).length, day(2).length])
})

test('closing waits until Chart.js has finished with the click', () => {
  const tasks = []
  let cleared = false
  const chart = {
    setActiveElements: elements => { cleared = elements.length === 0 },
    update: () => {},
  }
  const toggle = createTooltipToggle(task => tasks.push(task))

  toggle.onClick({}, day(1), chart)
  toggle.onClick({}, day(1), chart)
  assert.equal(cleared, false)
  tasks[0]()
  assert.equal(cleared, true)
})

test('a tap that misses every element closes the tooltip, even outside the drawing area', () => {
  const { shown, toggle, tap } = setup()
  const chart = (hits) => ({
    getElementsAtEventForMode: () => hits,
    tooltip: { setActiveElements: elements => { shown.tooltip = elements } },
    setActiveElements: elements => { shown.chart = elements },
  })

  tap(day(4))
  const onElement = { event: { type: 'click' } }
  toggle.closeOutside.afterEvent(chart(day(4)), onElement)
  toggle.closeOutside.afterEvent(chart([]), { event: { type: 'mousemove' } })
  assert.deepEqual(shown.tooltip, at(4))

  const away = { event: { type: 'click' } }
  toggle.closeOutside.afterEvent(chart([]), away)
  assert.deepEqual(shown, { tooltip: [], chart: [] })
  assert.equal(away.changed, true)
  tap(day(4))
  assert.deepEqual(shown.tooltip, at(4))
})

test('the savings chart closes its tooltip on a second tap', async () => {
  const page = await read('app/pages/savings/index.vue')

  assert.match(page, /onClick: barTooltip\.onClick,\s+onHover: barTooltip\.onHover,/)
  assert.match(page, /watch\(chartSpan, barTooltip\.reset\)/)
  assert.match(page, /:plugins="\[barTooltip\.closeOutside\]"/)
})

test('both home charts close their tooltips on a second tap', async () => {
  const homePage = await read('app/pages/home.vue')
  const trends = await read('app/components/home/CumulativeSpendingChart.vue')

  assert.match(homePage, /createTooltipToggle\(\)/)
  assert.match(trends, /createTooltipToggle\(\)/)
  assert.match(trends, /onClick: tooltipToggle\.onClick/)
})
