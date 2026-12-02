import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { countUpValue, describeRemaining, formatWholeDollars } from '../utils/remainingFunds.ts'

const november = { monthName: 'November' }

test('says what is left for the month', () => {
  assert.deepEqual(describeRemaining({ ...november, income: 5000, expenses: 3765.6 }), {
    amount: 1234,
    isOverspent: false,
    label: 'Remaining for November',
  })
})

test('says by how much the month is overspent', () => {
  const result = describeRemaining({ ...november, income: 1000, expenses: 1250 })
  assert.equal(result.amount, -250)
  assert.equal(result.isOverspent, true)
  assert.equal(result.label, 'Overspent in November')
  assert.equal(formatWholeDollars(result.amount), '$250')
})

test('an amount that rounds to nothing is not overspent', () => {
  const result = describeRemaining({ ...november, income: 100, expenses: 100.3 })
  assert.equal(result.amount, 0)
  assert.equal(Object.is(result.amount, 0), true)
  assert.equal(result.isOverspent, false)
})

test('formats whole dollars with separators and no sign', () => {
  assert.equal(formatWholeDollars(1234567.4), '$1,234,567')
  assert.equal(formatWholeDollars(-1234.6), '$1,235')
})

test('counts from one amount to another and stops on it', () => {
  assert.equal(countUpValue(0, 1000, 0), 0)
  assert.equal(countUpValue(0, 1000, 0.5), 875)
  assert.equal(countUpValue(0, 1000, 1), 1000)
  assert.equal(countUpValue(0, 1000, 3), 1000)
  assert.equal(countUpValue(400, 100, -1), 400)
})

test('the home page shows the remaining card under the month picker, with the chart figures', async () => {
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')

  assert.match(homePage, /<MonthSelector[\s\S]*?<HomeRemainingCard[\s\S]*?Expenses and income/)
  assert.match(homePage, /:income="donutIncome\.amount"\s+:expenses="totalExpenses"/)
})

test('the card and the gauge totals count with the same component', async () => {
  const card = await readFile(new URL('../app/components/home/RemainingCard.vue', import.meta.url), 'utf8')
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')

  assert.match(card, /<HomeCountUpAmount :amount="remaining\.amount" \/>/)
  assert.match(homePage, /<HomeCountUpAmount :amount="store\.loading \? null : figure\.amount" \/>/)
  // Keyed by id: the income label changes between months, which must not restart its count
  assert.match(homePage, /:key="figure\.id"/)
})

test('the figures and tree stay still for reduced motion', async () => {
  const countUp = await readFile(new URL('../app/components/home/CountUpAmount.vue', import.meta.url), 'utf8')
  const tree = await readFile(new URL('../app/components/home/MoneyTree.vue', import.meta.url), 'utf8')

  assert.match(countUp, /prefers-reduced-motion: reduce/)
  assert.match(tree, /@media \(prefers-reduced-motion: no-preference\) \{/)
})

test('the remaining card is green on white, with the tree on the left and the amount on the right', async () => {
  const card = await readFile(new URL('../app/components/home/RemainingCard.vue', import.meta.url), 'utf8')
  const greeting = await readFile(new URL('../app/components/home/Greeting.vue', import.meta.url), 'utf8')

  // White card, green text, and orange while overspent
  assert.match(card, /bg-white[^"]*dark:bg-gray-900/)
  // Not white in dark mode: a dark card, with lighter green or orange text
  assert.match(card, /dark:text-amber-400/)
  assert.match(card, /dark:text-green-400/)
  assert.match(card, /text-amber-600[^']*'\s*:\s*'text-green-700/)
  assert.doesNotMatch(card, /text-white|from-green-500|from-amber-500|bg-linear-to-br/)
  // The tree is at the left edge and the text is kept clear of it on the left
  assert.match(card, /<HomeMoneyTree[^>]*class="[^"]*\bleft-2\b/)
  assert.doesNotMatch(card, /<HomeMoneyTree[^>]*class="[^"]*\bright-2\b/)
  assert.match(card, /pl-28 text-right/)
  // The greeting no longer uses colours meant for a dark card, and is neutral, not green
  assert.doesNotMatch(greeting, /text-white|amber-200|indigo-100/)
  assert.match(greeting, /text-gray-900 dark:text-gray-100/)
  assert.match(greeting, /text-gray-500 dark:text-gray-400">\{\{ formatLongDate/)
  // The tree takes the card's text colour, so it matches the amount beside it
  assert.doesNotMatch(card, /<HomeMoneyTree[^>]*text-(green|orange)/)
  // A faint tint behind the tree
  assert.match(card, /rgb\(34_197_94\/0\.09\)/)
})

test('an overspent month turns the carousel cards\' shadows the warning colour too', async () => {
  const glow = await readFile(new URL('../app/components/GlowCard.vue', import.meta.url), 'utf8')
  const allocation = await readFile(new URL('../app/components/home/BudgetAllocationCard.vue', import.meta.url), 'utf8')
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')
  const card = await readFile(new URL('../app/components/home/RemainingCard.vue', import.meta.url), 'utf8')

  // The warning is amber-orange, not the red-looking deeper orange
  assert.doesNotMatch(card, /orange-(600|500|400)/)
  assert.match(glow, /warning \? 'shadow-amber-500\/30' : 'shadow-emerald-600\/15'/)
  assert.match(allocation, /<GlowCard[^>]*:warning="warning"/)
  // The same test as the remaining card, and every card of the carousel gets it
  assert.match(homePage, /const isOverspent = computed\(\(\) => !store\.loading && describeRemaining\(/)
  assert.equal((homePage.match(/:warning="isOverspent"/g) ?? []).length, 3)
})

test('the tree and the text are filled with a gradient from the card\'s tone colours', async () => {
  const card = await readFile(new URL('../app/components/home/RemainingCard.vue', import.meta.url), 'utf8')
  const tree = await readFile(new URL('../app/components/home/MoneyTree.vue', import.meta.url), 'utf8')

  // The gauge's own gradients, a little deeper at the start on white: green, and
  // amber to orange while overspent
  assert.match(card, /\[--tone-from:#22c55e\] \[--tone-to:#047857\][^']*dark:\[--tone-from:#4ade80\] dark:\[--tone-to:#059669\]/)
  assert.match(card, /\[--tone-from:#f59e0b\] \[--tone-to:#ea580c\][^']*dark:\[--tone-from:#fbbf24\]/)
  assert.match(card, /bg-linear-to-r from-\(--tone-from\) to-\(--tone-to\) bg-clip-text text-transparent/)
  // Both the label and the amount, and the tree
  assert.equal((card.match(/:class="toneGradientText"/g) ?? []).length, 2)
  assert.match(card, /<HomeMoneyTree gradient /)
  // The tree paints with the gradient across it, or with the text colour without it
  assert.match(tree, /props\.gradient \? 'url\(#money-tree-gradient\)' : 'currentColor'/)
  assert.match(tree, /stop-color: var\(--tone-from\)[\s\S]*stop-color: var\(--tone-to\)/)
  assert.doesNotMatch(tree.replace(/<!--[\s\S]*?-->/, '').replace(/<script[\s\S]*?<\/script>/, ''), /currentColor/)
})
