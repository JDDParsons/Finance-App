/** The only account Test login can sign in to. It is not configurable on purpose. */
export const TEST_LOGIN_EMAIL = 'test@budgify.ca'

/**
 * The test account's password in a local database, set by supabase/seed.local.sql.
 * It is public, so it must never be accepted or set anywhere hosted.
 */
export const LOCAL_TEST_LOGIN_PASSWORD = 'budgify-local-test'

/** A preview password can be tried against Supabase directly, so it has to be long. */
export const MIN_PREVIEW_PASSWORD_LENGTH = 20

export interface TestLoginEnvironment {
  /** Vercel's VERCEL_ENV: 'production', 'preview', 'development', or unset off Vercel. */
  vercelEnv: string | undefined
  /** True only in the Nuxt dev server, never in a build. */
  isDev: boolean
  supabaseUrl: string
  /** NUXT_TEST_LOGIN_PASSWORD, set in Vercel for the Preview environment only. */
  previewPassword: string
}

/** True for a database on this computer or a private network, which a hosted one never is. */
export function isLocalNetworkUrl(url: string) {
  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return false
  }
  if (host === 'localhost' || host === '[::1]' || host === 'host.docker.internal') return true

  const parts = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(host)
  if (!parts) return false
  const [first, second] = [Number(parts[1]), Number(parts[2])]
  return first === 127 || first === 10
    || (first === 192 && second === 168)
    || (first === 172 && second >= 16 && second <= 31)
}

/**
 * What Test login signs in with, or null where it must be off. It is on only in a
 * Vercel preview with its own password, or in local development against a local
 * database. Anything else, including an unrecognised setup, is off.
 */
export function testLoginCredentials({ vercelEnv, isDev, supabaseUrl, previewPassword }: TestLoginEnvironment) {
  if (vercelEnv === 'production') return null

  if (vercelEnv === 'preview') {
    const usable = previewPassword.length >= MIN_PREVIEW_PASSWORD_LENGTH
      && previewPassword !== LOCAL_TEST_LOGIN_PASSWORD
    return usable ? { email: TEST_LOGIN_EMAIL, password: previewPassword } : null
  }

  return isDev && isLocalNetworkUrl(supabaseUrl)
    ? { email: TEST_LOGIN_EMAIL, password: LOCAL_TEST_LOGIN_PASSWORD }
    : null
}
