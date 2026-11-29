import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { gappedArc, gaugeGapPlugin } from '../utils/gaugeGaps.ts'

const arc = (startAngle, endAngle, innerRadius = 110, outerRadius = 126) =>
  ({ startAngle, endAngle, circumference: endAngle - startAngle, innerRadius, outerRadius })
const ring = (index) => ({ index, start: -3, end: 0 })
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`)

test('each ring gives up half of the gap between them', () => {
  const outer = gappedArc(arc(-3, 0, 126, 142), ring(0), 4)
  const inner = gappedArc(arc(-3, 0, 110, 126), ring(1), 4)

  assert.deepEqual([outer.innerRadius, outer.outerRadius], [128, 142])
  assert.deepEqual([inner.innerRadius, inner.outerRadius], [110, 124])
})

test('sections are trimmed where they meet but not at the ends of the gauge', () => {
  const first = gappedArc(arc(-3, -2), ring(1), 4)
  const middle = gappedArc(arc(-2, -1), ring(1), 4)
  const last = gappedArc(arc(-1, 0), ring(1), 4)
  const trim = 2 / 117

  assert.equal(first.startAngle, -3)
  close(first.endAngle, -2 - trim)
  close(middle.startAngle, -2 + trim)
  close(middle.endAngle, -1 - trim)
  close(middle.circumference, 1 - 2 * trim)
  assert.equal(last.endAngle, 0)
})

test('the gap is the same width beside large and small sections', () => {
  const large = gappedArc(arc(-3, -1), ring(1), 4)
  const small = gappedArc(arc(-1, -0.8), ring(1), 4)

  close(-1 - large.endAngle, small.startAngle + 1)
})

test('trimming leaves a small section wide enough to see', () => {
  // The inner ring is drawn between radii 110 and 124, so 117 at its middle.
  const small = gappedArc(arc(-2, -2 + 4 / 117), ring(1), 4)
  const tiny = gappedArc(arc(-2, -1.999), ring(1), 4)

  close(small.circumference, 2 / 117)
  close(tiny.circumference, 0.001)
})

test('shapes are only changed while drawing, and empty sections are left alone', () => {
  const arcs = [arc(-3, -1), arc(-1, 0), arc(0, 0)]
  const before = arcs.map(each => ({ ...each }))
  const chart = { getDatasetMeta: () => ({ data: arcs }) }
  const plugin = gaugeGapPlugin()

  plugin.beforeDatasetDraw(chart, { index: 1 })
  assert.ok(arcs[0].endAngle < -1)
  assert.ok(arcs[1].startAngle > -1)
  // The empty section does not count as something to leave a gap for.
  assert.equal(arcs[1].endAngle, 0)
  assert.deepEqual(arcs[2], before[2])
  plugin.afterDatasetDraw()
  assert.deepEqual(arcs, before)
})

test('the home gauge uses the gaps and one corner radius for both rings', async () => {
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')

  assert.match(homePage, /<Doughnut [^>]*:plugins="gaugePlugins"/)
  assert.equal(homePage.match(/borderRadius: ARC_RADIUS/g)?.length, 2)
})
