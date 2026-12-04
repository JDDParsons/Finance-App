import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ART_HEIGHT, ART_WIDTH, GIFT_BACKDROP_BOX, WISHLIST_THEME, giftArt } from '../utils/giftArt.ts'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('the header is pink and dark enough at both ends for white text', () => {
  for (const colour of [WISHLIST_THEME.from, WISHLIST_THEME.to]) {
    assert.ok(1.05 / (luminance(colour) + 0.05) >= 3, colour)
    const [red, green, blue] = [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16))
    assert.ok(red > green && blue > green, `${colour} is pink`)
  }
})

test('the gift is made only of shapes inside the art box', () => {
  const art = giftArt()
  assert.equal(`${ART_WIDTH}x${ART_HEIGHT}`, '240x140')
  assert.ok(art.length > 300)
  assert.doesNotMatch(art, /<script|onload|onerror|javascript:|NaN|undefined/i)
  assert.equal((art.match(/<g[ >]/g) ?? []).length, (art.match(/<\/g>/g) ?? []).length)

  const [x, y, width, height] = GIFT_BACKDROP_BOX.split(' ').map(Number)
  assert.ok(x >= 0 && y >= 0 && x + width <= ART_WIDTH && y + height <= ART_HEIGHT)
  for (const match of art.matchAll(/<(?:rect|ellipse|circle)[^>]*>/g)) {
    for (const attribute of match[0].matchAll(/ (cx|x)="([\d.]+)"/g)) {
      assert.ok(Number(attribute[2]) <= ART_WIDTH, match[0])
    }
    for (const attribute of match[0].matchAll(/ (cy|y)="([\d.]+)"/g)) {
      assert.ok(Number(attribute[2]) <= ART_HEIGHT, match[0])
    }
  }
})

test('the header has the gift behind the panel and crisp in front, and it animates like the plants', () => {
  const header = read('app/components/wishlist/WishlistHeader.vue')

  assert.match(header, />\s*Wishlist\s*<\/h1>/)
  // Behind: large, blurred with an SVG filter, clipped to the panel
  assert.match(header, /-z-10 overflow-hidden rounded-3xl/)
  assert.match(header, /<feGaussianBlur/)
  assert.doesNotMatch(header, /blur-(sm|md|lg|xl|\[)/)
  // In front: a shadow, and allowed past the panel's edge
  assert.match(header, /<feDropShadow/)
  assert.match(header, /overflow-visible/)
  // Grows in, then sways, and stops for people who prefer less motion
  assert.match(header, /wishlist-gift-grow[\s\S]*wishlist-gift-sway/)
  assert.match(header, /prefers-reduced-motion: reduce[\s\S]*animation: none/)
  assert.match(header, /\$emit\('add'\)/)
})

test('the wishlist page is its own route and leaves savings alone', () => {
  const page = read('app/pages/wishlist/index.vue')

  assert.match(page, /<WishlistHeader @add="openAdd"/)
  assert.match(page, /class="pt-page-top"/)
  assert.doesNotMatch(page, /<MonthSelector/)
  assert.match(page, /ensureRecentCompleted/)
  // The savings totals live on the savings page
  assert.doesNotMatch(page, /Your savings/)
  // The savings page keeps its own chart
  assert.match(read('app/pages/savings/index.vue'), /Savings trend/)
})

test('the wishlist is loaded and saved with the rest of the app data', () => {
  const data = read('app/composables/useAppData.ts')

  assert.match(data, /wishlistStore\.hydrate\(payload\.finance\.wishlist\)/)
  assert.match(data, /wishlistStore\.clear\(\)/)
  assert.match(data, /wishlist: wishlistStore\.snapshot\(\)/)
  assert.match(data, /'addItem', 'updateItem', 'removeItem'/)
  assert.match(data, /\[accountsStore, financeStore, wishlistStore\]/)
})

test('marking an item bought offers an expense with its name and amount and no budget', () => {
  const page = read('app/pages/wishlist/index.vue')
  assert.match(page, /@bought="askBought\(item\)"/)
  assert.match(page, /Record this as an expense\?/)
  // Declining records nothing; only a yes opens the form
  assert.match(page, /if \(saved && record\) \{\s*transactionModal\.openPrefilled\(\{ entity: item\.name, amount: String\(item\.amount\) \}\)/)

  const store = read('app/stores/transactionCreateModal.ts')
  assert.match(store, /function openPrefilled[\s\S]*initialNoBudget\.value = true/)
  assert.match(store, /function close\(\)[\s\S]*initialEntity\.value = null[\s\S]*initialAmount\.value = null[\s\S]*initialNoBudget\.value = false/)

  const modal = read('app/components/cashflow/CreateModal.vue')
  assert.match(modal, /const prefilledNoBudget = !initialBudget && !!props\.initialNoBudget/)
  assert.match(modal, /noBudget\.value = prefilledNoBudget/)
  assert.match(modal, /if \(prefilledNoBudget\) transactionView\.selectType\('expense'\)/)
  assert.match(read('app/app.vue'), /:initial-no-budget="transactionModal\.initialNoBudget"/)
})

test('the wishlist header has the same two rows as the month selector, so the panels are the same height', () => {
  const header = read('app/components/wishlist/WishlistHeader.vue')
  const picker = read('app/components/MonthSelector.vue')

  // Same padding, heading style and a second row at the same gap, with a small button in it
  assert.match(header, /rounded-3xl p-3\.5 text-white/)
  assert.match(picker, /rounded-3xl p-3\.5 text-white/)
  assert.match(header, /text-3xl font-extrabold leading-tight tracking-tight/)
  assert.match(picker, /text-3xl font-extrabold leading-tight tracking-tight/)
  assert.match(header, /relative mt-2 flex items-center/)
  assert.match(picker, /relative mt-2 flex items-center/)
  assert.match(header, /size="sm"/)
  // The subtext stays on one line, so a narrow phone cannot make the panel taller
  assert.match(header, /<p class="min-w-0 truncate/)
})
