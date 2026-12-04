import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('only the installed iOS app moves the top of the page down', async () => {
  const css = await read('app/assets/css/main.css')

  assert.match(css, /:root \{\s+--header-drop: 0px;/)
  assert.match(css, /@supports \(-webkit-touch-callout: none\) \{\s+@media \(display-mode: standalone\) \{\s+:root \{\s+--header-drop: 0\.75rem;/)
  assert.match(css, /@utility pt-page-top \{[^}]*var\(--header-drop\)/)
})

test('every page with an avatar starts with the top spacing', async () => {
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'savings/index', 'profile/index', 'settings/index', 'settings/accounts', 'settings/entities', 'settings/tags', 'upload/index', 'cashflow/reports', 'breakdown/index']) {
    const source = await read(`app/pages/${page}.vue`)
    assert.match(source, /pt-page-top/, page)
    assert.doesNotMatch(source, /AppHeader|UHeader/, page)
  }
})

test('the side nav reaches the top', async () => {
  const sideNav = await read('app/components/SideNav.vue')

  // Nothing sits above the side nav, so it reaches the top.
  assert.match(sideNav, /<nav class="fixed top-0 /)
})

test('a buffer keeps scrolled content out from behind the status bar', async () => {
  const app = await read('app/app.vue')
  const buffer = app.match(/<div\s+data-status-bar-buffer[\s\S]*?\/>/)?.[0] ?? ''

  assert.match(buffer, /fixed inset-x-0 top-0/)
  assert.match(buffer, /h-\[calc\(env\(safe-area-inset-top,0px\)\+var\(--header-drop\)\)\]/)
  assert.match(buffer, /bg-default/)
  // A z-index would put it over modals, which have none.
  assert.doesNotMatch(buffer, /\bz-/)
  // The page is isolated, so nothing in it can stack above the buffer.
  assert.match(app, /class="relative isolate">\s*<NuxtPage \/>\s*<\/div>[\s\S]*data-status-bar-buffer/)
})

test('the bottom nav keeps clear of the home indicator', async () => {
  const css = await read('app/assets/css/main.css')
  const nav = await read('app/components/BottomNav.vue')

  assert.match(nav, /<nav class="[^"]*pb-safe/)
  // The class was once used without being defined, so it did nothing.
  assert.match(css, /@utility pb-safe \{[^}]*env\(safe-area-inset-bottom/)
})

test('the home chart keeps its stacking to itself, below the bottom nav', async () => {
  const homePage = await read('app/pages/home.vue')

  assert.match(homePage, /<div v-else class="relative isolate [^"]*">\s*<Doughnut class="relative z-20"/)
})

test('the bottom nav puts the activity page left of the add button, then savings, the wishlist and the profile', async () => {
  const nav = await read('app/components/BottomNav.vue')
  const labels = [...nav.matchAll(/label: '(\w+)'/g)].map(match => match[1])

  assert.deepEqual(labels, ['Home', 'Budgets', 'Activity', 'Savings', 'Wishlist'])
  // Left items, the add button, right items (savings and wishlist), then the profile
  assert.match(nav, /v-for="item in leftNav"[\s\S]*aria-label="Add transaction"[\s\S]*v-for="item in rightNav"[\s\S]*<ProfileAvatar nav icon \/>[\s\S]*Profile<\/span>\s*<\/NuxtLink>\s*<\/div>\s*<\/nav>/)
  // Wishlist is a link with a gift icon, no longer a faded "coming soon" item
  assert.match(nav, /\{ label: 'Wishlist', icon: 'fa7-solid:gift', to: '\/wishlist' \}/)
  assert.doesNotMatch(nav, /data-nav-disabled|aria-disabled/)
})

test('the bottom nav shows a profile icon, with the sync dot, instead of the picture', async () => {
  const avatar = await read('app/components/ProfileAvatar.vue')

  assert.match(avatar, /<UIcon v-if="props\.icon" name="fa7-solid:user"/)
  assert.match(avatar, /<UChip[\s\S]*:color="syncStatus\.color"[\s\S]*<UIcon v-if="props\.icon"/)
  assert.doesNotMatch(await read('app/components/BottomNav.vue'), /<ProfileAvatar nav \/>/)
})

test('the side nav links the wishlist and has the profile item for desktop', async () => {
  const nav = await read('app/components/SideNav.vue')

  assert.match(nav, /\{ label: 'Wishlist', icon: 'fa7-solid:gift', to: '\/wishlist' \}/)
  assert.doesNotMatch(nav, /data-nav-disabled|aria-disabled/)
  assert.match(nav, /to="\/profile"[\s\S]*<ProfileAvatar nav \/>[\s\S]*Add Transaction/)
})

test('the bottom nav calls the cash flow page Activity, with a calendar icon', async () => {
  const nav = await read('app/components/BottomNav.vue')

  assert.match(nav, /\{ label: 'Activity', icon: 'heroicons:calendar-days-solid', to: '\/cashflow' \}/)
  assert.doesNotMatch(nav, /Cashflow|arrows-right-left/)
})
