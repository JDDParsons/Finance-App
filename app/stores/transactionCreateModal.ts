import { defineStore } from 'pinia'
import { ref } from 'vue'
import { transactionDateFromQuery } from '../../utils/cashflowDates.ts'

export const useTransactionCreateModalStore = defineStore('transactionCreateModal', () => {
  const isOpen = ref(false)
  const initialDate = ref<string | null>(null)
  const initialBudgetId = ref<string | null>(null)
  const initialEntity = ref<string | null>(null)
  const initialAmount = ref<string | null>(null)
  const initialNoBudget = ref(false)

  function open(date?: string, budgetId?: string) {
    const today = new Date().toLocaleDateString('en-CA')
    initialDate.value = transactionDateFromQuery(date, today)
    initialBudgetId.value = budgetId ?? null
    isOpen.value = true
  }

  /**
   * Opens the form for an expense that is already known, with no budget: the payee and
   * amount are filled in and the form starts on the amount step. Used by the wishlist.
   */
  function openPrefilled(prefill: { entity: string; amount: string }) {
    open()
    initialEntity.value = prefill.entity
    initialAmount.value = prefill.amount
    initialNoBudget.value = true
  }

  function close() {
    isOpen.value = false
    initialDate.value = null
    initialBudgetId.value = null
    initialEntity.value = null
    initialAmount.value = null
    initialNoBudget.value = false
  }

  return {
    isOpen, initialDate, initialBudgetId, initialEntity, initialAmount, initialNoBudget,
    open, openPrefilled, close,
  }
})
