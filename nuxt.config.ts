// Nuxt-konfiguration för BPS Projekthantering
// MVP: ingen bokföring, multi-tenant per organisation
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: true },

  modules: [
    '@nuxtjs/supabase',
    '@pinia/nuxt'
  ],

  typescript: {
    strict: true,
    // typeCheck körs separat med "pnpm typecheck" – inte under build
    // för att undvika konflikter med auto-import-bootstrapping
    typeCheck: false
  },

  // Runtime-konfiguration (placeholders – sätt riktiga värden i .env)
  runtimeConfig: {
    // Privata nycklar (endast server-side)
    supabaseServiceRoleKey: '',
    ocrProvider: 'none',
    ocrWebhookSecret: '',
    azureDocumentIntelligenceEndpoint: '',
    azureDocumentIntelligenceKey: '',
    awsRegion: '',
    awsAccessKeyId: '',
    awsSecretAccessKey: '',
    googleProjectId: '',
    googleLocation: '',
    googleProcessorId: '',
    googleApplicationCredentialsJson: '',
    klippaApiKey: '',
    klippaEndpoint: '',
    ocrSelfHostUrl: '',
    ocrSelfHostToken: '',
    emailProvider: 'none',
    resendApiKey: '',
    sendgridApiKey: '',
    invoiceFromEmail: '',

    // Publika nycklar (tillgängliga i klient)
    public: {
      supabaseUrl: '',
      supabaseAnonKey: ''
    }
  },

  // Supabase-modulkonfiguration
  supabase: {
    url: process.env.NUXT_PUBLIC_SUPABASE_URL,
    key: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY,
    redirectOptions: {
      login: '/login',
      callback: '/confirm',
      exclude: ['/login', '/']
    }
  },

  // CSS – enkel global stil
  css: ['~/assets/css/main.css'],

  // App-metadata
  app: {
    head: {
      title: 'BPS Projekthantering',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Projekthanteringssystem för byggföretag' }
      ]
    }
  }
})
