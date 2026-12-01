/**
 * How the spending so far compares with the average by the same day of earlier
 * months. Null when there is nothing to compare: a day that has not happened
 * yet, or no average.
 */
export function spendingComparisonLabel(spending: number | null | undefined, average: number | null | undefined) {
  if (spending == null || !average || average <= 0) return null

  const percent = Math.round(((spending - average) / average) * 100)
  if (percent === 0) return 'Same as previous months'
  return `${Math.abs(percent)}% ${percent > 0 ? 'higher' : 'lower'} than previous months`
}
