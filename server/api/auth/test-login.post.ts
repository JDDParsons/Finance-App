import { createClient } from '@supabase/supabase-js'

import { resolveTestLogin } from '../../utils/test-login'

/**
 * Signs in to the test account for local development and Vercel previews. It reads
 * nothing from the request, so it can never sign in to any other account. It uses
 * the public anon key, not the service-role key.
 */
export default defineEventHandler(async (event) => {
  const credentials = resolveTestLogin(event)
  if (!credentials) {
    throw createError({ statusCode: 404, message: 'Not found' })
  }

  const config = useRuntimeConfig(event)
  const supabase = createClient(config.public.supabaseUrl, config.public.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { session }, error } = await supabase.auth.signInWithPassword(credentials)

  if (error || !session) {
    console.error('Test login failed:', error?.message)
    throw createError({
      statusCode: 502,
      message: 'Test login failed. Check that the test account exists and its password is set.',
    })
  }

  return { access_token: session.access_token, refresh_token: session.refresh_token }
})
