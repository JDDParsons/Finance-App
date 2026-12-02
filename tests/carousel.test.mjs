import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { nearestSlide } from '../utils/carousel.ts'

test('the slide nearest the scroll position is the one showing', () => {
  const offsets = [16, 375]
  assert.equal(nearestSlide(offsets, 0), 0)
  assert.equal(nearestSlide(offsets, 170), 0)
  assert.equal(nearestSlide(offsets, 190), 1)
  assert.equal(nearestSlide(offsets, 359), 1)
  // iOS can bounce past either end
  assert.equal(nearestSlide(offsets, -40), 0)
  assert.equal(nearestSlide(offsets, 400), 1)
  assert.equal(nearestSlide([], 0), 0)
})

test('the three Home charts share a carousel, and trends is named for expenses', async () => {
  const homePage = await readFile(new URL('../app/pages/home.vue', import.meta.url), 'utf8')

  assert.match(homePage, /<HomeChartCarousel[^>]*:labels="\['Expenses and income', 'Cumulative expenses', 'Budget allocation'\]">\s*<GlowCard\s+title="Expenses and income"[\s\S]*<GlowCard\s+title="Cumulative expenses"[\s\S]*<CumulativeSpendingChart[\s\S]*<HomeBudgetAllocationCard :warning="isOverspent" \/>\s*<\/HomeChartCarousel>/)
  assert.doesNotMatch(homePage, /Cumulative trends/)
})
