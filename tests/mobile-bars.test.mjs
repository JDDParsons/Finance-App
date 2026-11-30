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
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'savings/index', 'profile/index', 'settings/index', 'settings/accounts', 'settings/entities', 'settings/tags', 'upload/index', 'cashflow/reports']) {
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
