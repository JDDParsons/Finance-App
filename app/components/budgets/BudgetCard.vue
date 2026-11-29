<script setup lang="ts">
interface BudgetCardBudget {
  id: string
  name: string
  color?: string | null
  icon?: string | null
  currentPeriod?: {
    amount?: number | null
  } | null
  totalHitAmount?: number | null
  type?: 'Expense' | 'Income'
}

const props = defineProps<{
  budget: BudgetCardBudget
}>()

const emit = defineEmits<{
  select: [budgetId: string]
}>()

const { budgetIcon } = useBudgetIcon()

const budgetAmount = computed(() => Number(props.budget.currentPeriod?.amount) || 0)
const spentAmount = computed(() => Number(props.budget.totalHitAmount) || 0)
const spentPercent = computed(() => {
  if (budgetAmount.value <= 0) return 0
  return (spentAmount.value / budgetAmount.value) * 100
})
const accentColor = computed(() => props.budget.color || '#34d399')
const iconName = computed(() => props.budget.icon ?? budgetIcon(props.budget.name))

// Bar width resets each 100% tier: 0-100 → green, 100-200 → yellow, 200+ → red
const barWidth = computed(() => {
  if (props.budget.type === 'Income') return Math.min(spentPercent.value, 100)
  if (spentPercent.value > 200) return Math.min(spentPercent.value - 200, 100)
  if (spentPercent.value > 100) return spentPercent.value - 100
  return Math.min(spentPercent.value, 100)
})

const barColor = computed(() => {
  if (props.budget.type === 'Income') return '#22c55e'
  if (spentPercent.value > 200) return '#ef4444'
  if (spentPercent.value > 100) return '#eab308'
  return '#22c55e'
})

// Track background upgrades to the previous tier's fill color once exceeded
const trackStyle = computed(() => {
  if (props.budget.type === 'Income') return {}
  if (spentPercent.value > 200) return { backgroundColor: '#eab308' }
  if (spentPercent.value > 100) return { backgroundColor: '#22c55e' }
  return {}
})

// The budget's colour, lit from the top like the Home cards
const cardStyle = computed(() => ({
  backgroundImage: `linear-gradient(to bottom, ${accentColor.value}33, ${accentColor.value}12)`,
  borderColor: `${accentColor.value}66`,
  boxShadow: `0 10px 18px -12px ${accentColor.value}`
}))

const iconWrapperStyle = computed(() => ({
  backgroundColor: accentColor.value,
  boxShadow: `0 4px 10px -2px ${accentColor.value}99`
}))

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value)
}
</script>

<template>
  <button
    type="button"
    class="group relative flex min-h-30 w-full flex-col items-center overflow-hidden rounded-2xl border px-2 pt-2 pb-5 text-center transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
    :style="cardStyle"
    :aria-label="`Open ${budget.name} budget`"
    @click="emit('select', budget.id)"
  >
    <p class="line-clamp-2 text-xs font-bold text-gray-800 dark:text-gray-100">
      {{ budget.name }}
    </p>

    <div
      class="mt-1 flex size-10 items-center justify-center rounded-full text-white ring-2 ring-white/70 dark:ring-white/15"
      :style="iconWrapperStyle"
    >
      <UIcon :name="iconName" class="size-5" />
    </div>

    <p class="mt-1 text-base font-extrabold leading-tight tracking-tight tabular-nums text-gray-900 dark:text-white">
      {{ formatCurrency(budgetAmount) }}
    </p>

    <div class="absolute inset-x-3 bottom-2.5 h-2 overflow-hidden rounded-full bg-gray-500/15 dark:bg-white/10" :style="trackStyle">
      <div
        class="h-full rounded-full transition-all duration-500"
        :style="{ width: `${barWidth}%`, backgroundColor: barColor }"
      />
    </div>
  </button>
</template>
