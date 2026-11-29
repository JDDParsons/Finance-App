import type { H3Event } from 'h3'

import { testLoginCredentials } from '../../utils/testLogin'

/** The Test login credentials for this deployment, or null where it is off. */
export function resolveTestLogin(event: H3Event) {
  const config = useRuntimeConfig(event)
  return testLoginCredentials({
    vercelEnv: process.env.VERCEL_ENV,
    isDev: import.meta.dev,
    supabaseUrl: config.public.supabaseUrl,
    previewPassword: config.testLoginPassword,
  })
}
