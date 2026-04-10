// E2E-test: projektflöde
// Kräver inloggad session. Kör med: pnpm e2e

import { test, expect } from '@playwright/test'

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000'

// Dessa tester kräver inloggning – markeras som skip om testanvändare saknas
const requiresAuth = process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD

test.describe('Projekt', () => {
  // Logga in innan varje test (om testanvändare är konfigurerad)
  test.beforeEach(async ({ page }) => {
    if (!requiresAuth) return

    await page.goto(`${BASE_URL}/login`)
    await page.fill('input[type="email"]', process.env.TEST_USER_EMAIL!)
    await page.fill('input[type="password"]', process.env.TEST_USER_PASSWORD!)
    await page.click('button[type="submit"]')
    await page.waitForURL(/\/app/, { timeout: 10000 })
  })

  test.skip(!requiresAuth, 'Hoppar över: testanvändare saknas')

  test('projektlistan visas', async ({ page }) => {
    await page.goto(`${BASE_URL}/app/projects`)
    await expect(page.locator('h1')).toContainText('Projekt')
    // Knappen "Nytt projekt" ska finnas
    await expect(page.getByRole('link', { name: '+ Nytt projekt' })).toBeVisible()
  })

  test('kan navigera till sidan för nytt projekt', async ({ page }) => {
    await page.goto(`${BASE_URL}/app/projects/new`)
    await expect(page.locator('h3')).toContainText('Skapa nytt projekt')
    await expect(page.locator('input#project-name')).toBeVisible()
  })

  test('skapar projekt och syns i listan', async ({ page }) => {
    const projektnamn = `Testprojekt ${Date.now()}`

    // Gå till ny projekt
    await page.goto(`${BASE_URL}/app/projects/new`)
    await page.fill('#project-name', projektnamn)
    await page.click('button[type="submit"]')

    // Ska redirectas till projekt-detalj
    await expect(page).toHaveURL(/\/app\/projects\/.+$/, { timeout: 10000 })

    // Projektnamnet ska synas
    await expect(page.locator('h1')).toContainText(projektnamn)
  })

  test('projektöversiktssidan visar projektetikett', async ({ page }) => {
    // Gå till projektlista
    await page.goto(`${BASE_URL}/app/projects`)

    // Klicka på "Öppna" för första projektet (om det finns)
    const firstOpenBtn = page.getByRole('link', { name: 'Öppna' }).first()
    if (await firstOpenBtn.isVisible()) {
      await firstOpenBtn.click()
      // Projektetikett i format XXX-YYYY-NNNN ska synas
      await expect(page.locator('.font-mono').first()).toHaveText(/^\w+-\d{4}-\d{4}$/)
    }
  })
})
