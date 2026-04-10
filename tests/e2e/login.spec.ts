// E2E-test: inloggningsflöde
// Kräver en lokal Supabase-instans och testanvändare.
// Kör med: pnpm e2e

import { test, expect } from '@playwright/test'

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000'

test.describe('Inloggning', () => {
  test('/ redirectar till /login för oinloggad användare', async ({ page }) => {
    await page.goto(`${BASE_URL}/`)
    // Ska hamna på /login (eller redirect dit)
    await expect(page).toHaveURL(/login/, { timeout: 5000 })
  })

  test('/app redirectar till /login för oinloggad användare', async ({ page }) => {
    await page.goto(`${BASE_URL}/app`)
    await expect(page).toHaveURL(/login/, { timeout: 5000 })
  })

  test('visar inloggningsformuläret', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`)
    await expect(page.getByLabel('E-postadress')).toBeVisible()
    await expect(page.getByLabel('Lösenord')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Logga in' })).toBeVisible()
  })

  test('visar felmeddelande vid felaktiga uppgifter', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`)

    await page.fill('input[type="email"]', 'fel@test.se')
    await page.fill('input[type="password"]', 'felossenord')
    await page.click('button[type="submit"]')

    // Förvänta oss ett felmeddelande
    await expect(page.locator('.alert-error')).toBeVisible({ timeout: 5000 })
  })

  // OBS: Fullständigt inloggningstest kräver testanvändare i Supabase
  // Avkommentera och konfigurera TEST_USER_EMAIL/TEST_USER_PASSWORD för att köra
  test.skip('loggar in med giltig testanvändare', async ({ page }) => {
    const email = process.env.TEST_USER_EMAIL ?? ''
    const password = process.env.TEST_USER_PASSWORD ?? ''

    if (!email || !password) {
      test.skip()
    }

    await page.goto(`${BASE_URL}/login`)
    await page.fill('input[type="email"]', email)
    await page.fill('input[type="password"]', password)
    await page.click('button[type="submit"]')

    // Ska redirectas till /app
    await expect(page).toHaveURL(/\/app/, { timeout: 10000 })
    await expect(page.locator('h1')).toContainText('Dashboard')
  })
})
