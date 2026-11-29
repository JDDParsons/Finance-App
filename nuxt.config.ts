// https://nuxt.com/docs/api/configuration/nuxt-config
const baseURL = process.env.NUXT_APP_BASE_URL || '/'
const appShellRevision = process.env.GITHUB_SHA
  || process.env.VERCEL_GIT_COMMIT_SHA
  || process.env.COMMIT_SHA
  || Date.now().toString()

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  srcDir: 'app',
  ssr: false,
  devtools: { enabled: true },
  modules: ['@nuxt/ui', '@pinia/nuxt', '@vite-pwa/nuxt'],
  css: ['@/assets/css/main.css'],
  icon: {
    provider: 'server',
    fallbackToApi: false,
    // Embed icons in the client bundle so the service worker precaches them;
    // the server provider would fetch them from /api/_nuxt_icon, which fails offline.
    clientBundle: {
      scan: true,
      // Account icons live in utils/accountAppearance.ts, outside srcDir, so scan may miss them.
      // Sync status icons live in utils/syncStatus.ts, outside srcDir, so list them too.
      icons: [
        'heroicons-solid:building-library',
        'heroicons-solid:credit-card',
        'fa7-regular:cloud',
        'fa7-regular:circle-check',
        'fa7-solid:arrows-rotate',
        'fa7-solid:triangle-exclamation',
        'fa7-solid:user',
        'fa7-solid:comment-dots',
        'fa7-solid:calendar',
      ],
    },
    serverBundle: {
      collections: [
        'fa7-regular',
        'fa7-solid',
        'heroicons',
        'heroicons-solid',
        'ic',
        'lucide',
        'streamline-flex',
        'streamline-plump',
        'streamline-ultimate',
        'teenyicons',
      ],
    },
  },
  app: {
    baseURL,
    head: {
      link: [
        { rel: 'icon', type: 'image/png', href: `${baseURL}Budgify.png` },
        { rel: 'apple-touch-icon', href: `${baseURL}Budgify.png` },
        // Single fallback startup image for iOS standalone mode.
        // iOS does not support manifest-driven splash reliably across versions.
        { rel: 'apple-touch-startup-image', href: `${baseURL}BudgifyWithLabel.png` },
      ],
      meta: [
        { name: 'theme-color', content: '#22c55e' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        // Not black-translucent: iOS 26 and later blur the top of installed apps that
        // draw under the status bar, which blurs the header. iOS reads this only when
        // the app is added to the Home Screen.
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: 'Budgify' },
      ],
    },
  },
  pwa: {
    // A new service worker waits until the app tells it to take over, which only
    // happens behind the splash screen (utils/appUpdate.ts, called from app.vue).
    // The module's own registration is off because it can reload the page mid-use.
    registerType: 'prompt',
    injectRegister: false,
    client: { registerPlugin: false },
    manifest: {
      name: 'Budgify',
      short_name: 'Budgify',
      description: 'Personal finance & budget tracker',
      id: baseURL,
      start_url: baseURL,
      scope: baseURL,
      theme_color: '#22c55e',
      background_color: '#22c55e',
      display: 'standalone',
      orientation: 'portrait',
      icons: [
        {
          src: `${baseURL}icons/icon-192.png`,
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: `${baseURL}icons/icon-512.png`,
          sizes: '512x512',
          type: 'image/png',
        },
        {
          src: `${baseURL}icons/icon-512-maskable.png`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      additionalManifestEntries: [
        { url: baseURL, revision: appShellRevision },
      ],
      navigateFallback: baseURL,
      cleanupOutdatedCaches: true,
      // Lets the first-ever visit work offline without needing a reload first.
      clientsClaim: true,
    },
  },
  runtimeConfig: {
    cronSecret: process.env.CRON_SECRET || '',
    supabaseServiceRoleKey: process.env.NUXT_SUPABASE_SERVICE_ROLE_KEY || '',
    // Set in Vercel for Preview only; see utils/testLogin.ts
    testLoginPassword: process.env.NUXT_TEST_LOGIN_PASSWORD || '',
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY || '',
      isCI: !!process.env.CI,
      isMobile: process.env.NUXT_PUBLIC_IS_MOBILE === 'true',
    },
  },
  nitro: {
    rollupConfig: {
      external: ['papaparse'],
    },
  },
})
