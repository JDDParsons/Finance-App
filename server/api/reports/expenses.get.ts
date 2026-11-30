import { getExpenseReport } from '../../utils/supabase/reports'
import { dateRangeError } from '../../../utils/expenseReport'

export default defineEventHandler(async (event) => {
  const { user, supabase } = await requireAuth(event)
  const query = getQuery(event)
  const range = { from: String(query.from ?? ''), to: String(query.to ?? '') }
  const message = dateRangeError(range)
  if (message) throw createError({ statusCode: 400, message })

  const householdId = await resolveHouseholdId(supabase, user.id)
  return getExpenseReport(supabase, householdId, range)
})
