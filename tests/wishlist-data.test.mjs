import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  WISHLIST_DEFAULT_COLOR,
  validateWishlistCreate,
  validateWishlistEdit,
} from '../utils/wishlist.ts'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('a create is cleaned and given defaults', () => {
  const result = validateWishlistCreate({ name: '  Console ', amount: '799.999' })
  assert.deepEqual(result, {
    ok: true,
    value: { name: 'Console', amount: 800, color: WISHLIST_DEFAULT_COLOR, icon: null, visibility: 'household' },
  })
})

test('a create needs a name and an amount above zero', () => {
  assert.equal(validateWishlistCreate({ name: '  ', amount: 5 }).ok, false)
  assert.equal(validateWishlistCreate({ name: 'x'.repeat(101), amount: 5 }).ok, false)
  for (const amount of [0, -1, 'abc', null, undefined, Infinity]) {
    assert.equal(validateWishlistCreate({ name: 'Bike', amount }).ok, false, String(amount))
  }
})

test('a create refuses a bad color, icon or visibility', () => {
  assert.equal(validateWishlistCreate({ name: 'Bike', amount: 5, color: 'pink' }).ok, false)
  assert.equal(validateWishlistCreate({ name: 'Bike', amount: 5, icon: 4 }).ok, false)
  assert.equal(validateWishlistCreate({ name: 'Bike', amount: 5, visibility: 'public' }).ok, false)
  assert.equal(validateWishlistCreate({ name: 'Bike', amount: 5, visibility: 'personal' }).ok, true)
})

test('an edit changes only what is sent', () => {
  assert.deepEqual(validateWishlistEdit({ status: 'bought' }), { ok: true, value: { status: 'bought' } })
  assert.deepEqual(validateWishlistEdit({ icon: null, amount: 12 }), { ok: true, value: { icon: null, amount: 12 } })
  assert.equal(validateWishlistEdit({}).ok, false)
  assert.equal(validateWishlistEdit({ status: 'lost' }).ok, false)
  assert.equal(validateWishlistEdit({ name: '' }).ok, false)
})

const sql = read('supabase/migrations/20261202120000_add_wishlist.sql')

test('migration limits every operation to the household, and personal items to their creator', () => {
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  for (const operation of ['SELECT', 'UPDATE', 'DELETE']) {
    assert.match(sql, new RegExp(`FOR ${operation} TO "authenticated"`), operation)
  }
  assert.doesNotMatch(sql, /FOR INSERT/)
  const personalRule = /"visibility" = 'household' OR "created_by" = \(SELECT "auth"\."uid"\(\)\)/g
  assert.equal(sql.match(personalRule).length, 4, 'select, update using, update check and delete')
  assert.match(sql, /"household_id" = \(SELECT "public"\."get_user_household_id"\(\)\)/)
})

test('migration gives users no direct insert and no access to anon', () => {
  assert.match(sql, /REVOKE ALL ON TABLE "finance-app"\."Wishlist_Item" FROM PUBLIC, anon, authenticated/)
  assert.match(sql, /GRANT SELECT, UPDATE, DELETE ON TABLE "finance-app"\."Wishlist_Item" TO "?authenticated"?/)
  assert.doesNotMatch(sql, /GRANT[^;]*INSERT[^;]*TO authenticated/)
})

test('migration validates the data in the database', () => {
  for (const constraint of ['name_valid', 'amount_valid', 'color_valid', 'status_valid', 'visibility_valid']) {
    assert.match(sql, new RegExp(`Wishlist_Item_${constraint}`), constraint)
  }
  assert.match(sql, /"amount" > 0/)
  assert.match(sql, /IN \('considering', 'bought', 'dropped'\)/)
  assert.match(sql, /IN \('household', 'personal'\)/)
})

test('migration creates idempotently inside the caller household', () => {
  assert.match(sql, /create_wishlist_item_idempotent/)
  assert.match(sql, /SECURITY DEFINER\s+SET search_path = ''/)
  assert.match(sql, /ON CONFLICT \("household_id", "client_operation_id"\)/)
  assert.match(sql, /REVOKE ALL ON FUNCTION "finance-app"\."create_wishlist_item_idempotent"[\s\S]*FROM PUBLIC, anon/)
  assert.match(sql, /GRANT EXECUTE ON FUNCTION "finance-app"\."create_wishlist_item_idempotent"[\s\S]*TO authenticated/)
})

test('migration only lets the creator change when a member makes a shared item personal', () => {
  assert.match(sql, /guard_wishlist_item_update/)
  assert.match(sql, /OLD\."visibility" = 'household'\s+AND NEW\."visibility" = 'personal'\s+AND NEW\."created_by" = \(SELECT "auth"\."uid"\(\)\)/)
})

test('the server reads, creates, edits and deletes through its helpers', () => {
  const helper = read('server/utils/supabase/wishlist.ts')
  assert.match(helper, /rpc\('create_wishlist_item_idempotent'/)
  assert.match(helper, /throwIfRowMissing\(error\)/)
  assert.match(helper, /created_by = userId/)
  assert.match(read('server/api/wishlist/index.post.ts'), /requireOperationId/)
  assert.match(read('server/api/bootstrap.get.ts'), /getWishlistItems\(supabase\)/)
  assert.match(read('server/api/bootstrap.get.ts'), /^\s+wishlist,$/m)
})
