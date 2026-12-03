<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { useTransactionViewStore } from '~/stores/transactionView'
import { getMissingBudgetPeriodMessage } from '~/utils/budgetErrors'

const props = defineProps<{
  initialDate?: string | null
  initialBudgetId?: string | null
  // An expense with no budget whose payee and amount are already known
  initialEntity?: string | null
  initialAmount?: string | null
  initialNoBudget?: boolean
}>()

const emit = defineEmits<{
  closed: []
}>()

// The installed iOS app cannot draw behind its status bar, so color the bar to
// match this screen's header. iOS may take the color from theme-color, the page
// background (create-modal-open in main.css) or the topmost fixed element (the
// modal content below). The hex values are the header color as a solid.
const colorMode = useColorMode()
useHead(() => ({
  htmlAttrs: { class: 'create-modal-open' },
  meta: [
    { name: 'theme-color', content: colorMode.value === 'dark' ? '#07261c' : '#f0fdf4' },
  ],
}))

const store = useFinanceStore()
const transactionView = useTransactionViewStore()
const { show: showOverlay } = useSuccessOverlay()

const step = ref<'choose-budget' | 'enter-amount'>('choose-budget')
const STEP_ORDER = ['choose-budget', 'enter-amount'] as const
const transitionDirection = ref<'forward' | 'back'>('forward')
const isStepTransitioning = ref(false)

function setStep(next: typeof step.value) {
  const from = STEP_ORDER.indexOf(step.value)
  const to = STEP_ORDER.indexOf(next)
  if (next === step.value) return
  transitionDirection.value = to >= from ? 'forward' : 'back'
  isStepTransitioning.value = true
  step.value = next
}

function finishStepTransition() {
  isStepTransitioning.value = false
}

const transactionType = computed({
  get: () => transactionView.selectedType,
  set: type => transactionView.selectType(type),
})
const selectedBudgetId = ref('')
const noBudget = ref(false)
const today = new Date().toLocaleDateString('en-CA')
const date = ref(props.initialDate ?? today)
const amount = ref('')
const entity = ref('')
const selectedEntity = ref<string | null>(null)
const notes = ref('')
const tags = ref<string[]>([])
const receipt = ref<Blob | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const accountId = ref<string | null>(null)
const fromAccountId = ref('')
const toAccountId = ref('')

const CLOSE_AFTER_SUCCESS_MS = 1500
let closeTimer: ReturnType<typeof setTimeout> | null = null

function resetForm() {
  const initialBudget = [...store.budgets, ...store.incomeBudgets]
    .find((budget: any) => budget.id === props.initialBudgetId)
  // No budget, with the payee and amount known: start on the amount step
  const prefilledNoBudget = !initialBudget && !!props.initialNoBudget
  step.value = initialBudget || prefilledNoBudget ? 'enter-amount' : 'choose-budget'
  transitionDirection.value = 'forward'
  isStepTransitioning.value = false
  selectedBudgetId.value = initialBudget?.id ?? ''
  noBudget.value = prefilledNoBudget
  date.value = props.initialDate ?? today
  amount.value = prefilledNoBudget ? (props.initialAmount ?? '') : ''
  entity.value = prefilledNoBudget ? (props.initialEntity ?? '') : ''
  selectedEntity.value = null
  notes.value = ''
  tags.value = []
  receipt.value = null
  error.value = null
  fromAccountId.value = ''
  toAccountId.value = ''
  if (prefilledNoBudget) transactionView.selectType('expense')
  if (initialBudget) {
    transactionView.selectType(initialBudget.type === 'Income' ? 'income' : 'expense')
    if (!store.budgetAllEntities.has(initialBudget.id)) {
      store.fetchBudgetEntities(initialBudget.id)
    }
  }
  accountId.value = transactionType.value === 'income'
    ? (store.defaultIncomeAccount?.id ?? null)
    : (store.defaultExpenseAccount?.id ?? null)
}

resetForm()

onBeforeUnmount(() => {
  if (closeTimer) clearTimeout(closeTimer)
})

const isIncome = computed(() => transactionType.value === 'income')
const isTransfer = computed(() => transactionType.value === 'transfer')

const activeBudgetId = computed(() => {
  if (noBudget.value) return null
  return selectedBudgetId.value || null
})

const allEntitySuggestions = computed((): string[] => {
  if (!activeBudgetId.value) return []
  return store.budgetAllEntities.get(activeBudgetId.value) ?? []
})

function handleBudgetSelect(selection: { budgetId: string | null; budgetName: string | null; noBudget: boolean; type: 'expense' | 'income' }) {
  transactionView.selectType(selection.type)
  selectedBudgetId.value = selection.budgetId ?? ''
  noBudget.value = selection.noBudget
  entity.value = ''
  selectedEntity.value = null
  notes.value = ''
  accountId.value = selection.type === 'income'
    ? (store.defaultIncomeAccount?.id ?? null)
    : (store.defaultExpenseAccount?.id ?? null)
  if (selection.budgetId && !store.budgetAllEntities.has(selection.budgetId)) {
    store.fetchBudgetEntities(selection.budgetId)
  }
  setStep('enter-amount')
}

function handleTransferSelect(selection: { fromAccountId: string; toAccountId: string }) {
  transactionView.selectType('transfer')
  fromAccountId.value = selection.fromAccountId
  toAccountId.value = selection.toAccountId
  setStep('enter-amount')
}

function close() {
  emit('closed')
}

// The expense is already saved here, so a photo that fails must not look like a failed entry.
async function attachReceipt(saved: any, photo: Blob) {
  if (saved.pending_sync) {
    alert('The expense will sync later, but the photo was not saved. Add it from the expense card once it has synced.')
    return
  }
  try {
    await store.saveReceipt(saved.id, photo)
  } catch (err) {
    console.error('Error saving receipt:', err)
    alert('The expense was saved, but the photo was not. Add it again from the expense card.')
  }
}

async function handleSubmit() {
  if (!isTransfer.value && !isIncome.value && !noBudget.value && !selectedBudgetId.value) {
    alert('Please select a budget')
    return
  }
  if (!date.value) { alert('Please select a date'); return }
  if (!amount.value) { alert('Please enter an amount'); return }

  try {
    loading.value = true
    error.value = null

    if (isTransfer.value) {
      await store.addTransfer(fromAccountId.value, toAccountId.value, parseFloat(amount.value), date.value)
    } else if (isIncome.value) {
      await store.addIncome(parseFloat(amount.value), date.value, entity.value, activeBudgetId.value, accountId.value, notes.value)
    } else {
      const budgetIdToSubmit = noBudget.value ? null : selectedBudgetId.value
      const saved = await store.addExpense(budgetIdToSubmit, date.value, amount.value, entity.value, accountId.value, notes.value, tags.value)
      if (receipt.value) await attachReceipt(saved, receipt.value)
    }

    await store.fetchAll()
    showOverlay()
    closeTimer = setTimeout(close, CLOSE_AFTER_SUCCESS_MS)
  } catch (err: any) {
    const budgetName = [...store.budgets, ...store.incomeBudgets]
      .find((budget: any) => budget.id === selectedBudgetId.value)?.name ?? 'This budget'
    error.value = getMissingBudgetPeriodMessage(err, budgetName, date.value)
      || err?.message
      || (isTransfer.value ? 'Error recording transfer' : isIncome.value ? 'Error recording income' : 'Error recording budget hit')
    alert(error.value)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UModal
    default-open
    fullscreen
    :dismissible="!loading"
    :ui="{
      content: 'bg-[#f0fdf4] dark:bg-[#07261c] lg:inset-autolg:top-1/2 lg:left-1/2 lg:h-[min(52rem,calc(100dvh-4rem))] lg:w-[min(42rem,calc(100vw-4rem))] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:overflow-hidden lg:rounded-xl lg:shadow-2xl lg:ring lg:ring-default',
    }"
    @update:open="(value) => { if (!value) close() }"
  >
    <template #content>
      <div class="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col bg-white dark:bg-gray-950">
        <!-- The portaled modal starts at the viewport top, outside the body's safe-area padding. -->
        <div
          class="shrink-0 border-b-4 bg-green-50 border-b-green-300 dark:bg-green-900/40 dark:border-green-900 px-2 py-2 pt-safe sm:px-4"
        >
          <UButton
            class="mt-1"
            color="primary"
            variant="ghost"
            size="xl"
            icon="heroicons:arrow-left"
            aria-label="Back"
            @click="close"
          />
        </div>

        <div class="relative flex-1 min-h-0 overflow-hidden">
          <Transition
            :name="transitionDirection === 'forward' ? 'slide-forward' : 'slide-back'"
            @after-enter="finishStepTransition"
            @enter-cancelled="finishStepTransition"
          >
            <CashflowCreateStepBudget
              v-if="step === 'choose-budget'"
              key="choose-budget"
              @select="handleBudgetSelect"
              @select-transfer="handleTransferSelect"
            />
            <CashflowCreateStepTransferAmount
              v-else-if="isTransfer"
              key="enter-transfer-amount"
              v-model:amount="amount"
              v-model:date="date"
              :from-account-id="fromAccountId"
              :to-account-id="toAccountId"
              :loading="loading"
              :error="error"
              @change-accounts="setStep('choose-budget')"
              @submit="handleSubmit"
            />
            <CashflowCreateStepAmount
              v-else
              key="enter-amount"
              v-model:amount="amount"
              v-model:date="date"
              v-model:account-id="accountId"
              v-model:entity="entity"
              v-model:selected-entity="selectedEntity"
              v-model:notes="notes"
              v-model:tags="tags"
              v-model:receipt="receipt"
              :transaction-type="transactionType"
              :selected-budget-id="selectedBudgetId"
              :no-budget="noBudget"
              :suggestions="allEntitySuggestions"
              :loading="loading"
              :error="error"
              @change-budget="setStep('choose-budget')"
              @submit="handleSubmit"
            />
          </Transition>
        </div>
      </div>
    </template>
  </UModal>
</template>

<style scoped>
.slide-forward-enter-active,
.slide-forward-leave-active,
.slide-back-enter-active,
.slide-back-leave-active {
  transition:
    transform 280ms cubic-bezier(0.4, 0, 0.2, 1),
    opacity 220ms ease;
  will-change: transform, opacity;
}

.slide-forward-enter-from,
.slide-forward-leave-to,
.slide-back-enter-from,
.slide-back-leave-to {
  opacity: 0;
}

.slide-forward-enter-to,
.slide-forward-leave-from,
.slide-back-enter-to,
.slide-back-leave-from {
  opacity: 1;
}

.slide-forward-leave-active,
.slide-back-leave-active {
  pointer-events: none;
}

.slide-forward-enter-from { transform: translate3d(3rem, 0, 0); }
.slide-forward-leave-to   { transform: translate3d(-3rem, 0, 0); }
.slide-back-enter-from    { transform: translate3d(-3rem, 0, 0); }
.slide-back-leave-to      { transform: translate3d(3rem, 0, 0); }
</style>
