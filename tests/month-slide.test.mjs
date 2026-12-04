import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { monthSlideDirection, monthSlideKeyframes, slideInMonth } from '../utils/monthSlide.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const october = { year: 2026, month: 10 }

test('later months come from the right and earlier ones from the left', () => {
  assert.equal(monthSlideDirection(october, { year: 2026, month: 11 }), 1)
  assert.equal(monthSlideDirection(october, { year: 2026, month: 9 }), -1)
  assert.equal(monthSlideDirection({ year: 2026, month: 12 }, { year: 2027, month: 1 }), 1)
  assert.equal(monthSlideDirection(october, { year: 2025, month: 11 }), -1)
  assert.equal(monthSlideDirection(october, { ...october }), 0)
})

test('only position and opacity are animated, ending in place', () => {
  const [start, end] = monthSlideKeyframes(-1)

  assert.deepEqual(start, { opacity: 0, transform: 'translateX(-48px)' })
  assert.deepEqual(end, { opacity: 1, transform: 'translateX(0)' })
  assert.equal(monthSlideKeyframes(1)[0].transform, 'translateX(48px)')
})

test('nothing moves for the same month or with reduced motion', async (t) => {
  let animations = 0
  const element = { animate: () => { animations++; return { finished: Promise.resolve() } } }
  let reduced = false
  globalThis.window = { matchMedia: () => ({ matches: reduced }) }
  t.after(() => { delete globalThis.window })

  slideInMonth([element, element], 1)
  assert.equal(animations, 2)
  slideInMonth([element], 0)
  reduced = true
  slideInMonth([element], -1)
  assert.equal(animations, 2)
})

test('only the box around the sliding content is clipped, until every slide in it has ended', async (t) => {
  const endings = []
  const box = { style: { overflowX: '' } }
  const element = {
    parentElement: box,
    animate: () => ({ finished: new Promise((resolve, reject) => endings.push({ resolve, reject })) }),
  }
  globalThis.window = { matchMedia: () => ({ matches: false }) }
  // No document: the slide must not touch the page itself.
  t.after(() => { delete globalThis.window })
  const settle = () => new Promise(resolve => setImmediate(resolve))

  slideInMonth([element, element], 1)
  assert.equal(box.style.overflowX, 'clip')
  endings[0].resolve()
  await settle()
  assert.equal(box.style.overflowX, 'clip')
  // A cancelled slide counts as ended too.
  endings[1].reject(new Error('cancelled'))
  await settle()
  assert.equal(box.style.overflowX, '')
})

test('the slide never changes page-wide styles', async () => {
  const source = await read('utils/monthSlide.ts')

  assert.doesNotMatch(source, /documentElement|document\.body/)
})

test('only a month picked with the buttons slides, so launching on a saved month does not', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /let pickedMonthKey: number \| null = null/)
  assert.match(picker, /if \(to === pickedMonthKey && heading\.value\) slideInMonth/)
  assert.match(picker, /if \(to !== pickedMonthKey\) return\s+slideInMonth/)
  assert.match(picker, /pickedMonthKey = monthKey\(target\)\s+pending\.value = target/)
})

test('every page with the month picker marks what slides', async () => {
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'breakdown/index']) {
    const source = await read(`app/pages/${page}.vue`)
    assert.match(source, /<MonthSelector \/>[\s\S]*data-month-content/, page)
  }
})
