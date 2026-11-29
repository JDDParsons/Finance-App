<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { useTransactionViewStore } from '~/stores/transactionView'
import { useSelectedMonthTitle } from '~/composables/useSelectedMonthTitle'
import { describeAllocation, describeIncomeTarget } from '../../../utils/pageHeroes'

useHead({ title: 'Budgets | Budgify' })

const store = useFinanceStore()
const transactionView = useTransactionViewStore()
const router = useRouter()
const route = useRoute()
const loading = computed(() => store.loading)
const error = computed(() => store.error)

const selectedType = computed<'Expense' | 'Income'>(() => transactionView.selectedType === 'income' ? 'Income' : 'Expense')
const displayBudgets = computed(() =>
  [...(selectedType.value === 'Income' ? store.incomeBudgets : store.budgets)]
    .sort((a: any, b: any) => (b.currentPeriod?.amount || 0) - (a.currentPeriod?.amount || 0))
)
const desktopBudgets = computed(() => [...store.budgets, ...store.incomeBudgets])
const plannedIncome = computed(() => store.incomeBudgets.reduce((sum, b) => sum + (Number(b.currentPeriod?.amount) || 0), 0))
const receivedIncome = computed(() => store.income.reduce((sum, row) => sum + (Number(row.amount) || 0), 0))
const totalAllocated = computed(() => store.budgets.reduce((sum, b) => sum + (Number(b.currentPeriod?.amount) || 0), 0))
const formatCurrency = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0, minimumFractionDigits: 0 })

const { monthTitle } = useSelectedMonthTitle()
const hero = computed(() => selectedType.value === 'Income'
  ? describeIncomeTarget({ planned: plannedIncome.value, received: receivedIncome.value, monthName: monthTitle.value })
  : describeAllocation({ income: plannedIncome.value, allocated: totalAllocated.value, monthName: monthTitle.value }))

const typeOptions = [
  { value: 'Expense' as const, label: 'Expenses' },
  { value: 'Income' as const, label: 'Income' },
]

function selectType(type: 'Expense' | 'Income') {
  transactionView.selectType(type === 'Income' ? 'income' : 'expense')
  router.replace({ path: '/budgets', query: type === 'Income' ? { type: 'income' } : {} })
}

function openBudget(budgetId: string, budgetType: 'Expense' | 'Income' = selectedType.value) {
  router.push({ path: `/budgets/${budgetId}`, query: budgetType === 'Income' ? { type: 'income' } : {} })
}

function addBudget(budgetType: 'Expense' | 'Income' = selectedType.value) {
  router.push({ path: '/budgets/create', query: budgetType === 'Income' ? { type: 'income' } : {} })
}

watch(
  () => route.query.type,
  type => {
    if (type === 'income' || type === 'expense') {
      transactionView.selectType(type)
    } else if (transactionView.selectedType === 'income') {
      router.replace({ path: '/budgets', query: { type: 'income' } })
    }
  },
  { immediate: true }
)
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="Budgets" />

    <UContainer class="max-w-none lg:px-0">
      <div class="pt-3 lg:px-4">
        <MonthSelector />
      </div>

      <div data-month-content class="mt-4 mb-2 lg:hidden">
        <SegmentedControl class="mb-3" label="Budget type" :options="typeOptions" :selected="selectedType" @select="selectType" />
        <HeroCard class="mb-3" :label="hero.label" :caption="hero.caption" :warning="hero.warning" :loading="loading">
          <HomeCountUpAmount :amount="hero.amount" />
        </HeroCard>
        <BudgetsAllocationGaugeBar v-if="selectedType === 'Expense'" />
        <GlowCard v-else title="Income progress">
          <dl class="mt-3 grid grid-cols-2 gap-2">
            <StatTile label="Planned">{{ formatCurrency(plannedIncome) }}</StatTile>
            <StatTile label="Received" tone="text-green-600 dark:text-green-400">{{ formatCurrency(receivedIncome) }}</StatTile>
          </dl>
        </GlowCard>
      </div>

      <UAlert v-if="error" class="mb-4" title="Error" :description="error" color="error" variant="soft" />

      <div v-if="loading" class="py-12 text-center">
        <p class="text-gray-400">Loading budgets...</p>
      </div>

      <template v-else>
        <div data-month-content class="grid grid-cols-3 gap-3 pb-28 sm:grid-cols-3 lg:hidden">
          <BudgetsBudgetCard
            v-for="budget in displayBudgets"
            :key="budget.id"
            :budget="budget"
            @select="openBudget"
          />
          <BudgetsAddBudgetCard @select="addBudget" />
        </div>

        <div data-month-content class="hidden pb-6 lg:block">
          <BudgetsTable :budgets="desktopBudgets" @select="openBudget" @add="addBudget" />
        </div>
      </template>
    </UContainer>
  </div>
</template>
