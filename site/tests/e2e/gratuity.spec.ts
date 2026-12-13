import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('gratuity page computes, saves and passes axe', async ({ page }) => {
  await page.goto('/calculators/gratuity/')
  await expect(page.getByText('Gratuity: ₹7,26,923')).toBeVisible()
  await expect(page.getByRole('img', { name: /Gratuity by years/ })).toBeVisible()
  await page.getByRole('button', { name: 'Save scenario' }).click()
  await expect(page.getByRole('table', { name: 'Saved scenarios' })).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})
