import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('SIP page computes, saves a scenario and passes axe', async ({ page }) => {
  await page.goto('/calculators/sip/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('img', { name: /corpus value by year/ })).toBeVisible()
  await page.getByLabel('Result').getByRole('button', { name: 'Save scenario' }).click()
  await expect(page.getByRole('table', { name: 'Saved scenarios' })).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})
