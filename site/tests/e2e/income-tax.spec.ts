import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('income tax page computes, saves and passes axe', async ({ page }) => {
  await page.goto('/calculators/income-tax/')
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' })
  await page.getByLabel(/Gross salary/).fill('1275000')
  await expect(page.getByText('New regime tax: ₹0')).toBeVisible()
  await expect(page.getByRole('img', { name: /Tax by gross income/ })).toBeVisible()
  await page.getByRole('button', { name: 'Save scenario' }).click()
  await expect(page.getByRole('table', { name: 'Saved scenarios' })).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .include('article')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})
