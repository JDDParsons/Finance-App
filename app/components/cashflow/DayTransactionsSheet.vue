<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { transactionsOnDate } from '../../../utils/dayTransactions'

// Everything recorded on one day, in a sheet that slides up from the bottom
const props = defineProps<{
  /** YYYY-MM-DD. Kept after closing, so the sheet has its content while it slides away. */
  date: string
}>()

const open = defineModel<boolean>('open', { default: false })

const store = useFinanceStore()
const transactionModal = useTransactionCreateModalStore()

const day = computed(() => transactionsOnDate(props.date, {
  expenses: store.budgetHits,
  income: store.income,
  transfers: store.transfers,
}))

function formatDate(options: Intl.DateTimeFormatOptions) {
  if (!props.date) return ''
  return new Date(`${props.date}T00:00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

const title = computed(() => formatDate({ weekday: 'long', month: 'long', day: 'numeric' }))

const subtitle = computed(() => {
  const daysAgo = (offset: number) => {
    const date = new Date()
    date.setDate(date.getDate() - offset)
    return date.toLocaleDateString('en-CA')
  }
  if (props.date === daysAgo(0)) return 'Today'
  if (props.date === daysAgo(1)) return 'Yesterday'
  return formatDate({ year: 'numeric' })
})

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

// Tapping a card expands it in place so its fields can be edited. One card at a time.
const expandedId = ref<string | null>(null)

function setExpanded(id: string, isExpanded: boolean) {
  if (isExpanded) expandedId.value = id
  else if (expandedId.value === id) expandedId.value = null
}

// Each opening starts with the cards collapsed
watch([open, () => props.date], () => { expandedId.value = null })
</script>

<template>
  <USlideover
    v-model:open="open"
    side="bottom"
    :title="title"
    :description="subtitle"
    :ui="{
      content: 'max-h-[85dvh] rounded-t-3xl sm:mx-auto sm:max-w-lg',
      title: 'text-2xl font-extrabold leading-tight tracking-tight',
      description: 'mt-0 text-sm font-semibold',
      body: 'overscroll-contain',
      footer: 'pb-[max(1rem,env(safe-area-inset-bottom))]',
    }"
  >
    <template #body>
      <p v-if="day.isEmpty" class="py-8 text-center text-muted">
        Nothing recorded on this day.
      </p>

      <div v-else class="flex flex-col gap-5">
        <section v-if="day.income.rows.length" class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="text-sm font-extrabold uppercase tracking-wide text-muted">Income</h3>
            <p class="text-sm font-extrabold tabular-nums">{{ currency.format(day.income.total) }}</p>
          </div>
          <div v-for="row in day.income.rows" :key="row.id">
            <IncomeCard
              :income-id="row.id"
              :expanded="expandedId === row.id"
              @update:expanded="setExpanded(row.id, $event)"
            />
            <p v-if="row.pending_sync || row.sync_error" class="mt-1 text-right text-xs" :class="row.sync_error ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'">
              {{ row.sync_error || 'Waiting to sync' }}
            </p>
          </div>
        </section>

        <section v-if="day.expenses.rows.length" class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="text-sm font-extrabold uppercase tracking-wide text-muted">Expenses</h3>
            <p class="text-sm font-extrabold tabular-nums">{{ currency.format(day.expenses.total) }}</p>
          </div>
          <div v-for="hit in day.expenses.rows" :key="hit.id">
            <ExpenseCard
              :expense-id="hit.id"
              :expanded="expandedId === hit.id"
              @update:expanded="setExpanded(hit.id, $event)"
            />
            <p v-if="hit.pending_sync || hit.sync_error" class="mt-1 text-right text-xs" :class="hit.sync_error ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'">
              {{ hit.sync_error || 'Waiting to sync' }}
            </p>
          </div>
        </section>

        <section v-if="day.transfers.rows.length" class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="text-sm font-extrabold uppercase tracking-wide text-muted">Transfers</h3>
            <p class="text-sm font-extrabold tabular-nums">{{ currency.format(day.transfers.total) }}</p>
          </div>
          <CashflowTransferList :transfers="day.transfers.rows" />
        </section>
      </div>
    </template>

    <template #footer>
      <UButton
        color="primary"
        icon="heroicons:plus-20-solid"
        class="justify-center rounded-full font-bold"
        size="lg"
        block
        @click="transactionModal.open(props.date)"
      >
        Add transaction
      </UButton>
    </template>
  </USlideover>
</template>
