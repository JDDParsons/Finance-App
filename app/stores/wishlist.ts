import { defineStore } from 'pinia'
import { useWishlistApi } from '~/composables/api/useWishlistApi'
import type { OfflineOperation } from '~/types/offline'
import { buildOptimisticWishlistEdit, buildOptimisticWishlistRow } from '../../utils/offlineRows'
import type {
  WishlistItem,
  WishlistItemInput,
  WishlistStatus,
} from '../../utils/wishlist'

/**
 * The wishlist: the household's shared items and the user's own personal ones. It is
 * not tied to a month, so it lives apart from the finance store. Changes work offline:
 * a queued change shows as a pending row until it is saved (see utils/offlineQueue.ts).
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

  function sorted(rows: WishlistItem[]) {
    return [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  }

  function hydrate(rows: WishlistItem[] | undefined) {
    items.value = sorted(rows ?? [])
    error.value = null
  }

  /**
   * The list as it is now, for the offline snapshot. A row waiting to sync keeps its flag;
   * the queued change itself is in the outbox, which puts it back after a refresh.
   */
  function snapshot(): WishlistItem[] {
    return items.value.map(item => ({ ...item }))
  }

  function clear() {
    items.value = []
    error.value = null
  }

  async function refresh() {
    hydrate(await api.getWishlist())
  }

  async function addItem(input: WishlistItemInput) {
    const created = await api.createWishlistItem(input)
    items.value = sorted([created, ...items.value.filter(item => item.id !== created.id)])
    return created
  }

  async function updateItem(id: string, changes: Partial<WishlistItemInput>) {
    const existing = items.value.find(item => item.id === id)
    const saved = await api.updateWishlistItem(id, changes, existing)
    items.value = items.value.map(item => (item.id === id ? saved : item))
    return saved
  }

  async function removeItem(id: string) {
    await api.deleteWishlistItem(id)
    items.value = items.value.filter(item => item.id !== id)
  }

  // --- Offline outbox -------------------------------------------------------------

  /** Shows a queued change on the list, so a refresh never hides what has not synced. */
  function restoreOfflineOperation(operation: OfflineOperation) {
    if (operation.entity !== 'wishlist') return
    if (operation.action === 'delete') {
      items.value = items.value.filter(item => item.id !== operation.targetId)
      return
    }

    const failed = operation.status === 'failed' ? operation.error : null
    const existing = items.value.find(item => item.id === operation.targetId)
    if (operation.action === 'edit') {
      if (!existing) return
      const edited = {
        ...buildOptimisticWishlistEdit(existing, operation.userId, operation.targetId, operation.payload),
        pending_sync: !failed,
        sync_error: failed,
      }
      items.value = items.value.map(item => (item.id === operation.targetId ? edited as WishlistItem : item))
      return
    }

    const row = buildOptimisticWishlistRow(operation.id, operation.userId, operation.payload, failed) as WishlistItem
    if (existing) {
      // Already listed (from a saved snapshot): just show that it has not synced
      items.value = items.value.map(item => (item.id === operation.targetId
        ? { ...item, pending_sync: !failed, sync_error: failed }
        : item))
      return
    }
    items.value = sorted([row, ...items.value])
  }

  /** A queued create or edit was saved: swap the optimistic row for the server's row. */
  function reconcileOfflineOperation(operation: OfflineOperation, row: WishlistItem) {
    if (!items.value.some(item => item.id === operation.targetId)) {
      items.value = sorted([row, ...items.value])
      return
    }
    items.value = sorted(items.value.map(item => (item.id === operation.targetId ? row : item)))
  }

  function markOfflineOperationFailed(operation: OfflineOperation, message: string) {
    items.value = items.value.map(item => item.id === operation.targetId
      ? { ...item, pending_sync: false, sync_error: message }
      : item)
  }

  /** Remove rows that only exist as unsynced creates (their operation ids). */
  function removeOfflineCreates(operationIds: string[]) {
    const ids = new Set(operationIds)
    items.value = items.value.filter(item => !ids.has(item.id))
  }

  return {
    items, error, counts, byStatus,
    hydrate, snapshot, clear, refresh,
    addItem, updateItem, removeItem,
    restoreOfflineOperation, reconcileOfflineOperation, markOfflineOperationFailed, removeOfflineCreates,
  }
})
