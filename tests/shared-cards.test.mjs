import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('only the Home card carries the Budgify money tree', async () => {
  const files = await readdir(new URL('../app/', import.meta.url), { recursive: true })
  const users = []
  for (const file of files.filter(name => name.endsWith('.vue'))) {
    const path = file.replaceAll('\\', '/')
    if (/<(Home)?MoneyTree\b/.test(await read(`app/${path}`))) users.push(path)
  }
  assert.deepEqual(users, ['components/home/RemainingCard.vue'])
})

test('budgets, cash flow and savings keep the shared tabs', async () => {
  for (const page of ['budgets', 'cashflow', 'savings']) {
    assert.match(await read(`app/pages/${page}/index.vue`), /<SegmentedControl/, page)
  }
})
