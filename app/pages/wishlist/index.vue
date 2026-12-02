<script setup lang="ts">
import { useSavingsStore } from '~/stores/savings'
import { useWishlistStore } from '~/stores/wishlist'
import { buildItemFigures, buildWishlistFigures } from '../../../utils/wishlistFigures'
import type { WishlistItem, WishlistStatus } from '../../../utils/wishlist'

useHead({ title: 'Wishlist | Budgify' })

const store = useWishlistStore()
const savingsStore = useSavingsStore()
const appData = useAppData()

// The figures are about the months before today's, whichever month is open elsewhere.
// The app can stay open into a new month, so "today" is read again on return.
const today = ref(new Date())
const refreshToday = () => { today.value = new Date() }
onMounted(() => {
  document.addEventListener('visibilitychange', refreshToday)
  if (!appData.isOffline.value) void savingsStore.ensureRecentCompleted(today.value)
})
onUnmounted(() => document.removeEventListener('visibilitychange', refreshToday))

const savingsFigures = computed(() => buildWishlistFigures(savingsStore.knownTotals, today.value))

const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })
const formatSavings = (value: number | null) => (value === null ? 'No data' : currency.format(value))
const tone = (value: number | null) => (value !== null && value < 0 ? 'text-red-600 dark:text-red-400' : 'text-highlighted')

const tab = ref<WishlistStatus>('considering')
const tabs = computed(() => [
  { value: 'considering' as const, label: `Considering (${store.counts.considering})` },
  { value: 'bought' as const, label: `Bought (${store.counts.bought})` },
  { value: 'dropped' as const, label: `Dropped (${store.counts.dropped})` },
])
const shown = computed(() => store.byStatus(tab.value))

const figuresFor = (item: WishlistItem) => buildItemFigures(item.amount, savingsFigures.value)

const sheetOpen = ref(false)
const editing = ref<WishlistItem | null>(null)

function openAdd() {
  editing.value = null
  sheetOpen.value = true
}

function openEdit(item: WishlistItem) {
  editing.value = item
  sheetOpen.value = true
}

const actionError = ref<string | null>(null)

async function setStatus(item: WishlistItem, status: WishlistStatus) {
  actionError.value = null
  try {
    await store.updateItem(item.id, { status })
  } catch (e: any) {
    actionError.value = e?.data?.statusMessage || e?.message || 'Could not change the item.'
  }
}
</script>

<template>
  <div class="min-h-screen">
    <UContainer class="max-w-none">
      <div class="pt-page-top">
        <WishlistHeader @add="openAdd" />
      </div>

      <div class="flex flex-col gap-3 pb-28 pt-4 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-4 lg:pb-6">
        <GlowCard title="Your savings" class="lg:sticky lg:top-4">
          <dl class="mt-2 grid grid-cols-3 gap-2">
            <StatTile label="Last month" :tone="tone(savingsFigures.lastMonthSavings)">
              {{ formatSavings(savingsFigures.lastMonthSavings) }}
            </StatTile>
            <StatTile label="Last 3 months" :tone="tone(savingsFigures.last3Savings)">
              {{ formatSavings(savingsFigures.last3Savings) }}
            </StatTile>
            <StatTile label="Per month" :tone="tone(savingsFigures.averageSavings)">
              {{ formatSavings(savingsFigures.averageSavings) }}
            </StatTile>
          </dl>
          <p class="mt-3 text-xs text-muted">
            <template v-if="savingsFigures.last3Months">
              Completed months only: {{ savingsFigures.last3Label }}.
            </template>
            <template v-else>No completed months with data yet.</template>
            Savings are income minus expenses.
            <NuxtLink to="/savings" class="font-semibold text-pink-600 underline dark:text-pink-400">View savings</NuxtLink>
          </p>
        </GlowCard>

        <div class="flex flex-col gap-3">
          <SegmentedControl
            label="Wishlist items by status"
            :options="tabs"
            :selected="tab"
            @select="tab = $event"
          />

          <p v-if="actionError" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ actionError }}</p>

          <div v-if="shown.length" class="flex flex-col gap-3">
            <WishlistItemCard
              v-for="item in shown"
              :key="item.id"
              :item="item"
              :figures="figuresFor(item)"
              @edit="openEdit(item)"
              @bought="setStatus(item, 'bought')"
              @drop="setStatus(item, 'dropped')"
              @restore="setStatus(item, 'considering')"
            />
          </div>

          <div v-else class="flex flex-col items-center gap-3 rounded-2xl py-10 text-center">
            <UIcon name="fa7-solid:gift" class="size-10 text-pink-500/70" aria-hidden="true" />
            <p class="text-sm text-muted">
              <template v-if="tab === 'considering'">Nothing on your wishlist yet.</template>
              <template v-else-if="tab === 'bought'">Nothing marked as bought.</template>
              <template v-else>Nothing dropped.</template>
            </p>
            <UButton v-if="tab === 'considering'" class="rounded-full" icon="heroicons:plus" @click="openAdd">
              Add an item
            </UButton>
          </div>
        </div>
      </div>
    </UContainer>

    <WishlistItemSheet v-model:open="sheetOpen" :item="editing" />
  </div>
</template>
