import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { describeAllocation, describeIncomeTarget, describeSavings } from '../utils/pageHeroes.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const november = { monthName: 'November' }

test('says how much income is left to budget', () => {
  assert.deepEqual(describeAllocation({ ...november, income: 3200, allocated: 2550 }), {
    label: 'Left to budget in November',
    amount: 650,
    caption: '$2,550 of $3,200 allocated',
    warning: false,
  })
})

test('warns when the budgets add up to more than the income', () => {
  const result = describeAllocation({ ...november, income: 0, allocated: 2550 })
  assert.equal(result.label, 'Over budget in November')
  assert.equal(result.amount, -2550)
  assert.equal(result.warning, true)
  assert.equal(describeAllocation({ ...november, income: 100, allocated: 100.3 }).warning, false)
})

test('says what income is still expected, without a warning', () => {
  assert.deepEqual(describeIncomeTarget({ ...november, planned: 3200, received: 3000 }), {
    label: 'Still expected in November',
    amount: 200,
    caption: '$3,000 of $3,200 received',
    warning: false,
  })
  const above = describeIncomeTarget({ ...november, planned: 3000, received: 3200 })
  assert.equal(above.label, 'Above target in November')
  assert.equal(above.amount, 200)
})

test('words savings as a projection only while the month is under way', () => {
  assert.deepEqual(describeSavings({ total: 5827.4, since: 'June', through: 'November' }), {
    label: 'You could save',
    amount: 5827,
    caption: 'June to the end of November, based on your budgets',
    warning: false,
  })
  assert.deepEqual(describeSavings({ total: 900, since: 'June', through: null }), {
    label: 'You saved',
    amount: 900,
    caption: 'Since June',
    warning: false,
  })
  assert.equal(describeSavings({ total: -50, since: 'June', through: 'November' }).label, 'On track to overspend')
  assert.equal(describeSavings({ total: -50, since: 'June', through: null }).label, 'You overspent')
  assert.equal(describeSavings({ total: -0.2, since: 'June', through: null }).warning, false)
})

test('the budgets, cash flow and savings pages are headed by the same card as Home', async () => {
  for (const page of ['budgets', 'cashflow', 'savings']) {
    const source = await read(`app/pages/${page}/index.vue`)
    assert.match(source, /<HeroCard[\s\S]*?<HomeCountUpAmount/, page)
    assert.match(source, /<SegmentedControl/, page)
  }
  assert.match(await read('app/components/home/RemainingCard.vue'), /<HeroCard/)
})
