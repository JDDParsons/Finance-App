import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import {
  isLocalNetworkUrl,
  LOCAL_TEST_LOGIN_PASSWORD,
  TEST_LOGIN_EMAIL,
  testLoginCredentials,
} from '../utils/testLogin.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

const hosted = 'https://abcdefgh.supabase.co'
const local = 'http://127.0.0.1:54321'
const strong = 'a-long-random-preview-password'
const preview = { vercelEnv: 'preview', isDev: false, supabaseUrl: hosted, previewPassword: strong }
const development = { vercelEnv: undefined, isDev: true, supabaseUrl: local, previewPassword: '' }

test('a Vercel preview with its own password signs in to the test account', () => {
  assert.deepEqual(testLoginCredentials(preview), { email: TEST_LOGIN_EMAIL, password: strong })
})

test('production is always off, however it is set up', () => {
  assert.equal(testLoginCredentials({ ...preview, vercelEnv: 'production' }), null)
  assert.equal(testLoginCredentials({ ...development, vercelEnv: 'production', previewPassword: strong }), null)
})

test('a preview is off without a long, private password', () => {
  for (const previewPassword of ['', 'short', 'x'.repeat(19), LOCAL_TEST_LOGIN_PASSWORD]) {
    assert.equal(testLoginCredentials({ ...preview, previewPassword }), null, previewPassword)
  }
})

test('local development with a local database uses the local password', () => {
  assert.deepEqual(testLoginCredentials(development), {
    email: TEST_LOGIN_EMAIL,
    password: LOCAL_TEST_LOGIN_PASSWORD,
  })
  assert.notEqual(testLoginCredentials({ ...development, vercelEnv: 'development' }), null)
})

test('it is off for development against a hosted database, and for any other build', () => {
  assert.equal(testLoginCredentials({ ...development, supabaseUrl: hosted, previewPassword: strong }), null)
  assert.equal(testLoginCredentials({ ...development, isDev: false, previewPassword: strong }), null)
  assert.equal(testLoginCredentials({ ...preview, vercelEnv: undefined }), null)
  assert.equal(testLoginCredentials({ ...preview, vercelEnv: 'staging' }), null)
})

test('only this computer and private networks count as local', () => {
  for (const url of [local, 'http://localhost:54321', 'http://[::1]:54321', 'http://192.168.1.20:54321',
    'http://10.0.0.5:54321', 'http://172.16.0.2:54321', 'http://172.31.255.1:54321', 'http://host.docker.internal:54321']) {
    assert.equal(isLocalNetworkUrl(url), true, url)
  }
  for (const url of [hosted, 'http://8.8.8.8', 'http://172.32.0.1', 'http://172.15.0.1', 'http://192.169.1.1',
    'https://localhost.example.com', 'https://127.0.0.1.example.com', 'https://192.168.example.com', 'not a url', '']) {
    assert.equal(isLocalNetworkUrl(url), false, url)
  }
})

test('the sign-in route checks first and takes nothing from the caller', async () => {
  const route = await read('server/api/auth/test-login.post.ts')

  assert.match(route, /const credentials = resolveTestLogin\(event\)\s+if \(!credentials\) \{\s+throw createError\(\{ statusCode: 404/)
  assert.doesNotMatch(route, /readBody|getQuery|getHeader|supabaseServiceRoleKey/)
})

test('the button only shows when the server offers it', async () => {
  const signIn = await read('app/pages/index.vue')

  assert.match(signIn, /const testLoginEnabled = ref\(false\)/)
  assert.match(signIn, /v-if="testLoginEnabled"[\s\S]*?Test login/)
})

test('only the local seed sets a password, and it is the one local development uses', async () => {
  const shared = await read('supabase/seed.sql')
  const localSeed = await read('supabase/seed.local.sql')

  assert.doesNotMatch(shared, /crypt\(/)
  assert.ok(!shared.includes(LOCAL_TEST_LOGIN_PASSWORD))
  assert.ok(localSeed.includes(`crypt('${LOCAL_TEST_LOGIN_PASSWORD}'`))
  assert.match(localSeed, /LOCAL DATABASES ONLY/)
  assert.ok(shared.includes(TEST_LOGIN_EMAIL))
})

test('sample data follows today and only ever adds rows', async () => {
  const shared = await read('supabase/seed.sql')

  assert.doesNotMatch(shared, /'2026-/)
  assert.match(shared, /current_date/)
  assert.doesNotMatch(shared, /\b(delete|truncate|drop|update|alter)\b\s+(from|table|public|auth|"finance-app")/i)
})
