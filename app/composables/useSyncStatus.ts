import { getSyncStatus } from '../../utils/syncStatus'
import { useAppData } from '~/composables/useAppData'

/** The app's sync status, shared by the avatar chip and the profile page. */
export function useSyncStatus() {
  const appData = useAppData()

  return computed(() => getSyncStatus({
    isOffline: appData.isOffline.value,
    syncing: appData.syncing.value,
    refreshing: appData.refreshing.value,
    pendingCount: appData.pendingSyncCount.value,
    failedCount: appData.failedSyncCount.value,
  }))
}
