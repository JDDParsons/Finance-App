<script setup lang="ts">
import { useSavingsStore } from '~/stores/savings'
import { useSavingsTrend } from '~/composables/useSavingsTrend'
import { chartGradient } from '../../../utils/chartGradient'
import { createTooltipToggle } from '../../../utils/chartTooltipToggle'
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

// Points at the top of the tapped month's bar, whichever of the two is taller
;(Tooltip.positioners as any).aboveBar = (elements: any[]) => elements.length
  ? { x: elements[0].element.x, y: Math.min(...elements.map(item => item.element.y)) }
  : false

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

// Each month is one bar: its expenses laid over its income, both from zero, so the green
// left showing is what was not spent. Each fill runs from light to deep, like the Home
// gauge.
const BAR_COLORS = {
  income: ['#86efac', '#22c55e'],
  expenses: ['#fbbf24', '#ea580c'],
}
const barFill = (key: 'income' | 'expenses') =>
  ({ chart }: any) => chartGradient(chart, 'down', BAR_COLORS[key])

const dataset = (label: string, key: 'income' | 'expenses', order: number) => ({
  label,
  data: chartMonths.value.map(m => m.hasData ? m[key] : null),
  backgroundColor: barFill(key),
  // The gradients are too small to read in the legend, so it has flat colours
  legendFill: BAR_COLORS[key][1],
  borderRadius: 4,
  // The lower number is drawn on top
  order,
})

const chartData = computed(() => ({
  labels: chartMonths.value.map(m => m.label.split(' ')[0]),
  datasets: [
    dataset('Income', 'income', 2),
    dataset('Expenses', 'expenses', 1),
  ],
}))

// A tap on a bar opens that month's tooltip. A second tap on it, or a tap anywhere
// else on the chart, closes it.
const barTooltip = createTooltipToggle()
// Another range puts other months in the same places, so the first tap opens again
watch(chartSpan, barTooltip.reset)

// The tooltip is drawn like the app's cards: their background and a green outline
const colorMode = useColorMode()
const TOOLTIP_COLORS = {
  light: { backgroundColor: '#ffffff', titleColor: '#64748b', bodyColor: '#0f172b' },
  dark: { backgroundColor: '#0f172b', titleColor: '#90a1b9', bodyColor: '#ffffff' },
}
const TOOLTIP_FONT = "'Plus Jakarta Sans', sans-serif"

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  // Room for the tooltip above a bar that reaches the top
  layout: { padding: { top: 20 } },
  onClick: barTooltip.onClick,
  onHover: barTooltip.onHover,
  interaction: { mode: 'index' as const, intersect: true },
  plugins: {
    legend: {
      display: true,
      // Flat colours to match the bars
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
    // One line for the month: what was saved
    tooltip: {
      ...TOOLTIP_COLORS[colorMode.value === 'dark' ? 'dark' : 'light'],
      position: 'aboveBar' as any,
      yAlign: 'bottom' as const,
      caretPadding: 6,
      borderColor: '#22c55e',
      borderWidth: 1.5,
      cornerRadius: 12,
      padding: { x: 12, y: 8 },
      titleFont: { family: TOOLTIP_FONT, size: 11, weight: 700 },
      titleMarginBottom: 2,
      bodyFont: { family: TOOLTIP_FONT, size: 14, weight: 800 },
      displayColors: false,
      filter: (_item: unknown, index: number) => index === 0,
      callbacks: {
        label: (ctx: any) => `Savings: ${formatCurrency(chartMonths.value[ctx.dataIndex]!.savings)}`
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
      stacked: false,
      beginAtZero: true,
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
}))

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
          <Bar v-else :data="chartData" :options="chartOptions" :plugins="[barTooltip.closeOutside]" />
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
