import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createPinia, setActivePinia } from 'pinia'

import { useTransactionCreateModalStore } from '../app/stores/transactionCreateModal.ts'

test('opens the transaction creator with a selected date', () => {
  setActivePinia(createPinia())
  const modal = useTransactionCreateModalStore()

  modal.open('2026-09-12')

  assert.equal(modal.isOpen, true)
  assert.equal(modal.initialDate, '2026-09-12')
  assert.equal(modal.initialBudgetId, null)
})

test('opens the transaction creator with a selected budget and clears it on close', () => {
  setActivePinia(createPinia())
  const modal = useTransactionCreateModalStore()

  modal.open(undefined, 'budget-123')

  assert.equal(modal.isOpen, true)
  assert.equal(modal.initialBudgetId, 'budget-123')

  modal.close()
  assert.equal(modal.initialBudgetId, null)
})

test('falls back to today for an invalid selected date and clears it on close', () => {
  setActivePinia(createPinia())
  const modal = useTransactionCreateModalStore()
  const today = new Date().toLocaleDateString('en-CA')

  modal.open('2026-02-30')
  assert.equal(modal.initialDate, today)

  modal.close()
  assert.equal(modal.isOpen, false)
  assert.equal(modal.initialDate, null)
})

test('mounts an already-open modal when transaction creation is requested', async () => {
  const [appShell, modalComponent] = await Promise.all([
    readFile(new URL('../app/app.vue', import.meta.url), 'utf8'),
    readFile(new URL('../app/components/cashflow/CreateModal.vue', import.meta.url), 'utf8'),
  ])

  assert.match(appShell, /v-if="isAuthenticated && transactionModal\.isOpen"/)
  assert.match(appShell, /:initial-budget-id="transactionModal\.initialBudgetId"/)
  assert.match(modalComponent, /default-open/)
  // A budget picked in advance, or an expense with no budget (from the wishlist), skips the budget step
  assert.match(modalComponent, /step\.value = initialBudget \|\| prefilledNoBudget \? 'enter-amount' : 'choose-budget'/)
  assert.match(modalComponent, /lg:w-\[min\(42rem,calc\(100vw-4rem\)\)\]/)
  assert.match(modalComponent, /flex h-full min-h-0/)
})

test('keeps the fullscreen modal header below the mobile safe area', async () => {
  const modalComponent = await readFile(new URL('../app/components/cashflow/CreateModal.vue', import.meta.url), 'utf8')
  const header = modalComponent.slice(modalComponent.indexOf('<template #content>'), modalComponent.indexOf('<div class="relative flex-1'))

  assert.match(header, /shrink-0[^"\n]*pt-safe/)
  assert.match(header, /aria-label="Back"/)
  assert.doesNotMatch(header, /margin-top|-[mp]t-|h-svh/)
})
