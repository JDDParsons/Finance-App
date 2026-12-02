export interface SavingsTotal {
  year: number
  month: number
  income: number
  expenses: number
}

import type { Tag } from '../../utils/tags'
import type { WishlistItem } from '../../utils/wishlist'

export interface FinanceBootstrapData {
  selectedMonth: { year: number; month: number }
  availableMonths: Array<{ year: number; month: number }>
  budgets: any[]
  incomeBudgets: any[]
  budgetHits: any[]
  prevMonthBudgetHits: any[]
  income: any[]
  transfers: any[]
  userProfiles: Record<string, { firstName: string | null; avatarLink: string | null }>
  budgetEntities: Record<string, string[]>
  /** The household's tags. Missing in snapshots saved before tags existed. */
  tags?: Tag[]
  /** The wishlist: the household's items and the user's own personal ones. Missing in snapshots saved before the wishlist existed. */
  wishlist?: WishlistItem[]
}

export interface BootstrapResponse {
  schemaVersion: 1
  userId: string
  syncedAt: string
  profile: any
  accounts: any[]
  finance: FinanceBootstrapData
  savings: SavingsTotal[]
}

export interface OfflineFinanceSnapshot extends BootstrapResponse {
  // Version 2 added the wishlist. Snapshots saved by version 1 are discarded and fetched again.
  cacheVersion: 2
}
