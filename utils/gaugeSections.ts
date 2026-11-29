export interface GaugeSection {
  label: string
  amount: number
  color: string
  /** For the "Other" section, what was grouped into it. */
  members?: Array<{ label: string, amount: number }>
}

// The share of the gauge a section needs to keep its rounded shape beside the
// gaps: about 16px of the inner arc on a phone.
export const MIN_SECTION_SHARE = 0.045
export const OTHER_COLOR = '#9CA3AFcc'
const MAX_LISTED_MEMBERS = 4

/**
 * The sections to draw, largest first. Those too small to keep their shape are
 * put together as "Other", at the end. If together they are still too small, the
 * next smallest join them. A section is never grouped by itself, so it keeps its
 * name when there is nothing to group it with.
 */
export function groupSmallSections(sections: GaugeSection[], gaugeTotal: number): GaugeSection[] {
  const sorted = sections.filter(section => section.amount > 0).sort((a, b) => b.amount - a.amount)
  const minimum = gaugeTotal * MIN_SECTION_SHARE
  const kept = sorted.filter(section => section.amount >= minimum)
  const grouped = sorted.slice(kept.length)
  if (!grouped.length) return sorted

  const total = () => grouped.reduce((sum, section) => sum + section.amount, 0)
  while (kept.length && total() < minimum) grouped.unshift(kept.pop()!)
  if (grouped.length < 2) return sorted

  return [...kept, {
    label: 'Other',
    amount: total(),
    color: OTHER_COLOR,
    members: grouped.map(({ label, amount }) => ({ label, amount })),
  }]
}

/** The lines listing what "Other" holds, short enough to fit over the chart. */
export function otherMemberLines(
  members: NonNullable<GaugeSection['members']>,
  format: (amount: number) => string,
) {
  // "And 1 more" would take the same room as the last name.
  const listed = members.length > MAX_LISTED_MEMBERS + 1 ? members.slice(0, MAX_LISTED_MEMBERS) : members
  const lines = listed.map(member => `${member.label}: ${format(member.amount)}`)
  if (listed.length < members.length) lines.push(`and ${members.length - listed.length} more`)
  return lines
}
