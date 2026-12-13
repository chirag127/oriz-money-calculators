import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const SLUGS = [
  'lumpsum',
  'step-up-sip',
  'swp',
  'cagr',
  'goal-planner',
  'fire',
  'car-loan',
  'personal-loan',
  'prepayment-impact',
  'loan-comparison',
  'rd',
  'epf',
  'nps',
  'hra',
]

for (const slug of SLUGS) {
  test(`${slug}: computes a result, no errors, passes axe`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`/calculators/${slug}/`)
    const result = page.getByTestId('calc-result')
    await expect(result).toBeVisible()
    await expect(result).toContainText('₹')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByText('in preparation')).toHaveCount(0)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
    expect(errors).toEqual([])
  })
}

test('lumpsum worked example matches the page text', async ({ page }) => {
  await page.goto('/calculators/lumpsum/')
  await expect(page.getByTestId('calc-headline')).toContainText('3,10,585')
})

test('bad input shows an error instead of a number', async ({ page }) => {
  await page.goto('/calculators/lumpsum/')
  await page.waitForSelector('astro-island:not([ssr])')
  await page.getByLabel('Years').fill('')
  await expect(page.getByRole('alert')).toBeVisible()
})

test('hra: non-metro changes the city limit', async ({ page }) => {
  await page.goto('/calculators/hra/')
  await page.waitForSelector('astro-island:not([ssr])')
  await expect(page.getByTestId('calc-headline')).toContainText('2,40,000')
  await page.getByLabel('City where you rent').selectOption('other')
  await expect(page.getByRole('cell', { name: '40% of salary' })).toBeVisible()
})

test('cagr: xirr mode shows a rate', async ({ page }) => {
  await page.goto('/calculators/cagr/')
  await page.waitForSelector('astro-island:not([ssr])')
  await page.getByLabel('What do you have?').selectOption('xirr')
  await expect(page.getByTestId('calc-headline')).toContainText('%')
})

test('no mobile horizontal scroll at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  for (const slug of ['swp', 'loan-comparison', 'epf']) {
    await page.goto(`/calculators/${slug}/`)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(over).toBeLessThanOrEqual(0)
  }
})
