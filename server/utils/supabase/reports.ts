import type { SupabaseClient } from '@supabase/supabase-js'

import { fetchAllRows } from '../../../utils/fetchAllRows'
import { monthStart } from '../../../utils/monthRange'
import type { DateRange } from '../../../utils/expenseReport'
import { EXPENSE_SELECT, getUserProfiles, withTagNames } from './hits'

function getClient(supabase: SupabaseClient) {
  return supabase.schema('finance-app')
}

const firstOfMonth = (date: string) => monthStart(Number(date.slice(0, 4)), Number(date.slice(5, 7)))

/**
 * Every expense in a date range, both ends included, with what is needed to show
 * them: the household's expense budgets (an old expense can have a budget that
 * the open month does not), which budgets each month of the range has, and the
 * people who added the expenses.
 */
export async function getExpenseReport(supabase: SupabaseClient, householdId: string, { from, to }: DateRange) {
  const [hits, budgets, periods] = await Promise.all([
    fetchAllRows<any>((first, last) => getClient(supabase)
      .from('Budget_Hit')
      .select(EXPENSE_SELECT, { count: 'exact' })
      .eq('household_id', householdId)
      .eq('type', 'Expense')
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: false })
      // A second order keeps rows of one day from moving between pages.
      .order('id', { ascending: true })
      .range(first, last)),
    fetchAllRows<any>((first, last) => getClient(supabase)
      .from('Budgets')
      .select('id, name, color, icon', { count: 'exact' })
      .eq('household_id', householdId)
      .eq('type', 'Expense')
      .order('name')
      .order('id')
      .range(first, last)),
    fetchAllRows<{ budget_id: string; date: string }>((first, last) => getClient(supabase)
      .from('Budget_Period')
      .select('budget_id, date', { count: 'exact' })
      .eq('household_id', householdId)
      .gte('date', firstOfMonth(from))
      .lte('date', to)
      .order('date')
      .order('budget_id')
      .range(first, last)),
  ])

  const userIds = [...new Set(hits.map(hit => hit.user_id).filter(Boolean))] as string[]
  const [expenses, profiles] = await Promise.all([
    withTagNames(supabase, hits),
    getUserProfiles(supabase, userIds),
  ])

  return { expenses, budgets, periods, profiles }
}
