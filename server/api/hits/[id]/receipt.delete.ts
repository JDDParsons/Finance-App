export default defineEventHandler(async (event) => {
  const { supabase } = await requireAuth(event)
  return deleteReceipt(supabase, getRouterParam(event, 'id')!)
})
