<script setup lang="ts">
import { useSavingsStore } from '~/stores/savings'
import { useSavingsTrend } from '~/composables/useSavingsTrend'
import { createTooltipToggle } from '../../../utils/chartTooltipToggle'
import { buildCompletedMonths } from '../../../utils/savingsChart'
import { buildWishlistFigures } from '../../../utils/wishlistFigures'
import { stripePattern } from '../../../utils/stripePattern'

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

// Each month is one bar stacking its income, expenses and savings. A month that spent
// more than it earned has the shortfall in red below zero.
const BAR_COLORS = { income: '#16a34a', expenses: '#ea580c', savings: '#eab308', shortfall: '#dc2626' }
const colorMode = useColorMode()

const chartData = computed(() => {
  // Income and expenses are striped, in white on the light page and dark on the dark one
  const stripe = colorMode.value === 'dark' ? 'rgb(15 23 43 / 0.6)' : 'rgb(255 255 255 / 0.65)'
  const dataset = (label: string, key: 'income' | 'expenses' | 'savings', fill: CanvasPattern | string) => ({
    label,
    data: chartMonths.value.map(m => m.hasData ? m[key] : null),
    backgroundColor: chartMonths.value.map(m => key === 'savings' && m.savings < 0 ? BAR_COLORS.shortfall : fill),
    // The legend shows the usual fill, even when the first month's bar is a shortfall
    legendFill: fill,
    borderRadius: 4,
  })

  return {
    labels: chartMonths.value.map(m => m.label.split(' ')[0]),
    datasets: [
      dataset('Income', 'income', stripePattern(BAR_COLORS.income, stripe)),
      dataset('Expenses', 'expenses', stripePattern(BAR_COLORS.expenses, stripe)),
      dataset('Savings', 'savings', BAR_COLORS.savings),
    ],
  }
})

// A second tap on the same month closes its tooltip
const barTooltip = createTooltipToggle()
// Another range puts other months in the same places, so the first tap opens again
watch(chartSpan, barTooltip.reset)

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  onClick: barTooltip.onClick,
  onHover: barTooltip.onHover,
  interaction: { mode: 'index' as const, intersect: false },
  plugins: {
    legend: {
      display: true,
      // The same fills as the bars, stripes included
      labels: {
        boxWidth: 12,
        padding: 16,
        generateLabels: (chart: any) => chart.data.datasets.map((dataset: any, index: number) => ({
          text: dataset.label,
          fillStyle: dataset.legendFill,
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
const wholeDollars = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })
const formatSavings = (value: number | null) => (value === null ? 'No data' : wholeDollars.format(value))
// Savings over the months the tabs have chosen, and their average per month. Months
// with no data are left out, so they do not pull the average down. Null with no data.
const spanMonthsWithData = computed(() => chartMonths.value.filter(m => m.hasData))
const spanSavings = computed(() => spanMonthsWithData.value.length
  ? spanMonthsWithData.value.reduce((sum, m) => sum + m.savings, 0)
  : null)
const spanAverage = computed(() => spanSavings.value === null
  ? null
  : spanSavings.value / spanMonthsWithData.value.length)
const tone = (value: number | null) => (value !== null && value < 0 ? 'text-red-600 dark:text-red-400' : 'text-highlighted')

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

      <!-- Chooses the months for the middle figure below, the chart and the projection -->
      <SegmentedControl class="mx-auto w-full max-w-56" label="Months shown" :options="spanOptions" :selected="chartSpan" @select="chartSpan = $event" />

      <GlowCard title="Your savings">
        <dl class="mt-2 grid grid-cols-3 gap-2">
          <StatTile label="Last month" :tone="tone(savingsFigures.lastMonthSavings)">
            {{ formatSavings(savingsFigures.lastMonthSavings) }}
          </StatTile>
          <StatTile :label="`Last ${chartSpan} months`" :tone="tone(spanSavings)">
            {{ formatSavings(spanSavings) }}
          </StatTile>
          <StatTile :label="`${chartSpan}-month average`" :tone="tone(spanAverage)">
            {{ formatSavings(spanAverage) }}
          </StatTile>
        </dl>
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
