import type { WishlistItem, WishlistItemInput } from '../../../utils/wishlist'
import { apiFetch } from '~/composables/useApiToken'

export function useWishlistApi() {
  function getWishlist() {
    return apiFetch<WishlistItem[]>('/api/wishlist')
  }

  function createWishlistItem(item: WishlistItemInput, operationId?: string) {
    return apiFetch<WishlistItem>('/api/wishlist', { method: 'POST', body: { ...item, operationId } })
  }

  function updateWishlistItem(id: string, changes: Partial<WishlistItemInput>) {
    return apiFetch<WishlistItem>(`/api/wishlist/${id}`, { method: 'PUT', body: changes })
  }

  function deleteWishlistItem(id: string) {
    return apiFetch<{ success: boolean }>(`/api/wishlist/${id}`, { method: 'DELETE' })
  }

  return { getWishlist, createWishlistItem, updateWishlistItem, deleteWishlistItem }
}
