<script setup lang="ts">
import { buildMonthCalendarCells, type MonthCalendarCell, type MonthCalendarIncome, type MonthCalendarTransfer } from '../../../utils/monthCalendar'
import type { DailySpendingHit } from '../../../utils/dailySpending'

const props = defineProps<{
  year: number
  month: number
  hits: DailySpendingHit[]
  income: MonthCalendarIncome[]
  transfers: MonthCalendarTransfer[]
  budgets: Array<{ id: string, color?: string | null }>
}>()

const emit = defineEmits<{
  /** A day was tapped; the date is YYYY-MM-DD */
  select: [dateKey: string]
}>()

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// The app can stay open past midnight, so "today" is read again on return.
const now = ref(new Date())
const refresh = () => { now.value = new Date() }
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(refresh, 60_000)
  document.addEventListener('visibilitychange', refresh)
})

onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})

const cells = computed(() => buildMonthCalendarCells(
  props.year,
  props.month,
  props.hits,
  props.income,
  props.transfers,
  now.value,
))

const monthDate = computed(() => new Date(props.year, props.month - 1, 1))
const monthName = computed(() => monthDate.value.toLocaleDateString('en-US', { month: 'long' }))
const monthLabel = computed(() => monthDate.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

function dayLabel(cell: MonthCalendarCell) {
  const count = cell.transactions.length
  const parts = [
    `${monthName.value} ${cell.day}${cell.isToday ? ', today' : ''}: ${currency.format(cell.spent)} spent across ${count} ${count === 1 ? 'transaction' : 'transactions'}`,
  ]
  if (cell.income) {
    parts.push(`${currency.format(cell.income.amount)} ${cell.income.isPlanned ? 'planned income' : 'income'}`)
  }
  if (cell.transfers) {
    parts.push(`${cell.transfers} ${cell.transfers === 1 ? 'transfer' : 'transfers'}`)
  }
  return parts.join(', ')
}

function transactionColor(budgetId: string | null) {
  return props.budgets.find(budget => budget.id === budgetId)?.color ?? '#6B7280'
}
</script>

<template>
  <GlowCard title="Daily activity" :subtitle="monthLabel">
    <div class="mt-3 grid grid-cols-7" aria-hidden="true">
      <span
        v-for="weekday in weekdays"
        :key="weekday"
        class="pb-1.5 text-center text-[10px] font-bold uppercase tracking-wide text-green-600 sm:text-xs dark:text-green-400"
      >
        {{ weekday }}
      </span>
    </div>

    <div class="grid grid-cols-7 gap-1 sm:gap-2" :aria-label="`Daily activity calendar for ${monthLabel}`">
      <div
        v-for="(cell, index) in cells"
        :key="cell?.dateKey ?? `empty-${index}`"
        class="aspect-square min-w-0"
      >
        <button
          v-if="cell"
          type="button"
          class="relative flex size-full cursor-pointer flex-col rounded-xl border-2 p-1 text-left transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 active:scale-95"
          :class="cell.isToday
            ? 'border-green-500 bg-green-500/10'
            : 'border-transparent bg-gray-500/5 dark:bg-white/5'"
          aria-haspopup="dialog"
          :aria-current="cell.isToday ? 'date' : undefined"
          :aria-label="dayLabel(cell)"
          :title="dayLabel(cell)"
          @click="emit('select', cell.dateKey)"
        >
          <span class="text-xs font-bold leading-none sm:text-sm">{{ cell.day }}</span>
          <!-- The logo's coin: filled once the day arrives, an outline while planned -->
          <span
            v-if="cell.income"
            class="absolute right-px top-0.5 flex size-3.5 items-center max-[359px]:right-0 max-[359px]:top-auto max-[359px]:bottom-0 max-[359px]:size-3 justify-center rounded-full border-[1.5px] border-green-500 text-[9px] font-extrabold leading-none sm:size-5 sm:text-xs"
            :class="cell.income.isPlanned ? 'text-green-600 dark:text-green-400' : 'bg-green-500 text-white'"
            aria-hidden="true"
          >$</span>
          <!-- A busy day's markers are cut off inside its own square -->
          <span
            class="mt-auto flex min-h-0 flex-wrap items-end gap-0.5 overflow-hidden max-[359px]:gap-px"
            :class="{ 'max-[359px]:pr-3': cell.income }"
            aria-hidden="true"
          >
            <!-- Arrows, so transfers are not read as another expense dot. First, so
                 that a busy day never cuts them off. -->
            <UIcon
              v-if="cell.transfers"
              name="heroicons:arrows-right-left-20-solid"
              class="-my-0.5 size-3 shrink-0 text-blue-500 max-[359px]:size-2.5 sm:size-4"
            />
            <span
              v-for="transaction in cell.transactions"
              :key="transaction.id"
              class="size-1.5 rounded-full max-[359px]:size-1 sm:size-2"
              :style="{ backgroundColor: transactionColor(transaction.budgetId) }"
            />
          </span>
        </button>
      </div>
    </div>

    <div class="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
      <span class="flex items-center gap-1.5">
        <span class="flex size-3.5 items-center justify-center rounded-full border-[1.5px] border-green-500 bg-green-500 text-[9px] font-extrabold leading-none text-white">$</span>
        Income
      </span>
      <span class="flex items-center gap-1.5">
        <span class="flex size-3.5 items-center justify-center rounded-full border-[1.5px] border-green-500 text-[9px] font-extrabold leading-none text-green-600 dark:text-green-400">$</span>
        Planned income
      </span>
      <span class="flex items-center gap-1.5">
        <UIcon name="heroicons:arrows-right-left-20-solid" class="size-3.5 text-blue-500" />
        Transfer
      </span>
    </div>
    <p class="mt-2 text-center text-xs text-muted">Tap a day to see its transactions.</p>
  </GlowCard>
</template>
