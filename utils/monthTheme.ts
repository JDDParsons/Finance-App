export interface MonthTheme {
  // The plant drawn on the month's panel (see monthArt.ts)
  plant: string
  // The panel's colour, light to dark. Both ends are dark enough for white text.
  from: string
  to: string
}

// One colour and plant per calendar month, the same every year
const THEMES: MonthTheme[] = [
  { plant: 'snowdrops', from: '#4a8db3', to: '#1f4f78' }, // January: ice blue
  { plant: 'violets', from: '#8a5fc9', to: '#4c2a85' }, // February: amethyst
  { plant: 'daffodils', from: '#b8810c', to: '#85540a' }, // March: spring gold
  { plant: 'cherry blossom', from: '#d65a86', to: '#9c2c5a' }, // April: blossom pink
  { plant: 'lily of the valley', from: '#31a06f', to: '#1a6a4a' }, // May: fresh green
  { plant: 'roses', from: '#b8348a', to: '#7a1d5a' }, // June: rose magenta
  { plant: 'sunflowers', from: '#d4731a', to: '#a8430e' }, // July: sunny orange
  { plant: 'water lilies', from: '#1d9bab', to: '#0f6475' }, // August: lake teal
  { plant: 'asters', from: '#5560cf', to: '#2f3585' }, // September: indigo
  { plant: 'maple leaves', from: '#b8562c', to: '#7a2e12' }, // October: rust
  { plant: 'poppies', from: '#668499', to: '#3a4f63' }, // November: blue-grey
  { plant: 'holly', from: '#c8402f', to: '#7f1d1d' }, // December: red
]

/** The colours and plant for a month number, 1 (January) to 12 (December). */
export function monthTheme(month: number): MonthTheme {
  return THEMES[(((month - 1) % 12) + 12) % 12]!
}

export const MONTH_THEMES = THEMES
