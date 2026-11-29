<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { useTransactionViewStore } from '~/stores/transactionView'
import { useSelectedMonthTitle } from '~/composables/useSelectedMonthTitle'

useHead({ title: 'Cash Flow | Budgify' })

const transactionView = useTransactionViewStore()
const store = useFinanceStore()
const { monthTitle } = useSelectedMonthTitle()

const typeOptions = [
  { value: 'expense' as const, label: 'Expenses' },
  { value: 'income' as const, label: 'Income' },
  { value: 'transfer' as const, label: 'Transfers' },
]

// The selected tab's total for the month
const hero = computed(() => {
  const { label, rows } = {
    expense: { label: 'Spent', rows: store.budgetHits },
    income: { label: 'Income', rows: store.income },
    transfer: { label: 'Transferred', rows: store.transfers },
  }[transactionView.selectedType]

  return {
    label: `${label} in ${monthTitle.value}`,
    amount: rows.reduce((sum: number, row: any) => sum + (Number(row.amount) || 0), 0),
  }
})
</script>

<template>
  <div>
    <AppHeader title="Cashflow" />

    <UContainer class="max-w-none lg:px-0">
      <div class="pt-3 lg:px-4 lg:pb-3">
        <MonthSelector />
      </div>

    <!-- Mobile/tablet: segmented transaction view -->
    <div data-month-content class="pb-28 lg:pb-6 lg:hidden">
      <div class="mt-4">
        <SegmentedControl class="mb-3" label="Transaction type" :options="typeOptions" :selected="transactionView.selectedType" @select="transactionView.selectType" />
        <HeroCard :label="hero.label" :loading="store.loading">
          <HomeCountUpAmount :amount="hero.amount" />
        </HeroCard>
      </div>

      <CashflowAllExpenses v-if="transactionView.selectedType === 'expense'" />
      <CashflowAllIncome v-else-if="transactionView.selectedType === 'income'" />
      <CashflowAllTransfers v-else />
    </div>

    <!-- Desktop: combined table -->
    <div data-month-content class="hidden lg:block pb-6">
      <CashflowTransactionsTable />
    </div>
    </UContainer>
  </div>
</template>
