import { createError } from 'h3'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { WishlistItem, WishlistItemInput } from '../../../utils/wishlist'
import { throwIfRowMissing } from './missing-row'

function getClient(supabase: SupabaseClient) {
  return supabase.schema('finance-app')
}

const COLUMNS = 'id, name, amount, color, icon, status, visibility, created_by, created_at, client_operation_id'

/** Turns the database's wishlist errors into HTTP errors the app can show or recognize. */
function throwWishlistError(error: { code?: string; message?: string }): never {
  if (error.code === '22023') {
    throw createError({ statusCode: 400, statusMessage: error.message })
  }
  throw error
}

function toItem(row: any): WishlistItem {
  return { ...row, amount: Number(row.amount) } as WishlistItem
}

/** The household's items, plus the caller's own personal ones (row level security). */
export async function getWishlistItems(supabase: SupabaseClient): Promise<WishlistItem[]> {
  const { data, error } = await getClient(supabase)
    .from('Wishlist_Item')
    .select(COLUMNS)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map(toItem)
}

/** Safe to repeat: the same operation id returns the item it already created. */
export async function createWishlistItemIdempotent(
  supabase: SupabaseClient,
  operationId: string,
  item: WishlistItemInput
): Promise<WishlistItem> {
  const { data, error } = await getClient(supabase).rpc('create_wishlist_item_idempotent', {
    operation_id: operationId,
    item_name: item.name,
    item_amount: item.amount,
    item_color: item.color,
    item_icon: item.icon,
    item_visibility: item.visibility,
    item_status: item.status ?? 'considering',
  })
  if (error) throwWishlistError(error)
  return toItem(data)
}

/**
 * Edits an item. Making a shared item personal makes it the caller's, as the database
 * only lets a personal item belong to the member who can see it.
 */
export async function updateWishlistItem(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  changes: Partial<WishlistItemInput>
): Promise<WishlistItem> {
  const payload: Record<string, unknown> = { ...changes }
  if (changes.visibility === 'personal') payload.created_by = userId

  const { data, error } = await getClient(supabase)
    .from('Wishlist_Item')
    .update(payload)
    .eq('id', id)
    .select(COLUMNS)
    .single()

  if (error) {
    throwIfRowMissing(error)
    throwWishlistError(error)
  }
  return toItem(data)
}

/** Deleting an item that is already gone succeeds, so a replayed delete is safe. */
export async function deleteWishlistItem(supabase: SupabaseClient, id: string) {
  const { error } = await getClient(supabase).from('Wishlist_Item').delete().eq('id', id)
  if (error) throw error
}
