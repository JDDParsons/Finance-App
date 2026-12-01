<script setup lang="ts">
import { Line } from 'vue-chartjs'
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Interaction,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import { getRelativePosition } from 'chart.js/helpers'
import { useFinanceStore } from '~/stores/finance'
import { useHitsApi } from '~/composables/api/useHitsApi'
import { compactDollarLabel, dayAxisLabel, thousandTicks } from '../../../utils/chartAxisLabels'
import { chartDayCount } from '../../../utils/chartDayWindow'
import { chartGradient } from '../../../utils/chartGradient'
import { dayNearLine, tooltipAtPoint } from '../../../utils/chartLineHit'
import { createTooltipToggle } from '../../../utils/chartTooltipToggle'
import { spendingComparisonLabel } from '../../../utils/spendingComparison'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Title, Tooltip, Legend, Filler)

// Picks a day only when the pointer is on or near this month's spending line (and
// no closer to another line), and gives that day's point alone, so the tooltip
// points at it. Chart.js's own modes pick from anywhere, or only right on a
// day's point.
;(Interaction.modes as any).nearSpendingLine = (chart: any, event: any) => {
  const datasetIndex = chart.data.datasets.findIndex((dataset: { label?: string }) => dataset.label === 'Spending')
  if (datasetIndex < 0 || !chart.isDatasetVisible(datasetIndex)) return []
  const points = chart.getDatasetMeta(datasetIndex).data
  const otherLines = chart.data.datasets.flatMap((_: unknown, other: number) =>
    other !== datasetIndex && chart.isDatasetVisible(other) ? [chart.getDatasetMeta(other).data] : []
  )
  const index = dayNearLine(points, getRelativePosition(event, chart), otherLines)
  return index === null ? [] : [{ element: points[index], datasetIndex, index }]
}

// Keeps the tooltip's arrow on the picked day's point
;(Tooltip.positioners as any).atSpendingPoint = (items: { element: { x: number, y: number } }[]) =>
  items[0] ? tooltipAtPoint(items[0].element) : false

const store = useFinanceStore()
const { getDailySpendingAverage } = useHitsApi()
const spendingAverage = ref<{ dailyAverages: number[]; months: number } | null>(null)
let averageRequest = 0

watch(
  () => [store.selectedMonth.year, store.selectedMonth.month] as const,
  async ([year, month]) => {
    const request = ++averageRequest
    try {
      const result = await getDailySpendingAverage(year, month)
      if (request === averageRequest) spendingAverage.value = result
    } catch {
      if (request === averageRequest) spendingAverage.value = null
    }
  },
  { immediate: true }
)

// A day of the selected month, such as "Nov 20"
function dayTitle(day: number) {
  const { year, month } = store.selectedMonth
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const daysInMonth = computed(() => {
  const { year, month } = store.selectedMonth
  return new Date(year, month, 0).getDate()
})

// Today's day of the month while the current month is selected, otherwise null
const today = computed(() => {
  // Read the date again when records reload, so an app left open moves on with it.
  void store.budgetHits
  const { year, month } = store.selectedMonth
  const now = new Date()
  return year === now.getFullYear() && month === now.getMonth() + 1 ? now.getDate() : null
})

// The current month starts at a week and widens as it goes on. Budget and average
// reference lines continue to the last day shown, while spending stops at today.
const displayedDays = computed(() => chartDayCount(daysInMonth.value, today.value))

// Spread the month's budgeted income evenly across its calendar days, then
// accumulate it so the line remains comparable with cumulative spending.
const cumulativeDailyBudgetedIncome = computed(() => {
  const budgetedIncome = store.incomeBudgets.reduce(
    (sum, budget) => sum + (Number(budget.currentPeriod?.amount) || 0),
    0
  )
  const dailyBudgetedIncome = budgetedIncome / daysInMonth.value
  return Array.from(
    { length: displayedDays.value },
    (_, day) => dailyBudgetedIncome * (day + 1)
  )
})

// Spending is cumulative up to today (no nulls — chart is trimmed to today)
const cumulativeSpending = computed(() => {
  const cutoffDay = displayedDays.value

  const dailyTotals = Array(cutoffDay).fill(0)
  for (const hit of store.budgetHits) {
    const amount = Number(hit.amount) || 0
    const day = Number(String(hit.date ?? '').slice(8, 10))
    if (!day || day > cutoffDay) continue
    dailyTotals[day - 1] += amount
  }

  const cumulative: number[] = []
  let running = 0
  for (let i = 0; i < cutoffDay; i++) {
    running += dailyTotals[i]
    cumulative.push(running)
  }
  return cumulative
})

// Highlight today for the current month, or the final day for past months.
const spendingPointRadii = computed(() => {
  const len = cumulativeSpending.value.length
  const highlightedIndex = today.value === null ? len - 1 : today.value - 1
  return Array.from({ length: len }, (_, index) => index === highlightedIndex ? 6 : 0)
})

const cumulativeAverageSpending = computed(() => {
  if (!spendingAverage.value) return null
  const cumulative: number[] = []
  let running = 0
  for (let day = 0; day < displayedDays.value; day++) {
    running += spendingAverage.value.dailyAverages[day] ?? 0
    cumulative.push(running)
  }
  return cumulative
})

const spendingChartData = computed(() => {
  const lastDay = today.value
  if (lastDay === null) return cumulativeSpending.value

  return cumulativeSpending.value.map((value, index) =>
    index < lastDay ? value : null
  )
})

// A soft glow under this month's line, so it stands out from the reference lines.
const spendingGlowPlugin = {
  id: 'spendingGlow',
  beforeDatasetDraw(chart: any, args: { index: number }) {
    if (chart.data.datasets[args.index]?.label !== 'Spending') return
    chart.ctx.save()
    chart.ctx.shadowColor = 'rgba(249, 115, 22, 0.65)'
    chart.ctx.shadowBlur = 12
  },
  afterDatasetDraw(chart: any, args: { index: number }) {
    if (chart.data.datasets[args.index]?.label === 'Spending') chart.ctx.restore()
  },
}

const chartData = computed(() => ({
  labels: Array.from({ length: displayedDays.value }, (_, i) => `${i + 1}`),
  datasets: [
    {
      label: 'Daily budgeted income',
      data: cumulativeDailyBudgetedIncome.value,
      borderColor: 'rgba(34, 197, 94, 0.85)',
      borderDash: [6, 5],
      backgroundColor: 'transparent',
      fill: {
        target: 1,
        above: 'rgba(34, 197, 94, 0.18)',
        below: 'transparent',
      },
      tension: 0.3,
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 2,
      order: 2,
    },
    {
      label: 'Spending',
      data: spendingChartData.value,
      borderColor: ({ chart }: { chart: any }) => chartGradient(chart, 'across', ['#fbbf24', '#f97316']),
      // Fades out below the line
      backgroundColor: ({ chart }: { chart: any }) =>
        chartGradient(chart, 'down', ['rgba(245, 158, 11, 0.35)', 'rgba(245, 158, 11, 0)']),
      fill: 'origin',
      borderWidth: 3,
      tension: 0.3,
      pointRadius: spendingPointRadii.value,
      pointHoverRadius: 7,
      pointBackgroundColor: '#F59E0B',
      pointBorderColor: '#FFFFFF',
      pointBorderWidth: 2,
    },
    ...(cumulativeAverageSpending.value ? [{
      label: 'Average spending',
      data: cumulativeAverageSpending.value,
      borderColor: '#9CA3AF',
      backgroundColor: 'transparent',
      borderDash: [6, 5],
      borderWidth: 2,
      fill: false,
      tension: 0,
      pointRadius: 0,
      pointHoverRadius: 0,
      order: 1,
    }] : []),
  ],
}))

const lineChart = ref()

watch(chartData, (newData) => {
  const chart = lineChart.value?.chart
  if (!chart) return
  chart.data.labels = newData.labels
  // Replace the collection because the optional average dataset arrives asynchronously.
  chart.data.datasets = newData.datasets as any
  chart.update('none')
}, { deep: true })

const tooltipToggle = createTooltipToggle()
// Another month's days are new, so the first tap on one opens it
watch(() => `${store.selectedMonth.year}-${store.selectedMonth.month}`, tooltipToggle.reset)

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  onClick: tooltipToggle.onClick,
  onHover: tooltipToggle.onHover,
  interaction: {
    mode: 'nearSpendingLine' as any,
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      displayColors: false,
      position: 'atSpendingPoint' as any,
      // Keeps the arrow clear of the enlarged point
      caretPadding: 9,
      callbacks: {
        title: (items: { dataIndex: number }[]) => items[0] ? dayTitle(items[0].dataIndex + 1) : '',
        label: (context: { dataIndex: number }) => spendingComparisonLabel(
          spendingChartData.value[context.dataIndex],
          cumulativeAverageSpending.value?.[context.dataIndex]
        ) ?? [],
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: '#9CA3AF',
        autoSkip: false,
        maxRotation: 0,
        callback: (_value: string | number, index: number) => dayAxisLabel(index + 1, displayedDays.value),
      },
    },
    y: {
      beginAtZero: true,
      // Chart.js would add $500 steps on low totals, so the ticks are set here.
      afterBuildTicks: (axis: { min: number; max: number; ticks: { value: number }[] }) => {
        const values = thousandTicks(axis.max)
        axis.ticks = values.map(value => ({ value }))
        axis.min = 0
        axis.max = values[values.length - 1]!
      },
      grid: { color: 'rgba(156,163,175,0.15)' },
      border: { display: false },
      ticks: {
        color: '#9CA3AF',
        callback: (value: string | number) => compactDollarLabel(Number(value)),
      },
    },
  },
}))
</script>

<template>
  <div>
    <USkeleton v-if="store.loading" class="w-full rounded-lg opacity-40" style="height: 205px;" />

    <template v-else>
      <div class="h-44 lg:h-[215px]">
        <Line ref="lineChart" :data="chartData" :options="chartOptions" :plugins="[spendingGlowPlugin]" />
      </div>
      <!-- The legend, in the same tinted tiles as the cards' figures -->
      <div class="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-muted">
        <span class="flex items-center gap-1.5 rounded-full bg-gray-500/5 px-2.5 py-1 dark:bg-white/5">
          <span class="inline-block h-1 w-4 rounded-full bg-linear-to-r from-amber-400 to-orange-500"></span>
          This month's spending
        </span>
        <span v-if="spendingAverage" class="flex items-center gap-1.5 rounded-full bg-gray-500/5 px-2.5 py-1 dark:bg-white/5">
          <span class="inline-block w-4 border-t-2 border-dashed border-gray-400"></span>
          Average spending
        </span>
        <span class="flex items-center gap-1.5 rounded-full bg-gray-500/5 px-2.5 py-1 dark:bg-white/5">
          <span class="inline-block w-4 border-t-2 border-dashed border-green-500"></span>
          Projected daily budgeted income
        </span>
      </div>
    </template>
  </div>
</template>
