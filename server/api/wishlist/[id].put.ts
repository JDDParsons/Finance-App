import { validateWishlistEdit } from '../../../utils/wishlist'

export default defineEventHandler(async (event) => {
  const { user, supabase } = await requireAuth(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)

  const checked = validateWishlistEdit(body ?? {})
  if (!checked.ok) throw createError({ statusCode: 400, statusMessage: checked.error })

  return updateWishlistItem(supabase, user.id, id, checked.value)
})
