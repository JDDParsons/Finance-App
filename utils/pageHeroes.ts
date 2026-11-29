import { formatWholeDollars } from './remainingFunds.ts'

/**
 * What the hero cards on the budgets and savings pages say. As on the Home card,
 * the figure is shown without a sign, so the label says which way it goes.
 * Amounts are whole dollars, so one that rounds to nothing is never a warning.
 */
export interface PageHero {
  label: string
  amount: number
  caption: string
  warning: boolean
}

const wholeDifference = (a: number, b: number) => Math.round(a - b) || 0

export function describeAllocation({ income, allocated, monthName }: {
  income: number
  allocated: number
  monthName: string
}): PageHero {
  const amount = wholeDifference(income, allocated)
  const warning = amount < 0

  return {
    label: warning ? `Over budget in ${monthName}` : `Left to budget in ${monthName}`,
    amount,
    caption: `${formatWholeDollars(allocated)} of ${formatWholeDollars(income)} allocated`,
    warning,
  }
}

export function describeIncomeTarget({ planned, received, monthName }: {
  planned: number
  received: number
  monthName: string
}): PageHero {
  const above = wholeDifference(received, planned) > 0

  return {
    label: above ? `Above target in ${monthName}` : `Still expected in ${monthName}`,
    amount: Math.abs(wholeDifference(planned, received)),
    caption: `${formatWholeDollars(received)} of ${formatWholeDollars(planned)} received`,
    // Income still to come is not a problem
    warning: false,
  }
}

/** `since` and `through` are month names; `through` is only set for a month still under way. */
export function describeSavings({ total, since, through }: {
  total: number
  since: string
  through: string | null
}): PageHero {
  const amount = Math.round(total) || 0
  const warning = amount < 0

  if (through) {
    return {
      label: warning ? 'On track to overspend' : 'You could save',
      amount,
      caption: `${since} to the end of ${through}, based on your budgets`,
      warning,
    }
  }

  return {
    label: warning ? 'You overspent' : 'You saved',
    amount,
    caption: `Since ${since}`,
    warning,
  }
}
