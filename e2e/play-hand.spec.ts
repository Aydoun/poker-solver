import { expect, test } from '@playwright/test'

test('plays a hand and shows who wins the pot', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Poker table' })).toBeVisible()

  const checkOrCall = page.getByRole('button', { name: /^(Check|Call)/ })
  const nextHand = page.getByRole('button', { name: /deal/i })
  await expect(async () => {
    if (await checkOrCall.isVisible()) await checkOrCall.click({ timeout: 500 })
    await expect(nextHand).toBeVisible({ timeout: 100 })
  }).toPass({ timeout: 60_000, intervals: [100] })

  await expect(page.getByRole('status')).toContainText(/(win|split)s? [\d.]+ BB/)
  await nextHand.click()
  await expect(page.getByRole('status')).toBeEmpty()
})
