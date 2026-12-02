import type { WishlistItem, WishlistItemInput } from '../../../utils/wishlist'
import { apiFetch } from '~/composables/useApiToken'
import { createOrQueueOffline, deleteOrQueueOffline, editOrQueueOffline } from '~/utils/offlineQueue.client'

export function useWishlistApi() {
  function getWishlist() {
    return apiFetch<WishlistItem[]>('/api/wishlist')
  }

  // Creating, editing and deleting work offline: the change is queued and replayed
  // when the app is open and online (see utils/offlineQueue.ts)
  function createWishlistItem(item: WishlistItemInput) {
    return createOrQueueOffline('wishlist', { ...item }) as Promise<WishlistItem>
  }

  function updateWishlistItem(id: string, changes: Partial<WishlistItemInput>, existing?: WishlistItem) {
    return editOrQueueOffline('wishlist', id, { ...changes }, existing) as Promise<WishlistItem>
  }

  function deleteWishlistItem(id: string) {
    return deleteOrQueueOffline('wishlist', id)
  }

  return { getWishlist, createWishlistItem, updateWishlistItem, deleteWishlistItem }
}
