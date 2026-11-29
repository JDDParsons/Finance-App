import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'

const migrations = new URL('../supabase/migrations/', import.meta.url)
const migration = await readFile(new URL('20261129120000_restrict_profile_reads.sql', migrations), 'utf8')

test('the open profile policy is replaced by one for yourself and your household', () => {
  assert.match(migration, /drop policy if exists "Enable read access for all users" on public\."Profile";/)
  assert.match(
    migration,
    /for select\s+to authenticated\s+using \(\s+user_id = \(select auth\.uid\(\)\)[\s\S]*?or household_id = \(select public\.get_user_household_id\(\)\)\s+\);/,
  )
})

test('signed-out callers lose all access to profiles', () => {
  assert.match(migration, /revoke all on table public\."Profile" from anon;/)
})

test('no later migration opens profiles up again', async () => {
  const later = (await readdir(migrations)).filter(name => name > '20261129120000_restrict_profile_reads.sql')

  for (const name of later) {
    const sql = await readFile(new URL(name, migrations), 'utf8')
    assert.doesNotMatch(sql, /on (table )?(public|"public")\."Profile"[^;]*(to "?anon"?|using \(true\))/i, name)
  }
})
