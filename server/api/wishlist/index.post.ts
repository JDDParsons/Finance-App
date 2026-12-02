import { validateWishlistCreate } from '../../../utils/wishlist'

export default defineEventHandler(async (event) => {
  const { supabase } = await requireAuth(event)
  const body = await readBody(event)

  const checked = validateWishlistCreate(body ?? {})
  if (!checked.ok) throw createError({ statusCode: 400, statusMessage: checked.error })

  return createWishlistItemIdempotent(supabase, requireOperationId(body?.operationId), checked.value)
})
