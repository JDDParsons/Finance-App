import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildOptimisticWishlistEdit, buildOptimisticWishlistRow } from '../utils/offlineRows.ts'
import { classifyReplayError, planDelete, planEdit } from '../utils/offlineQueue.ts'
import { validateWishlistCreate } from '../utils/wishlist.ts'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const NOW = '2026-12-02T10:00:00.000Z'
const queued = (overrides = {}) => ({
  id: 'op-1',
  userId: 'user-1',
  entity: 'wishlist',
  action: 'create',
  targetId: 'op-1',
  payload: { name: 'Console', amount: 800, color: '#ec4899', icon: null, visibility: 'household' },
  createdAt: NOW,
  attempts: 0,
  status: 'pending',
  error: null,
  ...overrides,
})

test('a queued create shows as a pending item owned by the user', () => {
  const row = buildOptimisticWishlistRow('op-1', 'user-1', { name: 'Console', amount: '800' })
  assert.equal(row.id, 'op-1')
  assert.equal(row.client_operation_id, 'op-1')
  assert.equal(row.amount, 800)
  assert.equal(row.status, 'considering')
  assert.equal(row.visibility, 'household')
  assert.equal(row.created_by, 'user-1')
  assert.equal(row.pending_sync, true)
  assert.equal(row.sync_error, null)

  const failed = buildOptimisticWishlistRow('op-1', 'user-1', { name: 'Console', amount: 800 }, 'Rejected')
  assert.equal(failed.pending_sync, false)
  assert.equal(failed.sync_error, 'Rejected')
})

test('a queued edit changes only the fields it sends', () => {
  const existing = {
    id: 'a', name: 'Console', amount: 800, color: '#112233', icon: 'x', status: 'considering',
    visibility: 'household', created_by: 'user-2', created_at: NOW, pending_sync: false, sync_error: null,
  }
  const edited = buildOptimisticWishlistEdit(existing, 'user-1', 'a', { status: 'bought' })
  assert.equal(edited.status, 'bought')
  assert.equal(edited.name, 'Console')
  assert.equal(edited.color, '#112233')
  assert.equal(edited.created_by, 'user-2')
  assert.equal(edited.created_at, NOW)
  assert.equal(edited.pending_sync, true)

  // Making a shared item personal makes it the editor's, as on the server
  const personal = buildOptimisticWishlistEdit(existing, 'user-1', 'a', { visibility: 'personal' })
  assert.equal(personal.created_by, 'user-1')
})

test('editing an item that has not synced changes its queued create, status included', () => {
  const change = planEdit([queued()], {
    id: 'op-2', userId: 'user-1', entity: 'wishlist', targetId: 'op-1', payload: { status: 'bought' }, now: NOW,
  })
  assert.equal(change.put.length, 1)
  assert.equal(change.put[0].action, 'create')
  assert.deepEqual(change.put[0].payload, {
    name: 'Console', amount: 800, color: '#ec4899', icon: null, visibility: 'household', status: 'bought',
  })
  // The server accepts a create that carries a status
  assert.deepEqual(validateWishlistCreate(change.put[0].payload).value.status, 'bought')
})

test('deleting an item that has not synced queues nothing', () => {
  const change = planDelete([queued()], { id: 'op-2', userId: 'user-1', entity: 'wishlist', targetId: 'op-1', now: NOW })
  assert.deepEqual(change, { put: [], remove: ['op-1'] })
})

test('the replay conflict rule is the one for transactions', () => {
  // A delete of an item that is already gone counts as done
  assert.equal(classifyReplayError('delete', { statusCode: 404 }).outcome, 'done')
  // An edit of an item that was deleted elsewhere is dropped and shown as failed
  const edit = classifyReplayError('edit', { statusCode: 404 })
  assert.equal(edit.outcome, 'failed')
  assert.match(edit.message, /deleted elsewhere/)
})

test('wishlist changes are queued and replayed like the other entities', () => {
  const queue = read('app/utils/offlineQueue.client.ts')
  assert.match(queue, /wishlist: '\/api\/wishlist'/)
  assert.match(queue, /buildOptimisticWishlistRow\(operationId, userId, payload\)/)
  assert.match(queue, /buildOptimisticWishlistEdit\(existing, userId, targetId, payload\)/)
  assert.match(read('app/types/offline.ts'), /'expense' \| 'income' \| 'transfer' \| 'wishlist'/)

  const api = read('app/composables/api/useWishlistApi.ts')
  assert.match(api, /createOrQueueOffline\('wishlist'/)
  assert.match(api, /editOrQueueOffline\('wishlist'/)
  assert.match(api, /deleteOrQueueOffline\('wishlist'/)
  assert.doesNotMatch(api, /method: '(POST|PUT|DELETE)'/)
})

test('the app sends wishlist changes to the wishlist store, not the month lists', () => {
  const data = read('app/composables/useAppData.ts')
  assert.match(data, /operation\.entity === 'wishlist'\s*\?\s*wishlistStore\.restoreOfflineOperation\(operation\)\s*:\s*financeStore\.restoreOfflineOperation\(operation\)/)
  assert.match(data, /if \(isWishlist\) wishlistStore\.markOfflineOperationFailed\(operation, error\)/)
  assert.match(data, /if \(isWishlist\) wishlistStore\.reconcileOfflineOperation\(operation, row\)/)
  assert.match(data, /wishlistStore\.removeOfflineCreates\(/)
  assert.match(data, /markOfflineFailedInSnapshots\(activeUserId\.value, operation\.targetId, error, entity\)/)
})

test('snapshots hold the wishlist, and older snapshots are not used', () => {
  const cache = read('app/utils/offlineFinanceCache.client.ts')
  assert.match(cache, /export const SNAPSHOT_VERSION = 2 as const/)
  assert.equal((cache.match(/snapshot\.cacheVersion !== SNAPSHOT_VERSION/g) ?? []).length, 2)
  assert.match(cache, /snapshot\.cacheVersion === SNAPSHOT_VERSION/)
  assert.doesNotMatch(cache, /cacheVersion [!=]==? 1/)
  assert.match(cache, /entity === 'wishlist'[\s\S]*snapshot\.finance\.wishlist = row \? \[row, \.\.\.items\] : items/)
  assert.match(cache, /entity === 'wishlist'[\s\S]*snapshot\.finance\.wishlist = \(snapshot\.finance\.wishlist \?\? \[\]\)\.map\(mark\)/)
  assert.match(read('app/types/bootstrap.ts'), /cacheVersion: 2/)
  const data = read('app/composables/useAppData.ts')
  assert.equal((data.match(/cacheVersion: SNAPSHOT_VERSION/g) ?? []).length, 2)
})

test('the migration lets a create carry its status', () => {
  const sql = read('supabase/migrations/20261202120000_add_wishlist.sql')
  assert.match(sql, /"item_status" text DEFAULT 'considering'/)
  assert.match(sql, /item_status NOT IN \('considering', 'bought', 'dropped'\)/)
  assert.match(sql, /REVOKE ALL ON FUNCTION "finance-app"\."create_wishlist_item_idempotent"\(\s*uuid, text, numeric, text, text, text, text\s*\)/)
  assert.match(read('server/utils/supabase/wishlist.ts'), /item_status: item\.status \?\? 'considering'/)
})
