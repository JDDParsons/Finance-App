// The days of the month that are labelled along a month-long chart
const LABELLED_DAYS = [7, 14, 21, 28]

// A chart this short has room to label every day
const EVERY_DAY_UP_TO = 7

export function dayAxisLabel(day: number, daysShown: number) {
  return daysShown <= EVERY_DAY_UP_TO || LABELLED_DAYS.includes(day) ? String(day) : ''
}

const compactDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

// Short dollar amounts for an axis: $500, $1K, $1.5K
export function compactDollarLabel(value: number) {
  return compactDollars.format(value)
}

// The most steps that fit up the side of the chart
const MAX_AXIS_STEPS = 6

// Ticks from zero to just past the highest value, in whole thousands. Large
// totals step by 2, 5, 10 (and so on) thousand so the labels stay readable.
export function thousandTicks(highest: number) {
  const thousands = Math.max(Math.ceil(highest / 1000), 1)
  for (let magnitude = 1; ; magnitude *= 10) {
    for (const multiple of [1, 2, 5]) {
      const step = multiple * magnitude
      const steps = Math.ceil(thousands / step)
      if (steps <= MAX_AXIS_STEPS) {
        return Array.from({ length: steps + 1 }, (_, index) => index * step * 1000)
      }
    }
  }
}
