import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fitWithin, isJpeg, receiptObjectPath, RECEIPT_MAX_BYTES } from '../utils/receipts.ts'

const sql = readFileSync(new URL('../supabase/migrations/20261203120000_add_expense_receipts.sql', import.meta.url), 'utf8')

test('photos are shrunk to the longest edge and never enlarged', () => {
  assert.deepEqual(fitWithin(4032, 3024), { width: 1600, height: 1200 })
  assert.deepEqual(fitWithin(3024, 4032), { width: 1200, height: 1600 })
  assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 })
})

test('only JPEG data is accepted', () => {
  assert.equal(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), true)
  assert.equal(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), false)
})

test('a photo is stored under its household and expense', () => {
  assert.equal(receiptObjectPath('home', 'hit', 'abc'), 'home/hit/abc.jpg')
})

test('the migration adds a private, household-scoped bucket and a nullable column', () => {
  assert.match(sql, /ADD COLUMN "receipt_path" text;/)
  assert.ok(sql.includes(`VALUES ('receipts', 'receipts', false, ${RECEIPT_MAX_BYTES}, ARRAY['image/jpeg'])`))
  assert.equal(sql.match(/get_user_household_id"\(\)::text/g)?.length, 3)
  assert.doesNotMatch(sql, /FOR UPDATE|TO "anon"/)
})
