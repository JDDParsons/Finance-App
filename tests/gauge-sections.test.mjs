import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { groupSmallSections, otherMemberLines } from '../utils/gaugeSections.ts'

// With a gauge of 1000, a section needs 45 to keep its shape.
const section = (label, amount) => ({ label, amount, color: label })
const summary = sections => sections.map(({ label, amount }) => [label, amount])

test('sections large enough to keep their shape are only sorted', () => {
  const result = groupSmallSections([section('b', 45), section('a', 500)], 1000)

  assert.deepEqual(summary(result), [['a', 500], ['b', 45]])
})

test('small sections are grouped as Other at the end', () => {
  const result = groupSmallSections(
    [section('d', 20), section('a', 500), section('c', 30), section('b', 100)],
    1000,
  )

  assert.deepEqual(summary(result), [['a', 500], ['b', 100], ['Other', 50]])
  assert.deepEqual(result.at(-1).members, [{ label: 'c', amount: 30 }, { label: 'd', amount: 20 }])
})

test('Other takes the next smallest until it is large enough', () => {
  const result = groupSmallSections([section('a', 500), section('b', 100), section('c', 5)], 1000)

  assert.deepEqual(summary(result), [['a', 500], ['Other', 105]])
  assert.deepEqual(result.at(-1).members.map(member => member.label), ['b', 'c'])
})

test('Other can be larger than a section kept by name', () => {
  const small = ['b', 'c', 'd'].map(label => section(label, 40))
  const result = groupSmallSections([section('a', 50), ...small], 1000)

  assert.deepEqual(summary(result), [['a', 50], ['Other', 120]])
})

test('a section with nothing to group it with keeps its name', () => {
  assert.deepEqual(summary(groupSmallSections([section('a', 5)], 1000)), [['a', 5]])
})

test('sections that are all small are still grouped', () => {
  const result = groupSmallSections([section('a', 10), section('b', 5)], 1000)

  assert.deepEqual(summary(result), [['Other', 15]])
})

test('empty sections are left out', () => {
  assert.deepEqual(summary(groupSmallSections([section('a', 500), section('b', 0)], 1000)), [['a', 500]])
  assert.deepEqual(groupSmallSections([], 0), [])
})

test('the list of what Other holds stays short', () => {
  const members = count => Array.from({ length: count }, (_, index) => ({ label: `b${index}`, amount: index }))
  const format = amount => `$${amount}`

  assert.deepEqual(otherMemberLines(members(2), format), ['b0: $0', 'b1: $1'])
  assert.equal(otherMemberLines(members(5), format).at(-1), 'b4: $4')
  assert.deepEqual(otherMemberLines(members(7), format).slice(3), ['b3: $3', 'and 3 more'])
})

test('the home gauge groups its budgets and lists what Other holds', async () => {
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')

  assert.match(homePage, /groupSmallSections\(/)
  assert.match(homePage, /afterBody:[\s\S]*?otherMemberLines\(/)
})
