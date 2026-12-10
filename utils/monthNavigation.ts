export interface Month {
  year: number
  month: number
}

const monthIndex = ({ year, month }: Month) => year * 12 + month - 1

/** The month's name, with the year only when it is not the current one. */
export function monthPickerLabel({ year, month }: Month, now = new Date()) {
  const name = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long' })
  return year === now.getFullYear() ? name : `${name} ${year}`
}

/** How many months the strip shows at once. */
export const STRIP_SIZE = 3

const monthAt = (index: number): Month => ({ year: Math.floor(index / 12), month: (index % 12) + 1 })
const currentOf = (now: Date): Month => ({ year: now.getFullYear(), month: now.getMonth() + 1 })

/** The newest month that can be opened: the current one, or a later one with data. */
export function latestMonth(available: Month[], now = new Date()): Month {
  return monthAt(Math.max(monthIndex(currentOf(now)), ...available.map(monthIndex)))
}

/** The oldest month that can be opened: the oldest with data, or the current one. */
export function oldestMonth(available: Month[], now = new Date()): Month {
  return monthAt(Math.min(monthIndex(currentOf(now)), ...available.map(monthIndex)))
}

/** The month's first three letters, for its button. */
export function monthAbbreviation({ year, month }: Month) {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short' })
}

/**
 * The months of the strip, oldest first, ending with `end`. A month can be opened
 * when it has data, and so can the current calendar month.
 */
export function monthStrip(available: Month[], end: Month, now = new Date(), size = STRIP_SIZE) {
  const openable = new Set([...available.map(monthIndex), monthIndex(currentOf(now))])
  return Array.from({ length: size }, (_, position) => {
    const month = monthAt(monthIndex(end) - size + 1 + position)
    return { ...month, abbreviation: monthAbbreviation(month), enabled: openable.has(monthIndex(month)) }
  })
}

/**
 * Where the strip ends after scrolling back a page, or null when it already
 * reaches the oldest month.
 */
export function olderStripEnd(available: Month[], end: Month, now = new Date(), size = STRIP_SIZE): Month | null {
  const oldest = monthIndex(oldestMonth(available, now))
  if (monthIndex(end) - size + 1 <= oldest) return null
  return monthAt(Math.max(monthIndex(end) - size, oldest + size - 1))
}

/**
 * Where the strip ends so that it shows the selected month: where it is if the
 * month is already in it, the newest end if the month is newer, or with the month
 * at the start if it is older.
 */
export function stripEndFor(selected: Month, end: Month, available: Month[], now = new Date(), size = STRIP_SIZE): Month {
  const latest = monthIndex(latestMonth(available, now))
  const at = monthIndex(selected)
  if (at > monthIndex(end)) return monthAt(latest)
  if (at < monthIndex(end) - size + 1) return monthAt(Math.min(latest, at + size - 1))
  return end
}
