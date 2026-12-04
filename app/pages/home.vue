<script setup>
import { useBudgetIcon } from '~/composables/useBudgetIcon'
import { useProfileStore } from '~/stores/profile'
import { useSelectedMonthTitle } from '~/composables/useSelectedMonthTitle'
import { useStatusMessage } from '~/composables/useStatusMessage'
// import MonthlyExpensesChart from '~/components/home/MonthlyExpensesChart.vue'
import CumulativeSpendingChart from '~/components/home/CumulativeSpendingChart.vue'
import DailySpendingFigure from '~/components/home/DailySpendingFigure.vue'
import { resolveDonutIncome } from '../../utils/homeChart'
import { chartGradient } from '../../utils/chartGradient'
import { createTooltipToggle } from '../../utils/chartTooltipToggle'
import { describeRemaining } from '../../utils/remainingFunds'
import { gaugeGapPlugin } from '../../utils/gaugeGaps'
import { groupSmallSections, otherMemberLines } from '../../utils/gaugeSections'

useHead({ title: 'Home | Budgify' })
import { Doughnut } from 'vue-chartjs'
import { Chart as ChartJS, Title, Tooltip, Legend, ArcElement } from 'chart.js'
ChartJS.register(Title, Tooltip, Legend, ArcElement)

const store = useFinanceStore()
const profileStore = useProfileStore()
const { budgetIcon } = useBudgetIcon()
const { monthTitle } = useSelectedMonthTitle()
const UNCATEGORIZED_ICON = 'heroicons:question-mark-circle-solid'

onMounted(() => {
  resolveChartColors()
})

const baseTotalExpenses = computed(() =>
  store.budgetHits.reduce((sum, h) => sum + (Number(h.amount) || 0), 0)
)

const excludedExpenseIds = ref([])

const top10Expenses = computed(() => {
  return [...store.budgetHits]
    .sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))
    .slice(0, 5)
    .map(h => {
      const budget = store.budgets.find(b => b.id === h.budget_id)
      return {
        ...h,
        budgetName: budget?.name ?? 'Uncategorized',
        budgetColor: budget?.color ?? null,
        budgetIconName: budget ? (budget.icon ?? budgetIcon(budget.name)) : UNCATEGORIZED_ICON,
      }
    })
})

 watch(top10Expenses, (hits) => {
  const validIds = new Set(hits.map(h => h.id))
  excludedExpenseIds.value = excludedExpenseIds.value.filter(id => validIds.has(id))
})

const excludedTop10Total = computed(() => {
  const excludedSet = new Set(excludedExpenseIds.value)
  return top10Expenses.value.reduce((sum, hit) => {
    if (!excludedSet.has(hit.id)) return sum
    return sum + (Number(hit.amount) || 0)
  }, 0)
})

const totalExpenses = computed(() => Math.max(baseTotalExpenses.value - excludedTop10Total.value, 0))

const totalIncome = computed(() =>
  store.income.reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
)

const totalBudgetedIncome = computed(() =>
  store.incomeBudgets.reduce((sum, budget) => sum + (Number(budget.currentPeriod?.amount) || 0), 0)
)

const { statusMessage, isCurrentMonth } = useStatusMessage(totalIncome, totalExpenses)

const hasData = computed(() => store.income.length > 0 || store.budgetHits.length > 0 || store.incomeBudgets.length > 0)

const remaining = computed(() => Math.max(totalIncome.value - totalExpenses.value, 0))
const donutIncome = computed(() => resolveDonutIncome({
  isCurrentMonth: isCurrentMonth.value,
  actualIncome: totalIncome.value,
  budgetedIncome: totalBudgetedIncome.value,
}))
const chartRemaining = computed(() => Math.max(donutIncome.value.amount - totalExpenses.value, 0))
// Decided as the remaining card decides it: the carousel's shadows turn the warning
// colour while the month is overspent.
const isOverspent = computed(() => !store.loading && describeRemaining({
  income: donutIncome.value.amount,
  expenses: totalExpenses.value,
  monthName: monthTitle.value,
}).isOverspent)

// ── daily average & projection ───────────────────────────────────────────────
const daysElapsed = computed(() => {
  const { year, month } = store.selectedMonth
  const now = new Date()
  const isCurrentMonth = year === now.getFullYear() && month === (now.getMonth() + 1)
  if (isCurrentMonth) return now.getDate()
  return new Date(year, month, 0).getDate()
})

const daysInMonth = computed(() => {
  const { year, month } = store.selectedMonth
  return new Date(year, month, 0).getDate()
})

const daysRemaining = computed(() => {
  const { year, month } = store.selectedMonth
  const now = new Date()
  const isCurrentMonth = year === now.getFullYear() && month === (now.getMonth() + 1)
  if (!isCurrentMonth) return 0
  return daysInMonth.value - now.getDate()
})

const elapsedDailySpending = computed(() =>
  daysElapsed.value > 0 ? totalExpenses.value / daysElapsed.value : 0
)

const dailyBudgetedIncome = computed(() =>
  daysInMonth.value > 0 ? totalBudgetedIncome.value / daysInMonth.value : 0
)

const dailySpendingHits = computed(() => [
  ...store.prevMonthBudgetHits,
  ...store.budgetHits,
])

const projectedBalance = computed(() => {
  if (daysRemaining.value <= 0) return remaining.value
  const projectedTotalExpenses = elapsedDailySpending.value * daysInMonth.value
  return totalIncome.value - projectedTotalExpenses
})

// ── gauge needle ─────────────────────────────────────────────────────────────
const needleAngle = computed(() => {
  const ratio = Math.min(totalExpenses.value / Math.max(donutIncome.value.amount, 1), 1)
  return -90 + ratio * 180
})


function isExpenseExcluded(expenseId) {
  return excludedExpenseIds.value.includes(expenseId)
}

function toggleExpenseFromTotal(expenseId) {
  if (isExpenseExcluded(expenseId)) {
    excludedExpenseIds.value = excludedExpenseIds.value.filter(id => id !== expenseId)
    return
  }
  excludedExpenseIds.value = [...excludedExpenseIds.value, expenseId]
}

const chartColors = ref({
  expenses: '#f59e0b',
  remaining: '#22c55e',
})
const NO_BUDGET_COLOR = '#9CA3AF'

const FALLBACK_PALETTE = [
  '#6366F1', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#14B8A6', '#F97316', '#84CC16', '#06B6D4', '#10B981',
]

function resolveChartColors() {
  const style = getComputedStyle(document.documentElement)
  const primary = style.getPropertyValue('--ui-primary').trim()
  const warning = style.getPropertyValue('--ui-warning').trim()
  if (primary && primary.startsWith('#')) chartColors.value.remaining = primary
  if (warning && warning.startsWith('#')) chartColors.value.expenses = warning
}

// Both rings share one corner radius, so their sections look equally round
const ARC_RADIUS = 6
const gaugePlugins = [gaugeGapPlugin()]

const chartData = computed(() => {
  const excludedSet = new Set(excludedExpenseIds.value)

  // Compute per-budget totals (excluding any toggled-off top-5 hits)
  const budgetTotals = new Map()
  for (const h of store.budgetHits) {
    if (excludedSet.has(h.id)) continue
    const key = h.budget_id ?? '__none__'
    budgetTotals.set(key, (budgetTotals.get(key) ?? 0) + (Number(h.amount) || 0))
  }

  // Sort largest → smallest so the chart mirrors the stacked bar logic
  const sorted = [...budgetTotals.entries()].sort((a, b) => b[1] - a[1])

  let fallbackIdx = 0
  const budgetSections = sorted.map(([budgetId, total]) => {
    if (budgetId === '__none__') return { label: 'No budget', amount: total, color: `${NO_BUDGET_COLOR}80` }
    const budget = store.budgets.find(b => b.id === budgetId)
    const color = budget?.color ?? FALLBACK_PALETTE[fallbackIdx++ % FALLBACK_PALETTE.length]
    return { label: budget?.name ?? 'No budget', amount: total, color: `${color}cc` }
  })

  // Budgets too small to draw properly share one "Other" section
  const spent = budgetSections.reduce((sum, section) => sum + Math.max(section.amount, 0), 0)
  const sections = groupSmallSections(budgetSections, spent + chartRemaining.value)
  const labels = sections.map(section => section.label)
  const data = sections.map(section => section.amount)
  const backgroundColors = sections.map(section => section.color)
  const members = sections.map(section => section.members)

  // Append the Remaining slice
  labels.push('Remaining')
  data.push(chartRemaining.value)
  backgroundColors.push(`${chartColors.value.remaining}cc`)

  return {
    labels,
    // vue-chartjs tells the rings apart by `label` when the data changes. Without
    // one, the inner ring is rebuilt on every update and animates a second time.
    datasets: [
      {
        label: 'Totals',
        categoryLabels: ['Expenses', 'Remaining'],
        // The two totals glow from light to deep, like the cards above
        backgroundColor: ({ chart, dataIndex }) => chartGradient(chart, 'across', dataIndex === 0
          ? ['#fbbf24', '#ea580c']
          : ['#4ade80', '#059669']),
        borderWidth: 0,
        borderRadius: ARC_RADIUS,
        data: [totalExpenses.value, chartRemaining.value],
      },
      {
        label: 'Budgets',
        categoryLabels: labels,
        members,
        backgroundColor: backgroundColors,
        borderWidth: 0,
        borderRadius: ARC_RADIUS,
        data,
      },
    ],
  }
})

const glowPlugin = {
  id: 'arcGlow',
  beforeDatasetsDraw(chart) {
    const ctx = chart.ctx
    ctx.save()
    ctx.shadowBlur = 15
    ctx.shadowColor = 'rgba(255,255,255,1)'
  },
  afterDatasetsDraw(chart) {
    chart.ctx.restore()
  },
}

const donutTooltip = createTooltipToggle()
const toggleDonutTooltip = donutTooltip.onClick
// Another month's sections are new, so the first tap on one opens it
watch(() => `${store.selectedMonth.year}-${store.selectedMonth.month}`, donutTooltip.reset)

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  onClick: toggleDonutTooltip,
  cutout: '76%',
  circumference: 180,
  rotation: -90,
  radius:'90%',
  plugins: {
    legend: {
    display: false,
      position: 'bottom',
      labels: {
        font: { size: 14 },
      },
    },
    tooltip: {
      callbacks: {
        title: (items) => {
          const item = items[0]
          return item?.dataset.categoryLabels?.[item.dataIndex] ?? ''
        },
        label: (ctx) => {
          const value = ctx.parsed
          return ` $${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        },
        afterBody: (items) => {
          const item = items[0]
          const members = item?.dataset.members?.[item.dataIndex]
          return members ? otherMemberLines(members, wholeDollars) : []
        },
      },
    },
  },
}

const wholeDollars = (value) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`

// `id` stays put when the income label changes, so its figure counts on from the old one
const chartFigures = computed(() => [
  { id: 'expenses', label: 'Total expenses', amount: totalExpenses.value, tone: 'text-amber-500 dark:text-amber-400' },
  { id: 'income', label: donutIncome.value.label, amount: donutIncome.value.amount, tone: 'text-highlighted' },
  { id: 'remaining', label: 'Remaining funds', amount: chartRemaining.value, tone: 'text-green-600 dark:text-green-400' },
])
</script>

<template>
  <div class="min-h-screen">
    <UContainer class="max-w-none">
        <!-- Outside the content below, so a month without data can still be left -->
        <div class="pt-page-top">
            <MonthSelector />
        </div>

        <template v-if="store.loading || hasData">
        <div
          data-month-content
          class="transition-opacity duration-300"
          :class="{ 'opacity-40 pointer-events-none': store.refreshing }"
        >
        <div class="space-y-2">
            <div class="grid grid-cols-2 gap-3 pb-28 pt-3 lg:grid-rows-[auto_1fr] lg:pb-6">
                <!-- Tapping the card opens the month's income and expenses -->
                <NuxtLink
                    to="/breakdown"
                    class="col-span-2 block rounded-2xl focus-visible:outline-2 focus-visible:outline-primary"
                >
                    <HomeRemainingCard
                        :income="donutIncome.amount"
                        :expenses="totalExpenses"
                        :month-name="monthTitle"
                        :first-name="profileStore.profile?.first_name"
                        :loading="store.loading"
                    />
                    <span class="sr-only">View the monthly breakdown</span>
                </NuxtLink>

                <HomeChartCarousel class="col-span-2" :labels="['Expenses and income', 'Cumulative expenses', 'Budget allocation']">
                    <GlowCard
                        title="Expenses and income"
                        :subtitle="statusMessage.subtitle"
                        :warning="isOverspent"
                    >
                        <div v-if="store.loading" class="mx-auto h-[200px] w-full max-w-sm">
                            <USkeleton class="w-full h-full opacity-40" style="border-radius: 50% 50% 0 0 / 100% 100% 0 0;" />
                        </div>

                        <div v-else class="relative isolate mx-auto h-[200px] w-full max-w-sm">
                            <Doughnut class="relative z-20" :data="chartData" :options="chartOptions" :plugins="gaugePlugins" />
                            <GaugeNeedle :angle="needleAngle" :color="chartColors.expenses" />
                        </div>

                        <dl class="mt-2 grid grid-cols-3 gap-2 text-center">
                            <div
                                v-for="figure in chartFigures"
                                :key="figure.id"
                                class="flex min-w-0 flex-col justify-between gap-1 rounded-xl bg-gray-500/5 px-1 py-2 dark:bg-white/5"
                            >
                                <dt class="text-[10px] font-bold uppercase leading-tight tracking-wide text-muted">{{ figure.label }}</dt>
                                <dd class="text-lg font-extrabold leading-none tracking-tight tabular-nums max-[374px]:text-base" :class="figure.tone">
                                    <HomeCountUpAmount :amount="store.loading ? null : figure.amount" />
                                </dd>
                            </div>
                        </dl>
                    </GlowCard>

                    <GlowCard
                        title="Cumulative expenses"
                        subtitle="Compare your spending to previous months"
                        :warning="isOverspent"
                    >
                        <CumulativeSpendingChart class="mt-3" />
                    </GlowCard>

                    <HomeBudgetAllocationCard :warning="isOverspent" />
                </HomeChartCarousel>

                <DailySpendingFigure
                    :year="store.selectedMonth.year"
                    :month="store.selectedMonth.month"
                    :hits="dailySpendingHits"
                    :budgets="store.budgets"
                    :daily-budgeted-income="dailyBudgetedIncome"
                />
            </div>
        </div>

        </div> <!-- end transition wrapper -->
        </template>

        <div data-month-content v-else class="flex flex-col items-center justify-center py-24 text-center gap-4">
            <UIcon name="heroicons:chart-bar" class="w-16 h-16 text-muted opacity-30" />
            <div>
                <p class="text-xl font-semibold text-highlighted">No data for {{ monthTitle }}</p>
                <p class="text-sm text-muted mt-1">Upload transactions or add income to get started.</p>
            </div>
        </div>
    </UContainer>

  </div>
</template>
