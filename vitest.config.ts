// Vitest-konfiguration för BPS Projekthantering
// Kör unit-tester utan Nuxt/Vue-kontext (ren Node-miljö)
import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'url'

export default defineConfig({
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    // Testmiljö
    environment: 'node',
    // Testfiler (enbart unit-tester – inga Vue-komponenter)
    include: ['tests/unit/**/*.test.ts'],
    // Rapportformat
    reporters: ['verbose'],
    // Coverage
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['utils/**/*.ts'],
      exclude: ['node_modules', '.nuxt'],
    },
  },
})
