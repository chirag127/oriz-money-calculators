import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('GST page computes, FAQ matches JSON-LD and passes axe', async ({ page }) => {
  await page.goto('/calculators/gst/')
  await expect(page.getByRole('heading', { level: 1, name: 'GST calculator' })).toBeVisible()
  await expect(page.getByTestId('gst-total')).toHaveText('₹1,180.00')
  await page.getByLabel('Including GST (remove GST)').check()
  await page.getByRole('button', { name: '5%' }).click()
  await page.getByLabel('Between states (IGST)').check()
  await expect(page.getByTestId('gst-total')).toHaveText('₹1,000.00')
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents()
  const faq = ld.flatMap((t) => [JSON.parse(t)].flat()).find((j) => j['@type'] === 'FAQPage')
  const visible = await page.locator('#faq summary').allTextContents()
  expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual(visible.map((s) => s.trim()))
  await expect(page.locator('#limits')).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})
