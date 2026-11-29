<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { getBudgetErrorMessage } from '~/utils/budgetErrors'
import HistoryLineChart from '~/components/budgets/HistoryLineChart.vue'

const route = useRoute()
const router = useRouter()
const store = useFinanceStore()
const { budgetIcon } = useBudgetIcon()
const { monthTitle } = useSelectedMonthTitle()

const budgetId = route.params.id as string

const budget = computed(() => [...store.budgets, ...store.incomeBudgets].find((b: any) => b.id === budgetId))
const isIncomeBudget = computed(() => budget.value?.type === 'Income')
const budgetHistory = computed(() => budget.value?.history ?? [])
const hasBudgetHistory = computed(() => budgetHistory.value.length >= 3)
const hasAverageMonthlySpending = computed(() =>
    budget.value?.averageMonthlySpending !== null && budget.value?.averageMonthlySpending !== undefined
)
const hasYtdBalance = computed(() =>
    budget.value?.ytdBalance !== null && budget.value?.ytdBalance !== undefined
)
const remainingAmount = computed(() => Number(budget.value?.totalRemainingAmount) || 0)
const isOverBudget = computed(() => remainingAmount.value < 0)
const ytdBalanceColor = computed(() => {
    const balance = Number(budget.value?.ytdBalance) || 0
    if (balance > 0) return '#22c55e'
    if (balance < 0) return '#ef4444'
    return '#6b7280'
})
const progressBarColor = computed(() => {
    const amount = Number(budget.value?.currentPeriod?.amount) || 0
    const spent = Number(budget.value?.totalHitAmount) || 0
    const percentage = amount > 0 ? (spent / amount) * 100 : 0

    if (isIncomeBudget.value) return '#22c55e'
    if (percentage > 200) return '#ef4444'
    if (percentage > 100) return '#eab308'
    return '#22c55e'
})

const budgetIconName = computed(() => {
    if (!budget.value) return 'heroicons:wallet-solid'
    return budget.value.icon ?? budgetIcon(budget.value.name)
})

const budgetIconStyle = computed(() => {
    const color = budget.value?.color || '#34d399'
    return {
        backgroundColor: `${color}1f`,
        color,
        borderColor: `${color}55`,
    }
})

useHead(computed(() => ({ title: budget.value ? `${budget.value.name} | Budgify` : 'Budget | Budgify' })))

const isEditModalOpen = ref(false)
const isDeletingBudget = ref(false)
const isWarningModalOpen = ref(false)
const warningMessage = ref('')
const spendingAverageTooltipOpen = ref(false)
const ytdBalanceTooltipOpen = ref(false)

function formatCurrency(value: number | null | undefined) {
    if (value === null || value === undefined) return '-'
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(value)
}

function handleEditDone() {
    isEditModalOpen.value = false
    store.fetchAll()
}

function handleExpenseUpdate() {
    store.fetchAll()
}

async function handleDeleteBudget() {
    const confirmed = confirm(`Remove this budget from ${monthTitle.value}? If this is its last budget period, the shared budget will also be deleted. This action cannot be undone.`)
    if (!confirmed) return
    const returnToIncome = isIncomeBudget.value

    try {
        isDeletingBudget.value = true
        await store.removeBudget(budgetId)
        await router.push({ path: '/budgets', query: returnToIncome ? { type: 'income' } : {} })
    } catch (error: any) {
        warningMessage.value = getBudgetErrorMessage(error, 'Unable to delete this budget. Please try again.')
        isWarningModalOpen.value = true
        console.error('Unable to delete budget:', error)
    } finally {
        isDeletingBudget.value = false
    }
}
</script>

<template>
    <div class="min-h-screen">
        <AppHeader title="Budget Details" />

        <UContainer class="max-w-none pt-3 pb-28 lg:pb-8">

        <div class="mb-4">
          <MonthSelector />
        </div>


        <!-- Back + Title row -->
        <div data-month-content class="flex items-center gap-3 mb-6">
            <UButton
                icon="heroicons-solid:arrow-left"
                color="neutral"
                variant="ghost"
                @click="router.push({ path: '/budgets', query: isIncomeBudget ? { type: 'income' } : {} })"
                aria-label="Back to budgets"
            />
            <div
                v-if="budget"
                class="flex size-10 shrink-0 items-center justify-center rounded-full border"
                :style="budgetIconStyle"
            >
                <UIcon :name="budgetIconName" class="size-5" />
            </div>
            <h1 class="text-3xl font-bold flex-1">{{ budget?.name ?? 'Budget' }}</h1>
            <UButton
                icon="heroicons:pencil-square"
                color="neutral"
                variant="ghost"
                aria-label="Edit budget"
                title="Edit budget"
                @click="isEditModalOpen = true"
            />
            <UButton
                icon="heroicons-solid:trash"
                color="neutral"
                variant="ghost"
                :aria-label="`Remove budget from ${monthTitle}`"
                :loading="isDeletingBudget"
                :disabled="isDeletingBudget"
                @click="handleDeleteBudget"
            />
        </div>

        <div data-month-content v-if="!budget" class="text-center py-20 text-gray-400">
            Budget not found.
        </div>

        <template v-else>
            <!-- Budget summary -->
            <section data-month-content class="mb-6 border-b border-gray-200 pb-6 dark:border-gray-800">
                <div :class="hasBudgetHistory ? 'grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-8' : ''">
                <div>
                <div class="grid grid-cols-3 gap-4 text-center mb-4">
                    <div>
                        <p class="text-xs text-gray-500 mb-1">{{ isIncomeBudget ? 'Planned' : 'Allocated' }}</p>
                        <p class="text-lg font-semibold">{{ formatCurrency(budget.currentPeriod?.amount) }}</p>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">{{ isIncomeBudget ? 'Received' : 'Spent' }}</p>
                        <p class="text-lg font-semibold">{{ formatCurrency(budget.totalHitAmount) }}</p>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500 mb-1">{{ isIncomeBudget ? (isOverBudget ? 'Above target' : 'Still expected') : (isOverBudget ? 'Over budget' : 'Remaining') }}</p>
                        <p class="text-lg font-semibold" :style="{ color: progressBarColor }">
                            {{ formatCurrency(isOverBudget ? Math.abs(remainingAmount) : remainingAmount) }}
                        </p>
                    </div>
                </div>
                <div class="mx-auto w-[85%]">
                    <BudgetsProgressBar
                        :value="budget.totalHitAmount"
                        :max="budget.currentPeriod?.amount"
                        :positive-overflow="isIncomeBudget"
                    />
                    <p class="mt-1 text-center text-xs" :style="{ color: progressBarColor }">
                        {{ budget.progress?.toFixed(1) ?? '0.0' }}% {{ isIncomeBudget ? 'received' : 'used' }}
                    </p>
                </div>
                <div v-if="hasAverageMonthlySpending || hasYtdBalance" class="mt-4 grid grid-cols-2 gap-4 text-center">
                    <div v-if="hasAverageMonthlySpending">
                        <div class="mb-1 flex items-center justify-center gap-1 whitespace-nowrap text-xs text-gray-500">
                            <span>{{ isIncomeBudget ? 'Income average' : 'Spending average' }}</span>
                            <UTooltip
                                v-model:open="spendingAverageTooltipOpen"
                                :text="`12-month average ${isIncomeBudget ? 'received' : 'spent'}, including $0 months with a budget.`"
                                :delay-duration="0"
                                :content="{ side: 'top', align: 'start', sideOffset: 8, collisionPadding: 12 }"
                                :arrow="{ width: 12, height: 6 }"
                                :ui="{
                                    content: 'h-auto max-w-40 py-1.5 ring-gray-500 dark:ring-gray-300',
                                    text: 'whitespace-normal text-center',
                                    arrow: 'fill-default stroke-gray-500 dark:stroke-gray-300'
                                }"
                            >
                                <UButton
                                    icon="heroicons:information-circle"
                                    color="neutral"
                                    variant="link"
                                    size="xs"
                                    class="min-h-0 p-0 text-gray-400"
                                    aria-label="About spending average"
                                    @click.stop="spendingAverageTooltipOpen = !spendingAverageTooltipOpen"
                                />
                            </UTooltip>
                        </div>
                        <p class="text-lg font-semibold">{{ formatCurrency(budget.averageMonthlySpending) }}</p>
                    </div>
                    <div v-if="hasYtdBalance" :class="{ 'col-start-2': !hasAverageMonthlySpending }">
                        <div class="mb-1 flex items-center justify-center gap-1 whitespace-nowrap text-xs text-gray-500">
                            <span>YTD variance</span>
                            <UTooltip
                                v-model:open="ytdBalanceTooltipOpen"
                                :text="isIncomeBudget ? 'Received minus planned this year.' : 'Budgeted minus spent this year.'"
                                :delay-duration="0"
                                :content="{ side: 'top', align: 'end', sideOffset: 8, collisionPadding: 12 }"
                                :arrow="{ width: 12, height: 6 }"
                                :ui="{
                                    content: 'h-auto max-w-40 py-1.5 ring-gray-500 dark:ring-gray-300',
                                    text: 'whitespace-normal text-center',
                                    arrow: 'fill-default stroke-gray-500 dark:stroke-gray-300'
                                }"
                            >
                                <UButton
                                    icon="heroicons:information-circle"
                                    color="neutral"
                                    variant="link"
                                    size="xs"
                                    class="min-h-0 p-0 text-gray-400"
                                    aria-label="About YTD balance"
                                    @click.stop="ytdBalanceTooltipOpen = !ytdBalanceTooltipOpen"
                                />
                            </UTooltip>
                        </div>
                        <p class="text-lg font-semibold" :style="{ color: ytdBalanceColor }">
                            {{ formatCurrency(budget.ytdBalance) }}
                        </p>
                    </div>
                </div>
                </div>
                <HistoryLineChart
                    v-if="hasBudgetHistory"
                    :history="budgetHistory"
                    :color="budget.color"
                    :income="isIncomeBudget"
                />
                </div>
            </section>

            <!-- Form + List stacked -->
            <div data-month-content class="flex flex-col gap-6">

                <!-- Expenses list -->
                <BudgetsExpensesList
                    v-if="!isIncomeBudget"
                    :budget-id="budgetId"
                    :budget-hits="budget.hits"
                    :budget-color="budget.color"
                    @update="handleExpenseUpdate"
                    @cancel="() => {}"
                />
                <BudgetsIncomeRecordsList
                    v-else
                    :budget-id="budgetId"
                    :records="budget.hits"
                    @update="handleExpenseUpdate"
                />

            </div>
        </template>

        <!-- Edit budget modal -->
        <UModal v-model:open="isEditModalOpen">
            <template #content>
                <UCard>
                    <template #header>
                        <h2 class="text-2xl font-bold">Edit budget</h2>
                    </template>
                    <BudgetsEdit
                        :budget-id="budgetId"
                        :budget-name="budget?.name"
                        :budget-amount="budget?.currentPeriod?.amount"
                        :budget-color="budget?.color"
                        :budget-icon="budget?.icon ?? null"
                        @update="handleEditDone"
                        @cancel="isEditModalOpen = false"
                    />
                </UCard>
            </template>
        </UModal>

        <WarningModal
            v-model:open="isWarningModalOpen"
            :message="warningMessage"
        />

        </UContainer>
    </div>
</template>
