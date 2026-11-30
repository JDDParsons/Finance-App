<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { useReportStore } from '~/stores/report'
import { useReportsApi } from '~/composables/api/useReportsApi'
import { useBudgetsApi } from '~/composables/api/useBudgetsApi'
import { useEntitiesApi } from '~/composables/api/useEntitiesApi'
import {
  NO_BUDGET,
  dateRangeError,
  filterReportExpenses,
  groupByDate,
  monthDateRange,
  totalAmount,
  type DateRange,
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
const { getBudgets } = useBudgetsApi()
const { listEntities } = useEntitiesApi()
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
const canRun = computed(() => !dateRangeError(range) && !appData.isOffline.value)

// What "Go" was last tapped with. The report shows this, so changing the dates or
// filters above changes nothing until "Go" is tapped again.
const applied = shallowRef<{ range: DateRange, filters: ReportFilters } | null>(null)
const appliedKey = computed(() => applied.value ? `${applied.value.range.from}/${applied.value.range.to}` : '')
// The dates and filters fold away once a report is run
const isFiltersOpen = ref(true)
// How many cards are drawn
const limit = ref(PAGE_SIZE)

// The dates of the rows on screen
const loadedKey = ref('')
const loadError = ref<string | null>(null)
const isLoaded = computed(() => !!applied.value && loadedKey.value === appliedKey.value)

// A report can be run again before the last one arrives, so only the latest counts.
let latestRequest = 0

async function load() {
  if (!applied.value || appData.isOffline.value) return
  const key = appliedKey.value
  const { from, to } = applied.value.range
  const request = ++latestRequest
  loadError.value = null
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

function run() {
  if (!canRun.value) return
  applied.value = {
    range: { ...range },
    filters: {
      budgets: [...filters.budgets],
      payees: [...filters.payees],
      tags: [...filters.tags],
      tagMatch: filters.tagMatch,
    },
  }
  isFiltersOpen.value = false
  limit.value = PAGE_SIZE
  expandedId.value = null
  // Each "Go" fetches afresh
  loadedKey.value = ''
  load()
}

// What the filters offer: all the household's budgets and payees, so that they
// can be picked before a report is run.
const allBudgets = ref<any[]>([])
const allEntities = ref<Array<{ key: string, name: string, expenseCount: number }>>([])
const choicesLoaded = ref(false)
const choicesFailed = ref(false)

async function loadChoices() {
  if (choicesLoaded.value || appData.isOffline.value) return
  choicesFailed.value = false
  try {
    const [budgets, entities] = await Promise.all([getBudgets(), listEntities()])
    allBudgets.value = budgets
    allEntities.value = entities
    choicesLoaded.value = true
  } catch {
    choicesFailed.value = true
  }
}

onMounted(loadChoices)

watch(() => appData.isOffline.value, (offline) => {
  if (offline) return
  loadChoices()
  if (!isLoaded.value) load()
})

// The app's data changed (a transaction was added or changed, or it was refreshed).
// A short wait lets changes that come together load the report once.
let reloadTimer: ReturnType<typeof setTimeout> | undefined
watch(() => appData.lastSyncedAt.value, () => {
  clearTimeout(reloadTimer)
  if (applied.value) reloadTimer = setTimeout(load, 300)
})

onUnmounted(() => {
  clearTimeout(reloadTimer)
  latestRequest++
  reportStore.clear()
})

const matches = computed(() => applied.value && isLoaded.value
  ? filterReportExpenses(reportStore.expenses, applied.value.range, applied.value.filters)
  : [])
const total = computed(() => totalAmount(matches.value))
const days = computed(() => groupByDate(matches.value))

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

const budgetOptions = computed(() => [
  ...allBudgets.value
    .filter(budget => budget.type === 'Expense')
    .map(budget => ({
      value: budget.id as string,
      label: budget.name as string,
      icon: (budget.icon ?? budgetIcon(budget.name)) as string,
      color: (budget.color ?? null) as string | null,
    }))
    .sort((a, b) => a.label.localeCompare(b.label)),
  { value: NO_BUDGET, label: 'No budget', icon: 'heroicons:question-mark-circle-solid', color: null },
])
// Payees of expenses, not those only seen on income
const payeeOptions = computed(() => allEntities.value
  .filter(entity => entity.expenseCount > 0)
  .map(entity => ({ value: entity.key, label: entity.name }))
  .sort((a, b) => a.label.localeCompare(b.label)))
const tagOptions = computed(() => store.tags
  .map(tag => ({ value: tag.name, label: tag.name, icon: 'fa7-solid:tag', color: tag.color }))
  .sort((a, b) => a.label.localeCompare(b.label)))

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

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

// What the folded filters say about the report on screen
const appliedSummary = computed(() => {
  if (!applied.value) return ''
  const { range: dates, filters: picked } = applied.value
  const counts = [[picked.budgets, 'budget'], [picked.payees, 'payee'], [picked.tags, 'tag']] as const
  const parts = counts
    .filter(([values]) => values.length)
    .map(([values, word]) => `${values.length} ${word}${values.length === 1 ? '' : 's'}`)
  return `${formatDate(dates.from)} – ${formatDate(dates.to)} · ${parts.join(', ') || 'All expenses'}`
})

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
      <div class="mt-4 rounded-2xl bg-default p-3 shadow-lg shadow-blue-600/10 ring-1 ring-blue-500/20">
        <!-- Once a report is run, this folds the dates and filters away and back -->
        <button
          v-if="applied"
          type="button"
          class="flex w-full cursor-pointer items-center gap-3 rounded-xl px-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          :aria-expanded="isFiltersOpen"
          aria-controls="report-filters"
          @click="isFiltersOpen = !isFiltersOpen"
        >
          <UIcon name="heroicons:adjustments-horizontal" class="size-5 shrink-0 text-blue-500" aria-hidden="true" />
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-extrabold text-highlighted">Filters</span>
            <span class="block truncate text-xs font-semibold text-muted">{{ appliedSummary }}</span>
          </span>
          <UIcon
            name="heroicons:chevron-down"
            class="size-5 shrink-0 text-muted transition-transform motion-reduce:transition-none"
            :class="{ 'rotate-180': isFiltersOpen }"
            aria-hidden="true"
          />
        </button>

        <form
          v-show="!applied || isFiltersOpen"
          id="report-filters"
          class="flex flex-col gap-2"
          :class="{ 'mt-3': applied }"
          @submit.prevent="run"
        >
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
          <p v-if="choicesFailed" class="text-sm text-red-600 dark:text-red-400" role="alert">
            Could not load the filter choices.
            <button type="button" class="cursor-pointer font-bold underline" @click="loadChoices">Try again</button>
          </p>
          <UButton v-if="hasFilters" color="neutral" variant="ghost" size="sm" class="self-end" @click="clearFilters">
            Clear filters
          </UButton>
          <UButton type="submit" color="primary" size="xl" block class="rounded-full font-extrabold" :disabled="!canRun">
            Go
          </UButton>
        </form>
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

      <div v-if="applied && !isLoaded && !loadError && !appData.isOffline.value" class="flex justify-center py-12" role="status" aria-label="Loading report">
        <UIcon name="heroicons-solid:arrow-path" class="size-8 animate-spin text-blue-500" />
      </div>

      <template v-else-if="isLoaded">
        <!-- The total of everything that matches -->
        <div class="mt-3 rounded-2xl border-2 border-orange-500 bg-default p-4 text-center text-orange-600 shadow-lg shadow-orange-500/20 dark:text-orange-400" aria-live="polite">
          <p class="text-sm font-bold">Total expenses</p>
          <p class="text-4xl font-extrabold leading-tight tracking-tight tabular-nums">{{ currency.format(total) }}</p>
          <p class="text-sm font-semibold">{{ matches.length }} {{ matches.length === 1 ? 'expense' : 'expenses' }}</p>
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
