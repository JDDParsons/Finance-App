import { defineStore } from 'pinia'
import { useHitsApi } from '~/composables/api/useHitsApi'
import { useFinanceStore } from './finance'
import type { SavingsTotal } from '~/types/bootstrap'

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
]

function offsetMonth(year: number, month: number, delta: number) {
  let m = month - 1 + delta // 0-based
  let y = year + Math.floor(m / 12)
  m = ((m % 12) + 12) % 12
  return { year: y, month: m + 1 }
}

function cacheKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

export const useSavingsStore = defineStore('savings', () => {
  const financeStore = useFinanceStore()
  const { getIncomeByMonth, getBudgetHitsByMonth } = useHitsApi()

  // Fetched data cache keyed by "YYYY-MM" (null = fetched but empty, undefined = not fetched)
  const cache = ref<Record<string, { income: number; expenses: number } | null>>({})
  const loadingKeys = ref<Set<string>>(new Set())
  const error = ref<string | null>(null)
  const initialized = ref(false)

  // The 12 month slots (newest first)
  const trailingMonths = computed(() => {
    const { year, month } = financeStore.selectedMonth
    return Array.from({ length: 12 }, (_, i) => offsetMonth(year, month, -i))
  })

  function monthLabel(year: number, month: number) {
    return `${MONTH_NAMES[month - 1]} ${year}`
  }

  // Current (selected) month totals come directly from the already-loaded financeStore
  const currentIncome = computed(() =>
    financeStore.income.reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0)
  )
  const currentExpenses = computed(() =>
    financeStore.budgetHits.reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0)
  )

  // Resolved per-month data array for display
  const months = computed(() => {
    return trailingMonths.value.map(({ year, month }, i) => {
      const key = cacheKey(year, month)
      const isCurrent = i === 0
      const isLoading = isCurrent ? financeStore.loading : loadingKeys.value.has(key)

      let income = 0
      let expenses = 0
      let hasData = false

      if (isCurrent) {
        income = currentIncome.value
        expenses = currentExpenses.value
        hasData = income > 0 || expenses > 0
      } else {
        const entry = cache.value[key]
        if (entry !== undefined && entry !== null) {
          income = entry.income
          expenses = entry.expenses
          hasData = income > 0 || expenses > 0
        }
      }

      return {
        year,
        month,
        key,
        label: monthLabel(year, month),
        isCurrent,
        income,
        expenses,
        savings: income - expenses,
        hasData,
        loading: isLoading,
        fetched: isCurrent || cache.value[key] !== undefined
      }
    })
  })

  const loading = computed(() => loadingKeys.value.size > 0)

  const grandTotal = computed(() =>
    months.value.reduce((sum, m) => sum + (m.hasData ? m.savings : 0), 0)
  )

  // Months being fetched, so that asking again meanwhile does not send the requests again
  const inFlight = new Map<string, Promise<void>>()

  function fetchMonth(year: number, month: number, force = false, silent = false) {
    const key = cacheKey(year, month)
    if (!force && cache.value[key] !== undefined) return Promise.resolve()
    const running = inFlight.get(key)
    if (running) return running
    const request = loadMonth(year, month, silent).finally(() => inFlight.delete(key))
    inFlight.set(key, request)
    return request
  }

  async function loadMonth(year: number, month: number, silent: boolean) {
    const key = cacheKey(year, month)
    if (!silent) loadingKeys.value = new Set([...loadingKeys.value, key])
    try {
      const [incomeRows, expenseRows] = await Promise.all([
        getIncomeByMonth(year, month),
        getBudgetHitsByMonth(year, month)
      ])
      const totalIncome = incomeRows.reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0)
      const totalExpenses = expenseRows.reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0)
      cache.value = { ...cache.value, [key]: { income: totalIncome, expenses: totalExpenses } }
    } catch (e: any) {
      error.value = e?.message || 'Failed to load savings data.'
      // Totals already held stay: a failed refresh does not remove them
      cache.value = { ...cache.value, [key]: cache.value[key] ?? null }
    } finally {
      if (!silent) {
        const next = new Set(loadingKeys.value)
        next.delete(key)
        loadingKeys.value = next
      }
    }
  }

  async function fetchAll(force = false, silent = false) {
    // Fetch all non-current months in the trailing window in parallel
    const toFetch = trailingMonths.value.slice(1)
    await Promise.all(toFetch.map(({ year, month }) => fetchMonth(year, month, force, silent)))
    initialized.value = true
  }

  async function ensureLoaded() {
    if (!initialized.value) await fetchAll()
  }

  /**
   * Every month the store knows the totals of, whichever month is selected. The
   * wishlist reads the months before today from here, not the ones around the
   * selected month.
   */
  const knownTotals = computed<SavingsTotal[]>(() => {
    const byKey = new Map<string, SavingsTotal>()
    for (const [key, entry] of Object.entries(cache.value)) {
      if (!entry) continue
      const [year, month] = key.split('-').map(Number)
      byKey.set(key, { year: year!, month: month!, income: entry.income, expenses: entry.expenses })
    }
    const selected = months.value[0]
    if (selected) {
      byKey.set(selected.key, {
        year: selected.year,
        month: selected.month,
        income: selected.income,
        expenses: selected.expenses,
      })
    }
    return [...byKey.values()]
  })

  /**
   * Makes sure the completed months before today's are loaded (not the current one).
   * With `refresh`, months already held are fetched again, without a loading state.
   */
  async function ensureCompleted(today: Date, count: number, refresh = false) {
    const year = today.getFullYear()
    const month = today.getMonth() + 1
    await Promise.all(Array.from({ length: count }, (_, index) => {
      const target = offsetMonth(year, month, -(index + 1))
      const held = cache.value[cacheKey(target.year, target.month)] !== undefined
      return fetchMonth(target.year, target.month, refresh, held)
    }))
  }

  /** The 3 completed months the wishlist compares with. */
  function ensureRecentCompleted(today: Date) {
    return ensureCompleted(today, 3)
  }

  // Fetch the months missing from the new window when the selected month changes. Watch the
  // month's value, not the object: every data refresh hydrates a new, equal selectedMonth.
  watch(() => cacheKey(financeStore.selectedMonth.year, financeStore.selectedMonth.month), () => {
    fetchAll()
  })

  function invalidateCache() {
    cache.value = {}
    initialized.value = false
  }

  // Merged into the totals already held: the bootstrap covers only the 12 months up to the
  // selected one, and dropping the others made the Savings page fetch them again (and swap
  // its chart for a loading state) on every refresh.
  function hydrate(totals: SavingsTotal[]) {
    cache.value = {
      ...cache.value,
      ...Object.fromEntries(totals.map(total => [
        cacheKey(total.year, total.month),
        { income: total.income, expenses: total.expenses },
      ])),
    }
    initialized.value = true
    error.value = null
  }

  function snapshot(): SavingsTotal[] {
    return months.value.map(month => ({
      year: month.year,
      month: month.month,
      income: month.income,
      expenses: month.expenses,
    }))
  }

  return {
    months,
    grandTotal,
    loading,
    error,
    fetchAll,
    ensureLoaded,
    knownTotals,
    ensureCompleted,
    ensureRecentCompleted,
    invalidateCache,
    hydrate,
    snapshot,
  }
})
