<script setup lang="ts">
import { useSavingsStore } from '~/stores/savings'
import { useSavingsTrend } from '~/composables/useSavingsTrend'
import { chartGradient } from '../../../utils/chartGradient'
import { buildCompletedMonths } from '../../../utils/savingsChart'
import { buildWishlistFigures } from '../../../utils/wishlistFigures'

useHead({ title: 'Savings | Budgify' })
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  BarElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend
} from 'chart.js'

ChartJS.register(BarElement, LinearScale, CategoryScale, Tooltip, Legend)

const savingsStore = useSavingsStore()
const appData = useAppData()

function formatCurrency(value: number) {
  const abs = Math.abs(value)
  const formatted = abs.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' })
  return value < 0 ? `-${formatted}` : formatted
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

// The page is about completed months, whichever month is open elsewhere. The app can
// stay open into a new month, so "today" is read again on return.
const today = ref(new Date())
const refreshToday = () => { today.value = new Date() }
const MONTHS_HELD = 12

function loadMonths(refresh = false) {
  if (!appData.isOffline.value) void savingsStore.ensureCompleted(today.value, MONTHS_HELD, refresh)
}

onMounted(() => {
  document.addEventListener('visibilitychange', refreshToday)
  // Fetched again on each visit, as an entry may have been added to a past month
  loadMonths(true)
})
onUnmounted(() => document.removeEventListener('visibilitychange', refreshToday))
// A reload of the app data can replace the totals with ones that miss the oldest month
watch([today, () => savingsStore.knownTotals], () => loadMonths())

const chartSpan = ref(6)
const spanOptions = [3, 6, 12].map(span => ({ value: span, label: `${span}M` }))

// Oldest to newest (left to right), ending with the month before today's
const chartMonths = computed(() => buildCompletedMonths(savingsStore.knownTotals, today.value, chartSpan.value))

// Each bar is the month's expenses with what was saved on top. A month that spent more
// than it earned has the shortfall below zero instead.
const BAR_COLORS = {
  expenses: ['#fbbf24', '#ea580c'] as [string, string],
  saved: ['#4ade80', '#059669'] as [string, string],
  short: ['#f87171', '#dc2626'] as [string, string],
}

const chartData = computed(() => ({
  labels: chartMonths.value.map(m => m.label.split(' ')[0]),
  datasets: [
    {
      label: 'Total expenses',
      data: chartMonths.value.map(m => m.hasData ? m.expenses : null),
      backgroundColor: ({ chart }: any) => chartGradient(chart, 'down', BAR_COLORS.expenses),
      borderRadius: 4,
    },
    {
      label: 'Total savings',
      data: chartMonths.value.map(m => m.hasData ? m.savings : null),
      backgroundColor: ({ chart, dataIndex }: any) => chartGradient(chart, 'down',
        (chartMonths.value[dataIndex]?.savings ?? 0) >= 0 ? BAR_COLORS.saved : BAR_COLORS.short),
      borderRadius: 4,
    },
  ],
}))

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index' as const, intersect: false },
  plugins: {
    legend: {
      display: true,
      // The gradients are too small to read in the legend, so it has flat colours
      labels: {
        boxWidth: 12,
        padding: 16,
        generateLabels: (chart: any) => chart.data.datasets.map((dataset: any, index: number) => ({
          text: dataset.label,
          fillStyle: index === 0 ? BAR_COLORS.expenses[1] : BAR_COLORS.saved[1],
          fontColor: '#9ca3af',
          lineWidth: 0,
          hidden: !chart.isDatasetVisible(index),
          datasetIndex: index,
        })),
      },
    },
    tooltip: {
      callbacks: {
        label: (ctx: any) =>
          ctx.raw !== null
            ? `${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`
            : 'No data'
      }
    }
  },
  scales: {
    x: {
      stacked: true,
      grid: { display: false },
      border: { display: false }
    },
    y: {
      stacked: true,
      ticks: {
        display: true,
        callback: (value: any) => {
          const abs = Math.abs(value)
          const formatted = abs >= 1000 ? `$${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}K` : `$${abs}`
          return value < 0 ? `-${formatted}` : formatted
        },
        maxTicksLimit: 5,
        font: { size: 11 }
      },
      grid: {
        display: true,
        drawTicks: false,
        color: (ctx: any) => ctx.tick.value === 0 ? 'rgba(156,163,175,0.6)' : 'rgba(156,163,175,0.15)'
      },
      border: { display: false }
    }
  }
}

// "Your savings" card
const savingsFigures = computed(() => buildWishlistFigures(savingsStore.knownTotals, today.value))
const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })
const formatSavings = (value: number | null) => (value === null ? 'No data' : currency.format(value))
const tone = (value: number | null) => (value !== null && value < 0 ? 'text-red-600 dark:text-red-400' : 'text-highlighted')

// Net savings note for the chart's range
const chartSummaryNote = computed(() => {
  const months = chartMonths.value.filter(m => m.hasData)
  const oldest = months[0]
  if (!oldest) return null
  const total = months.reduce((s, m) => s + m.savings, 0)
  const name = MONTH_NAMES[oldest.month - 1]
  const since = oldest.year === today.value.getFullYear() ? name : `${name} ${oldest.year}`
  const amount = '$' + Math.abs(total).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
  const positive = total >= 0

  return { prefix: positive ? 'You saved ' : 'You overspent ', amount, suffix: ` from ${since}`, positive }
})

const { savingsTrend } = useSavingsTrend(chartMonths)

const compoundProjection = computed(() => {
  const allMonths = chartMonths.value.filter((m: any) => m.hasData)
  if (allMonths.length === 0) return null
  const total = allMonths.reduce((s: number, m: any) => s + m.savings, 0)
  if (total <= 0) return null
  const future = total * Math.pow(1.07, 10)
  const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
  return {
    principal: fmt(total),
    future: fmt(future),
    growth: fmt(future - total),
  }
})

</script>

<template>
  <div class="min-h-screen">
    <UContainer class="max-w-none">
      <div class="pt-page-top">
        <SavingsHeader />
      </div>

    <div class="flex flex-col gap-3 pb-28 pt-4 lg:pb-6">

      <GlowCard title="Your savings">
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
        </p>
      </GlowCard>

      <GlowCard title="Savings trend">
        <!-- Savings trend summary -->
        <p
          class="text-sm font-bold"
          :class="savingsTrend.tone === 'positive' ? 'text-green-600 dark:text-green-400' : savingsTrend.tone === 'warning' ? 'text-amber-500 dark:text-amber-400' : 'text-muted'"
        >{{ savingsTrend.headline }}</p>
        <p class="text-xs text-muted">{{ savingsTrend.subtitle }}</p>

        <div class="mt-3 h-64 lg:h-96">
          <USkeleton v-if="savingsStore.loading" class="w-full h-full rounded-xl" />
          <Bar v-else :data="chartData" :options="chartOptions" />
        </div>

        <SegmentedControl class="mx-auto mt-3 max-w-56" label="Months shown" :options="spanOptions" :selected="chartSpan" @select="chartSpan = $event" />

        <p v-if="chartSummaryNote" class="mt-3 text-center text-sm text-muted">
          {{ chartSummaryNote.prefix }}<span :class="chartSummaryNote.positive ? 'text-green-600 dark:text-green-400' : 'text-amber-500 dark:text-amber-400'" class="font-bold">{{ chartSummaryNote.amount }}</span>{{ chartSummaryNote.suffix }}.
        </p>

      </GlowCard>

      <!-- 10-year compound interest projection -->
      <GlowCard v-if="compoundProjection" title="If you invested today" subtitle="Your savings at a 7% annual compound return">
        <dl class="mt-3 grid grid-cols-3 gap-2">
          <StatTile label="Saved">{{ compoundProjection.principal }}</StatTile>
          <StatTile label="Interest" tone="text-green-600 dark:text-green-400">{{ compoundProjection.growth }}</StatTile>
          <StatTile label="In 10 years" tone="text-green-600 dark:text-green-400">{{ compoundProjection.future }}</StatTile>
        </dl>
      </GlowCard>

    </div>
    </UContainer>
  </div>
</template>
