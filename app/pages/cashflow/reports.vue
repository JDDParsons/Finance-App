<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { useReportStore } from '~/stores/report'
import { useReportsApi } from '~/composables/api/useReportsApi'
import {
  NO_BUDGET,
  dateRangeError,
  filterReportExpenses,
  groupByDate,
  monthDateRange,
  reportChoices,
  totalAmount,
  type ReportFilters,
  type TagMatch,
} from '../../../utils/expenseReport'

useHead({ title: 'Cash-flow summary | Budgify' })

// How many cards are drawn at first, and added by "Show more". The total always counts them all.
const PAGE_SIZE = 50

const store = useFinanceStore()
const reportStore = useReportStore()
const appData = useAppData()
const { getExpenseReport } = useReportsApi()
const { budgetIcon } = useBudgetIcon()

const range = reactive({ from: '', to: '' })
const filters = reactive<ReportFilters>({ budgets: [], payees: [], tags: [], tagMatch: 'any' })

// The report starts on the selected month. At launch that is only known once the
// app's data has loaded.
const stopWaiting = watchEffect(() => {
  if (!appData.isReady.value) return
  Object.assign(range, monthDateRange(store.selectedMonth.year, store.selectedMonth.month))
  nextTick(() => stopWaiting())
})

const rangeError = computed(() => range.from || range.to ? dateRangeError(range) : null)
const rangeKey = computed(() => range.from && !rangeError.value ? `${range.from}/${range.to}` : '')

// The dates of the rows on screen
const loadedKey = ref('')
const loadError = ref<string | null>(null)
const isLoaded = computed(() => !!rangeKey.value && loadedKey.value === rangeKey.value)

// Dates can change faster than reports load, so only the latest request counts.
let latestRequest = 0

async function load() {
  const key = rangeKey.value
  const request = ++latestRequest
  loadError.value = null
  if (!key || appData.isOffline.value) return
  const { from, to } = range
  try {
    // The server only knows about changes that have synced.
    await appData.syncOutbox().catch(() => {})
    const report = await getExpenseReport(from, to)
    if (request !== latestRequest) return
    reportStore.hydrate(report)
    loadedKey.value = key
  } catch (error: any) {
    if (request === latestRequest) loadError.value = error?.data?.message || error?.message || 'Could not load the report.'
  }
}

// A short wait, as typing a date passes through other valid dates
let loadTimer: ReturnType<typeof setTimeout> | undefined
function scheduleLoad() {
  clearTimeout(loadTimer)
  loadTimer = setTimeout(load, 300)
}

watch([rangeKey, () => appData.isOffline.value], scheduleLoad, { immediate: true })
// The app's data changed (a transaction was added or changed, or it was refreshed)
watch(() => appData.lastSyncedAt.value, scheduleLoad)

onUnmounted(() => {
  clearTimeout(loadTimer)
  latestRequest++
  reportStore.clear()
})

const matches = computed(() => isLoaded.value
  ? filterReportExpenses(reportStore.expenses, range, filters)
  : [])
const total = computed(() => totalAmount(matches.value))
const days = computed(() => groupByDate(matches.value))

const limit = ref(PAGE_SIZE)
watch([rangeKey, filters], () => { limit.value = PAGE_SIZE })

// Whole days are drawn, so a day's total always matches the cards under it.
const shownDays = computed(() => {
  let count = 0
  return days.value.filter((day) => {
    const isShown = count < limit.value
    count += day.rows.length
    return isShown
  })
})
const hasMore = computed(() => shownDays.value.length < days.value.length)

const choices = computed(() => reportChoices(isLoaded.value ? reportStore.expenses : [], filters))

const budgetOptions = computed(() => {
  const options = choices.value.budgets.map((id) => {
    if (id === NO_BUDGET) return { value: id, label: 'No budget', icon: 'heroicons:question-mark-circle-solid', color: null }
    const budget: any = reportStore.budgets.find(item => item.id === id) ?? store.budgets.find((item: any) => item.id === id)
    const name = budget?.name ?? 'Unknown budget'
    return { value: id, label: name, icon: budget?.icon ?? budgetIcon(name), color: budget?.color ?? null }
  })
  // By name, with "No budget" last
  return options.sort((a, b) =>
    Number(a.value === NO_BUDGET) - Number(b.value === NO_BUDGET) || a.label.localeCompare(b.label))
})
const payeeOptions = computed(() => choices.value.payees.map(payee => ({ value: payee.key, label: payee.name })))
const tagOptions = computed(() => choices.value.tags.map(name => ({
  value: name,
  label: name,
  icon: 'fa7-solid:tag',
  color: store.tagsByName.get(name)?.color ?? null,
})))

const tagMatchOptions: Array<{ value: TagMatch, label: string }> = [
  { value: 'any', label: 'Any of these tags' },
  { value: 'all', label: 'All of these tags' },
]

const hasFilters = computed(() => !!(filters.budgets.length || filters.payees.length || filters.tags.length))

function clearFilters() {
  Object.assign(filters, { budgets: [], payees: [], tags: [], tagMatch: 'any' })
}

const unsyncedCount = computed(() => appData.pendingSyncCount.value + appData.failedSyncCount.value)

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

// Tapping a card expands it in place so its fields can be edited. One card at a time.
const expandedId = ref<string | null>(null)

function setExpanded(id: string, isExpanded: boolean) {
  if (isExpanded) expandedId.value = id
  else if (expandedId.value === id) expandedId.value = null
}
</script>

<template>
  <div class="min-h-screen">
    <UContainer class="max-w-2xl pb-28 pt-page-top lg:pb-6">
      <div class="flex items-center gap-2">
        <UButton
          to="/cashflow"
          color="neutral"
          variant="soft"
          icon="heroicons:chevron-left"
          class="shrink-0 rounded-full"
          aria-label="Back to cash flow"
        />
        <h1 class="min-w-0 flex-1 truncate text-2xl font-extrabold leading-tight tracking-tight text-highlighted">Cash-flow summary</h1>
        <ProfileAvatar />
      </div>

      <!-- Dates and filters -->
      <div class="mt-4 flex flex-col gap-2 rounded-2xl bg-default p-3 shadow-lg shadow-blue-600/10 ring-1 ring-blue-500/20">
        <div class="grid grid-cols-2 gap-2">
          <label class="min-w-0">
            <span class="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted">From</span>
            <UInput v-model="range.from" type="date" size="lg" variant="soft" color="neutral" class="w-full" />
          </label>
          <label class="min-w-0">
            <span class="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted">To</span>
            <UInput v-model="range.to" type="date" size="lg" variant="soft" color="neutral" class="w-full" />
          </label>
        </div>
        <p v-if="rangeError" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ rangeError }}</p>

        <ReportsFilterField
          v-model="filters.budgets"
          label="Budgets"
          icon="heroicons:rectangle-stack-solid"
          all-label="All budgets"
          :options="budgetOptions"
          searchable
        />
        <ReportsFilterField
          v-model="filters.payees"
          label="Payees"
          icon="heroicons-solid:building-library"
          all-label="All payees"
          :options="payeeOptions"
          searchable
        />
        <ReportsFilterField
          v-model="filters.tags"
          label="Tags"
          icon="fa7-solid:tag"
          all-label="All expenses, tagged or not"
          :options="tagOptions"
          searchable
        />
        <SegmentedControl
          v-if="filters.tags.length > 1"
          label="How tags match"
          :options="tagMatchOptions"
          :selected="filters.tagMatch"
          @select="filters.tagMatch = $event"
        />
        <UButton v-if="hasFilters" color="neutral" variant="ghost" size="sm" class="self-end" @click="clearFilters">
          Clear filters
        </UButton>
      </div>

      <UAlert
        v-if="appData.isOffline.value"
        class="mt-3"
        color="warning"
        variant="soft"
        :description="isLoaded
          ? 'You are offline. This report may be out of date.'
          : 'The cash-flow summary needs a connection. Reconnect to run this report.'"
      />
      <UAlert v-if="loadError" class="mt-3" color="error" variant="soft" :description="loadError">
        <template #actions>
          <UButton color="error" variant="soft" size="xs" @click="load">Try again</UButton>
        </template>
      </UAlert>

      <div v-if="rangeKey && !isLoaded && !loadError && !appData.isOffline.value" class="flex justify-center py-12" role="status" aria-label="Loading report">
        <UIcon name="heroicons-solid:arrow-path" class="size-8 animate-spin text-blue-500" />
      </div>

      <template v-else-if="isLoaded">
        <!-- The total of everything that matches -->
        <div class="shimmer-card shimmer-orange mt-3 rounded-2xl p-4 text-center text-orange-950 shadow-lg shadow-orange-500/25 dark:text-white" aria-live="polite">
          <p class="text-sm font-bold text-orange-950/85 dark:text-white/85">Total expenses</p>
          <p class="text-4xl font-extrabold leading-tight tracking-tight tabular-nums">{{ currency.format(total) }}</p>
          <p class="text-sm font-semibold text-orange-950/85 dark:text-white/85">{{ matches.length }} {{ matches.length === 1 ? 'expense' : 'expenses' }}</p>
        </div>
        <p v-if="unsyncedCount" class="mt-2 text-center text-xs text-amber-600 dark:text-amber-400">
          Some changes have not synced yet, so this report may not include them.
        </p>

        <p v-if="!matches.length" class="py-8 text-center text-muted">No expenses match these dates and filters.</p>

        <div v-else class="mt-4 flex flex-col gap-5">
          <section v-for="day in shownDays" :key="day.date" class="flex flex-col gap-2">
            <div class="flex items-baseline justify-between gap-2">
              <h2 class="text-sm font-extrabold uppercase tracking-wide text-muted">{{ formatDay(day.date) }}</h2>
              <p class="text-sm font-extrabold tabular-nums">{{ currency.format(day.total) }}</p>
            </div>
            <div v-for="hit in day.rows" :key="hit.id">
              <ExpenseCard
                :expense-id="hit.id"
                :expanded="expandedId === hit.id"
                @update:expanded="setExpanded(hit.id, $event)"
              />
              <p v-if="hit.pending_sync || hit.sync_error" class="mt-1 text-right text-xs" :class="hit.sync_error ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'">
                {{ hit.sync_error || 'Waiting to sync' }}
              </p>
            </div>
          </section>

          <UButton v-if="hasMore" color="neutral" variant="soft" block class="rounded-full font-bold" @click="limit += PAGE_SIZE">
            Show more
          </UButton>
        </div>
      </template>
    </UContainer>
  </div>
</template>
