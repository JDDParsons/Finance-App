<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { useTransactionViewStore } from '~/stores/transactionView'

useHead({ title: 'Cash Flow | Budgify' })

const transactionView = useTransactionViewStore()
const store = useFinanceStore()

const typeOptions = [
  { value: 'expense' as const, label: 'Expenses' },
  { value: 'income' as const, label: 'Income' },
  { value: 'transfer' as const, label: 'Transfers' },
]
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
      <div class="mt-4 mb-2">
        <SegmentedControl class="mb-3" label="Transaction type" :options="typeOptions" :selected="transactionView.selectedType" @select="transactionView.selectType" />
      </div>

      <!-- One calendar for both tabs, so it stays put when switching between them -->
      <CashflowDailySpendingCalendar
        v-if="transactionView.selectedType !== 'transfer'"
        :year="store.selectedMonth.year"
        :month="store.selectedMonth.month"
        :hits="store.budgetHits"
        :income="store.income"
        :budgets="store.budgets"
      />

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
