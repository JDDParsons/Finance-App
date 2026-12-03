import { isJpeg, RECEIPT_MAX_BYTES } from '../../../../utils/receipts'

export default defineEventHandler(async (event) => {
  const { supabase } = await requireAuth(event)
  const id = getRouterParam(event, 'id')!
  // Refuse an oversized request before reading it; the extra room is for the multipart wrapper.
  if (Number(getRequestHeader(event, 'content-length') ?? 0) > RECEIPT_MAX_BYTES + 4096) {
    throw createError({ statusCode: 413, statusMessage: 'The photo is too large.' })
  }
  const photo = (await readMultipartFormData(event))?.find(part => part.name === 'photo')
  if (!photo || !isJpeg(photo.data)) {
    throw createError({ statusCode: 400, statusMessage: 'A JPEG photo is required.' })
  }
  if (photo.data.length > RECEIPT_MAX_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'The photo is too large.' })
  }
  return saveReceipt(supabase, id, photo.data)
})
