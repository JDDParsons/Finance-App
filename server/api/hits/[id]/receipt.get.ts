export default defineEventHandler(async (event) => {
  const { supabase } = await requireAuth(event)
  return getReceiptUrl(supabase, getRouterParam(event, 'id')!)
})
