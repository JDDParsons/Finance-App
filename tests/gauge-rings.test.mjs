import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('each gauge ring has its own label, so an update keeps both', async () => {
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')
  const labels = [...homePage.matchAll(/label: '(\w+)',\s+categoryLabels:/g)].map(match => match[1])

  assert.equal(labels.length, 2)
  assert.equal(new Set(labels).size, 2)
})
