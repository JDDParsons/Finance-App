import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { allocationSlices, LEFT_TO_BUDGET_COLOR } from '../utils/allocationPie.ts'

const budget = (name, amount, color) => ({ name, color, currentPeriod: { amount } })

test('budgets are sliced largest first, and unbudgeted income comes last', () => {
  const slices = allocationSlices([budget('Food', 500, '#111111'), budget('Rent', '2000', '#222222')], 3000)

  assert.deepEqual(slices.map(slice => [slice.label, slice.amount, slice.color]), [
    ['Rent', 2000, '#222222cc'],
    ['Food', 500, '#111111cc'],
    ['Left to budget', 500, LEFT_TO_BUDGET_COLOR],
  ])
})

test('budgets that reach or pass the income fill the pie', () => {
  for (const income of [1000, 800, 0]) {
    const slices = allocationSlices([budget('Rent', 700, '#222222'), budget('Food', 300, '#111111')], income)
    assert.deepEqual(slices.map(slice => slice.label), ['Rent', 'Food'], String(income))
  }
})

test('budgets without an amount are left out, and one without a colour gets one', () => {
  const slices = allocationSlices([budget('Empty', 0), { name: 'Unset' }, budget('Fun', 100)], 0)

  assert.deepEqual(slices.map(slice => slice.label), ['Fun'])
  assert.match(slices[0].color, /^#[0-9a-f]{6}cc$/)
})

test('small budgets share one slice, which keeps their names', () => {
  const slices = allocationSlices([budget('Rent', 940), budget('Pets', 30), budget('Gifts', 30)], 1000)

  assert.deepEqual(slices.map(slice => slice.label), ['Rent', 'Other'])
  assert.deepEqual(slices[1].members.map(member => member.label), ['Pets', 'Gifts'])
})

test('nothing budgeted and no income leaves no slices, and income alone is all left', () => {
  assert.deepEqual(allocationSlices([], 0), [])
  assert.deepEqual(allocationSlices([], 400).map(slice => slice.label), ['Left to budget'])
})

test('the allocation pie is on Home and no longer on the budgets page', async () => {
  const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
  const card = await read('app/components/home/BudgetAllocationCard.vue')

  assert.match(card, /<GlowCard title="Budget allocation"[\s\S]*<Pie v-else/)
  assert.doesNotMatch(await read('app/pages/budgets/index.vue'), /Allocation/)
})
