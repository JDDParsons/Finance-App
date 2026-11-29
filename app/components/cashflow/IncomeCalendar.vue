<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'

const store = useFinanceStore()

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const today = new Date()

/** The month/year being displayed (driven by the store's selectedMonth). */
const year = computed(() => store.selectedMonth.year)
const month = computed(() => store.selectedMonth.month) // 1-based

/** Set of day-of-month numbers that have at least one income record. */
const incomeDays = computed<Set<number>>(() => {
  const set = new Set<number>()
  for (const row of store.income as any[]) {
    if (!row.date) continue
    // Avoid timezone shifts by parsing the date parts directly
    const [y, m, d] = (row.date as string).split('-').map(Number)
    if (y === year.value && m === month.value) {
      set.add(d)
    }
  }
  return set
})

/** Whether the displayed month is the real current month. */
const isCurrentMonth = computed(
  () => year.value === today.getFullYear() && month.value === today.getMonth() + 1
)

const todayDay = computed(() => isCurrentMonth.value ? today.getDate() : -1)

/**
 * Flat array of calendar cells.
 * Each cell is either null (empty padding) or a day number.
 */
const cells = computed<(number | null)[]>(() => {
  const firstDow = new Date(year.value, month.value - 1, 1).getDay() // 0=Sun
  const daysInMonth = new Date(year.value, month.value, 0).getDate()
  const result: (number | null)[] = Array(firstDow).fill(null)
  for (let d = 1; d <= daysInMonth; d++) result.push(d)
  // Pad to a full last row
  while (result.length % 7 !== 0) result.push(null)
  return result
})

const monthLabel = computed(() =>
  new Date(year.value, month.value - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' })
)
</script>

<template>
  <!-- Laid out like the Home page's daily activity calendar -->
  <GlowCard title="Income calendar" :subtitle="monthLabel">
    <!-- Day-of-week headers -->
    <div class="mt-3 grid grid-cols-7">
      <span
        v-for="d in DAYS"
        :key="d"
        class="pb-1.5 text-center text-[10px] font-bold uppercase tracking-wide text-green-600 dark:text-green-400"
      >
        {{ d }}
      </span>
    </div>

    <!-- Calendar grid -->
    <div class="grid grid-cols-7 gap-1">
      <div v-for="(cell, i) in cells" :key="i" class="h-10 min-w-0">
        <!-- Day cell; the others are empty padding -->
        <span
          v-if="cell !== null"
          class="flex size-full select-none items-center justify-center rounded-xl border-2 text-sm font-bold"
          :class="[
            cell === todayDay ? 'border-green-500' : 'border-transparent',
            incomeDays.has(cell)
              ? 'bg-linear-to-br from-green-500 to-emerald-700 text-white shadow-md shadow-emerald-600/25'
              : cell === todayDay
                ? 'bg-green-500/10 text-highlighted'
                : isCurrentMonth && cell < todayDay
                  ? 'bg-gray-500/5 text-dimmed dark:bg-white/5'
                  : 'bg-gray-500/5 text-highlighted dark:bg-white/5',
          ]"
          :aria-current="cell === todayDay ? 'date' : undefined"
        >
          {{ cell }}
          <span v-if="incomeDays.has(cell)" class="sr-only">, income</span>
        </span>
      </div>
    </div>

    <!-- Legend -->
    <div class="mt-3 flex items-center justify-center gap-4 text-xs text-muted" aria-hidden="true">
      <span class="flex items-center gap-1.5">
        <span class="inline-block size-3 rounded bg-linear-to-br from-green-500 to-emerald-700" />
        Income date
      </span>
      <span class="flex items-center gap-1.5">
        <span class="inline-block size-3 rounded border-2 border-green-500" />
        Today
      </span>
    </div>
  </GlowCard>
</template>
