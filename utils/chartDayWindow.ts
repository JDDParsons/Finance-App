// How many days the chart shows, by the day of the month it has reached
const DAY_WINDOWS = [
  { throughDay: 5, days: 7 },
  { throughDay: 10, days: 14 },
  { throughDay: 15, days: 21 },
]

/**
 * The number of days a month-long chart shows. The current month widens a week
 * at a time as it goes on; any other month (`today` is null) is shown in full.
 */
export function chartDayCount(daysInMonth: number, today: number | null) {
  const window = today === null ? undefined : DAY_WINDOWS.find(({ throughDay }) => today <= throughDay)
  return window?.days ?? daysInMonth
}
