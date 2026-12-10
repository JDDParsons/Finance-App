<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'

useHead({ title: 'Cash Flow | Budgify' })

const store = useFinanceStore()

const selectedDate = ref('')
const isDayOpen = ref(false)

function openDay(dateKey: string) {
  selectedDate.value = dateKey
  isDayOpen.value = true
}

// The open day belongs to the month on screen. Watch the month's value, not the object:
// every data refresh hydrates the store with a new (equal) selectedMonth object.
watch(() => `${store.selectedMonth.year}-${store.selectedMonth.month}`, () => { isDayOpen.value = false })
</script>

<template>
  <div>
    <UContainer class="max-w-none lg:px-0">
      <div class="pt-page-top lg:px-4 lg:pb-3">
        <MonthSelector />
      </div>

    <!-- Mobile/tablet: the month's calendar; a day opens its transactions -->
    <div data-month-content class="pt-4 lg:hidden">
      <div v-if="store.loading" class="flex justify-center py-12">
        <UIcon name="heroicons-solid:arrow-path" class="size-8 animate-spin text-primary-500" />
      </div>
      <UAlert v-else-if="store.error" color="error" :description="store.error" />
      <CashflowDailySpendingCalendar
        v-else
        :year="store.selectedMonth.year"
        :month="store.selectedMonth.month"
        :hits="store.budgetHits"
        :income="store.income"
        :transfers="store.transfers"
        :budgets="store.budgets"
        @select="openDay"
      />
    </div>

    <!-- Outside the loading states, so a refresh does not close it -->
    <CashflowDayTransactionsSheet v-model:open="isDayOpen" :date="selectedDate" />

    <!-- Desktop: combined table -->
    <div data-month-content class="hidden lg:block">
      <CashflowTransactionsTable />
    </div>

    <!-- Below the calendar on mobile and the table on desktop -->
    <div data-month-content class="pt-3 pb-28 lg:px-4 lg:pb-6">
      <CashflowReportsLink />
    </div>
    </UContainer>
  </div>
</template>
