import { groupSmallSections, type GaugeSection } from './gaugeSections.ts'

const FALLBACK_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316',
  '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6',
]

// Faint, so it reads as room still free and not as another budget
export const LEFT_TO_BUDGET_COLOR = '#6b728033'

export interface AllocationBudget {
  name: string
  color?: string | null
  currentPeriod?: { amount?: number | string | null } | null
}

/**
 * The slices of the budget allocation pie: one for each budget, largest first,
 * with the small ones put together as "Other". Budgeted income that no budget has
 * taken is the last slice. When the budgets add up to more than the income, they
 * fill the pie between them.
 */
export function allocationSlices(budgets: AllocationBudget[], budgetedIncome: number): GaugeSection[] {
  const sections = budgets
    .map(budget => ({
      label: budget.name,
      amount: Number(budget.currentPeriod?.amount) || 0,
      color: budget.color,
    }))
    .filter(section => section.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((section, index) => ({
      ...section,
      color: `${section.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length]}cc`,
    }))

  const allocated = sections.reduce((sum, section) => sum + section.amount, 0)
  const left = Math.max(budgetedIncome - allocated, 0)
  const slices = groupSmallSections(sections, allocated + left)

  // Rounding in the sums must not leave a sliver behind
  if (left < 0.005) return slices
  return [...slices, { label: 'Left to budget', amount: left, color: LEFT_TO_BUDGET_COLOR }]
}
