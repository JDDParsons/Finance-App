import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { chartGradient } from '../utils/chartGradient.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

function fakeChart(chartArea) {
  const made = { points: null, stops: [] }
  const ctx = {
    createLinearGradient: (...points) => {
      made.points = points
      return { addColorStop: (...stop) => made.stops.push(stop) }
    },
  }
  return { chart: { ctx, chartArea }, made }
}
const area = { left: 10, right: 210, top: 5, bottom: 105 }

test('a chart gradient runs across or down the drawing area', () => {
  const across = fakeChart(area)
  chartGradient(across.chart, 'across', ['red', 'blue'])
  assert.deepEqual(across.made.points, [10, 0, 210, 0])
  assert.deepEqual(across.made.stops, [[0, 'red'], [1, 'blue']])

  const down = fakeChart(area)
  chartGradient(down.chart, 'down', ['red', 'white', 'blue'])
  assert.deepEqual(down.made.points, [0, 5, 0, 105])
  assert.deepEqual(down.made.stops, [[0, 'red'], [0.5, 'white'], [1, 'blue']])
})

test('the first color stands in until the chart is laid out', () => {
  const { chart, made } = fakeChart(undefined)

  assert.equal(chartGradient(chart, 'across', ['red', 'blue']), 'red')
  assert.equal(made.points, null)
})

test('the calendar and both phone-width charts share one card', async () => {
  const card = await read('app/components/home/GlowCard.vue')
  const calendar = await read('app/components/home/DailySpendingCalendar.vue')
  const homePage = await read('app/pages/home.vue')

  assert.match(card, /rounded-2xl bg-default[^"]*shadow-lg[^"]*ring-green-500\/20/)
  assert.match(card, /radial-gradient/)
  assert.match(calendar, /<HomeGlowCard/)
  assert.equal(homePage.match(/<HomeGlowCard/g)?.length, 2)
  assert.doesNotMatch(homePage, /<UCard/)
})
