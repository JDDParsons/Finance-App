<script setup>
const FALLBACK_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316',
  '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6',
]

const store = useFinanceStore()

const totalBudgetedIncome = computed(() =>
  store.incomeBudgets.reduce((sum, budget) => sum + (Number(budget.currentPeriod?.amount) || 0), 0)
)

const totalAllocated = computed(() =>
  store.budgets.reduce((sum, b) => sum + (Number(b.currentPeriod?.amount) || 0), 0)
)

const pctOfIncome = computed(() => {
  if (!totalBudgetedIncome.value) return null
  return Math.round((totalAllocated.value / totalBudgetedIncome.value) * 100)
})

// What is left to budget, or how far over the budgets are
const subtitle = computed(() => {
  if (store.loading) return undefined
  if (pctOfIncome.value === null) return 'No budgeted income yet'
  const left = totalBudgetedIncome.value - totalAllocated.value
  const summary = left < 0 ? `Over budget by ${formatUSD(-left)}` : `${formatUSD(left)} left to budget`
  return `${summary} · ${pctOfIncome.value}% allocated`
})

const isOver = computed(() => totalAllocated.value > totalBudgetedIncome.value)

// Sort largest first so the gauge reads left-to-right big-to-small
const sortedBudgets = computed(() =>
  [...store.budgets].sort((a, b) =>
    (Number(b.currentPeriod?.amount) || 0) - (Number(a.currentPeriod?.amount) || 0)
  )
)

// Each segment as a % of income (capped so total never exceeds 100% visually)
const segments = computed(() => {
  if (!totalBudgetedIncome.value) return []
  const base = Math.max(totalBudgetedIncome.value, totalAllocated.value)
  let remaining = 100
  return sortedBudgets.value.map((b, i) => {
    const pct = Math.min(((Number(b.currentPeriod?.amount) || 0) / base) * 100, remaining)
    remaining -= pct
    return {
      id: b.id,
      name: b.name,
      pct,
      color: b.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
    }
  })
})

function formatUSD(val) {
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}
</script>

<template>
  <GlowCard title="Budget allocation" :subtitle="subtitle">
    <USkeleton v-if="store.loading" class="mt-3 h-24 w-full rounded-xl opacity-40" />
    <template v-else>
      <!-- One section per budget, in its own colour -->
      <div class="relative mt-3 flex h-5 w-full gap-0.5 overflow-hidden rounded-full bg-gray-500/10 dark:bg-white/10" aria-hidden="true">
        <div
          v-for="seg in segments"
          :key="seg.id"
          class="h-full transition-all duration-500 first:rounded-l-full"
          :style="{ width: `${seg.pct}%`, backgroundColor: seg.color }"
        />

        <!-- Over-budget overflow indicator -->
        <div
          v-if="isOver"
          class="absolute right-0 top-0 h-full w-2 rounded-r-full bg-red-500"
        />
      </div>

      <dl class="mt-3 grid grid-cols-2 gap-2">
        <StatTile label="Budgeted income">{{ formatUSD(totalBudgetedIncome) }}</StatTile>
        <StatTile label="Total budgeted" :tone="isOver ? 'text-amber-500 dark:text-amber-400' : 'text-green-600 dark:text-green-400'">
          {{ formatUSD(totalAllocated) }}
        </StatTile>
      </dl>
    </template>
  </GlowCard>
</template>
