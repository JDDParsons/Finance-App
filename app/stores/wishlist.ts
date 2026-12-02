import { defineStore } from 'pinia'
import { useWishlistApi } from '~/composables/api/useWishlistApi'
import type {
  WishlistItem,
  WishlistItemInput,
  WishlistStatus,
} from '../../utils/wishlist'

/**
 * The wishlist: the household's shared items and the user's own personal ones. It is
 * not tied to a month, so it lives apart from the finance store.
 */
export const useWishlistStore = defineStore('wishlist', () => {
  const api = useWishlistApi()

  const items = ref<WishlistItem[]>([])
  const error = ref<string | null>(null)

  function byStatus(status: WishlistStatus) {
    return items.value.filter(item => item.status === status)
  }

  const counts = computed<Record<WishlistStatus, number>>(() => ({
    considering: byStatus('considering').length,
    bought: byStatus('bought').length,
    dropped: byStatus('dropped').length,
  }))

  function sortRows() {
    items.value = [...items.value].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  }

  function hydrate(rows: WishlistItem[] | undefined) {
    items.value = [...(rows ?? [])]
    sortRows()
    error.value = null
  }

  function snapshot(): WishlistItem[] {
    return items.value.filter(item => !item.pending_sync)
  }

  function clear() {
    items.value = []
    error.value = null
  }

  async function refresh() {
    hydrate(await api.getWishlist())
  }

  async function addItem(input: WishlistItemInput) {
    const created = await api.createWishlistItem(input, crypto.randomUUID())
    items.value = [created, ...items.value.filter(item => item.id !== created.id)]
    sortRows()
    return created
  }

  async function updateItem(id: string, changes: Partial<WishlistItemInput>) {
    const saved = await api.updateWishlistItem(id, changes)
    items.value = items.value.map(item => (item.id === id ? saved : item))
    return saved
  }

  async function removeItem(id: string) {
    await api.deleteWishlistItem(id)
    items.value = items.value.filter(item => item.id !== id)
  }

  return { items, error, counts, byStatus, hydrate, snapshot, clear, refresh, addItem, updateItem, removeItem }
})
