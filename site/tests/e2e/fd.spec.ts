import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('FD calculator computes worked example and passes axe', async ({ page }) => {
  await page.goto('/calculators/fd/')
  await expect(page.getByTestId('fd-maturity')).toContainText('1,41,478')
  const r = await new AxeBuilder({ page }).include('.fd-calc').analyze()
  expect(r.violations).toEqual([])
})
