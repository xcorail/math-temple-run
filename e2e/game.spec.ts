import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

async function moveToGate(page: Page) {
  for (let i = 0; i < 12; i++) {
    if (await page.locator('.question-panel').count() || await page.locator('.review-intro').count()) return
    await page.clock.runFor(1000)
  }
  throw new Error('No puzzle gate or run review reached')
}
async function answer(page: Page, values: string[]) {
  for (let i = 0; i < values.length; i++) await page.locator(`#answer-${i}`).fill(values[i])
  await page.getByRole('button', { name: 'Check answer' }).click()
}
function solution(equation: string): string[] {
  const system = /^(\d+)x \+ (\d+)y = (-?\d+)\n\d+x - \d+y = (-?\d+)$/.exec(equation)
  if (system) {
    const x = (Number(system[3]) + Number(system[4])) / (2 * Number(system[1]))
    return [`${x}`, `${(Number(system[3]) - Number(system[1]) * x) / Number(system[2])}`]
  }
  const substitution = /^y = x ([+-]) (\d+)\nx \+ y = (-?\d+)$/.exec(equation)
  if (substitution) {
    const offset = Number(substitution[2]) * (substitution[1] === '-' ? -1 : 1)
    const x = (Number(substitution[3]) - offset) / 2
    return [`${x}`, `${x + offset}`]
  }
  const fraction = /^(\d+)\/(\d+) ([+-]) (\d+)\/(\d+)$/.exec(equation)
  if (fraction) {
    const [, a, b, sign, c, d] = fraction
    return [`${Number(a) * Number(d) + (sign === '+' ? 1 : -1) * Number(c) * Number(b)}/${Number(b) * Number(d)}`]
  }
  const division = /^x\/(\d+) = (-?\d+)$/.exec(equation)
  if (division) return [`${Number(division[1]) * Number(division[2])}`]
  const multiplication = /^(\d+)x = (-?\d+)$/.exec(equation)
  if (multiplication) return [`${Number(multiplication[2]) / Number(multiplication[1])}`]
  const linear = /^(\d*)x ([+-]) (\d+) = (-?\d+)$/.exec(equation)!
  return [`${(Number(linear[4]) - Number(linear[3]) * (linear[2] === '-' ? -1 : 1)) / Number(linear[1] || 1)}`]
}
test('all six trails can be escaped using independently calculated answers', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install()
  await page.goto('./')
  for (let level = 0; level < 6; level++) {
    await page.locator('.level-card').nth(level).click()
    while (await page.locator('.review-intro').count() === 0) {
      await moveToGate(page)
      if (await page.locator('.review-intro').count()) break
      const equation = (await page.locator('.question-panel .equation').innerText()).trim()
      let values = solution(equation)
      const prompt = await page.locator('.question-panel > p').innerText()
      if (prompt.includes('First undo')) {
        const linear = /^(\d*)x ([+-]) (\d+) = (-?\d+)$/.exec(equation)!
        values = [`${Number(values[0]) * Number(linear[1] || 1)}`]
      } else if (prompt.includes('missing numerator')) {
        const fraction = /^(\d+)\/(\d+)/.exec(equation)!
        const denominator = Number(/denominator (\d+)/.exec(prompt)![1])
        values = [`${Number(fraction[1]) * denominator / Number(fraction[2])}`]
      }
      await answer(page, values)
      await expect(page.getByRole('status')).toContainText('Nicely done')
      await page.locator('.feedback button').click()
    }
    await expect(page.locator('.review-intro h1')).toHaveText('You made it out.')
    await expect(page.locator('.empty-review')).toContainText('No missed steps')
    await page.getByRole('button', { name: 'All trails' }).click()
    await expect(page.locator('.level-card').nth(level)).toContainText('ESCAPED')
  }
  expect(errors).toEqual([])
})
test('phone controls, pause, malformed answers, wrong guided steps and loss reviews', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.install()
  await page.goto('./')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('.level-card').nth(1).click()
  await page.getByRole('button', { name: /Jump/ }).dispatchEvent('pointerdown')
  await page.clock.runFor(200)
  await page.getByRole('button', { name: /Pause/ }).click()
  const progress = await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value')
  await page.clock.runFor(5000)
  expect(await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value')).toBe(progress)
  await page.getByRole('button', { name: 'Keep running' }).click()
  await moveToGate(page)
  const frozen = await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value')
  const gap = await page.getByRole('progressbar', { name: 'Distance from danger' }).getAttribute('value')
  await page.clock.runFor(60_000)
  expect(await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value')).toBe(frozen)
  expect(await page.getByRole('progressbar', { name: 'Distance from danger' }).getAttribute('value')).toBe(gap)
  await answer(page, ['1/0'])
  await expect(page.getByRole('alert')).toContainText('does not count as a mistake')
  expect(await page.getByRole('progressbar', { name: 'Distance from danger' }).getAttribute('value')).toBe(gap)
  let mistakes = 0
  while (await page.locator('.review-intro').count() === 0) {
    await moveToGate(page)
    if (await page.locator('.review-intro').count()) break
    await answer(page, ['999'])
    mistakes++
    await expect(page.locator('.feedback')).toContainText('Correct answer')
    await page.locator('.feedback button').click()
  }
  await expect(page.locator('.review-intro h1')).toHaveText('Every explorer tries again.')
  await expect(page.locator('.review-card')).toHaveCount(mistakes)
  for (const review of await page.locator('.review-card').all()) {
    await expect(review).toContainText('999')
    await expect(review).toContainText('Correct answer')
    await expect(review.locator('ol')).not.toBeEmpty()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
