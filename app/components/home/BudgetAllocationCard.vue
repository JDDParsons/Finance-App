<script setup>
import { Pie } from 'vue-chartjs'
import { Chart as ChartJS, Tooltip, ArcElement } from 'chart.js'
import { allocationSlices } from '../../../utils/allocationPie'
import { createTooltipToggle } from '../../../utils/chartTooltipToggle'

// The card's shadow turns the warning amber while the month is overspent
defineProps({ warning: Boolean })
import { otherMemberLines } from '../../../utils/gaugeSections'

ChartJS.register(Tooltip, ArcElement)

const store = useFinanceStore()
const colorMode = useColorMode()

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

const slices = computed(() => allocationSlices(store.budgets, totalBudgetedIncome.value))

const chartData = computed(() => ({
  labels: slices.value.map(slice => slice.label),
  datasets: [{
    data: slices.value.map(slice => slice.amount),
    backgroundColor: slices.value.map(slice => slice.color),
    // Lines in the card's own colour keep neighbouring slices apart
    borderColor: colorMode.value === 'dark' ? '#0f172b' : '#ffffff',
    borderWidth: 2,
    hoverOffset: 6,
  }],
}))

const pieTooltip = createTooltipToggle()
// Another month's slices are new, so the first tap on one opens it
watch(() => `${store.selectedMonth.year}-${store.selectedMonth.month}`, pieTooltip.reset)

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  onClick: pieTooltip.onClick,
  // Room for a hovered slice to move out
  layout: { padding: 4 },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        title: (items) => items[0]?.label ?? '',
        label: (ctx) => ` ${formatUSD(ctx.parsed)}`,
        afterBody: (items) => {
          const members = slices.value[items[0]?.dataIndex]?.members
          return members ? otherMemberLines(members, formatUSD) : []
        },
      },
    },
  },
}

function formatUSD(val) {
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}
</script>

<template>
  <GlowCard title="Budget allocation" :subtitle="subtitle" :warning="warning">
    <div class="mt-3 h-[200px]">
      <USkeleton v-if="store.loading" class="mx-auto size-[200px] rounded-full opacity-40" />
      <p v-else-if="!slices.length" class="flex h-full items-center justify-center text-sm font-semibold text-muted">
        Nothing budgeted yet
      </p>
      <Pie v-else :data="chartData" :options="chartOptions" />
    </div>

    <dl class="mt-3 grid grid-cols-2 gap-2">
      <StatTile label="Budgeted income">{{ store.loading ? '—' : formatUSD(totalBudgetedIncome) }}</StatTile>
      <StatTile label="Total budgeted" :tone="isOver ? 'text-amber-500 dark:text-amber-400' : 'text-green-600 dark:text-green-400'">
        {{ store.loading ? '—' : formatUSD(totalAllocated) }}
      </StatTile>
    </dl>
  </GlowCard>
</template>
