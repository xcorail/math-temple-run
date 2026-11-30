import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

async function moveToGate(page: Page) {
  for (let i = 0; i < 120; i++) {
    if (await page.locator('.question-panel').count() || await page.locator('.review-intro').count()) return
    if ((await page.locator('.hud-note').innerText()).includes('Path blocked')) await page.getByRole('button', { name: /Jump/ }).click()
    await page.clock.runFor(200)
  }
  throw new Error('No puzzle gate or run review reached')
}
async function chooseOperation(page: Page, wrong = false) {
  const choices = page.locator('.operation-choices button')
  if (!await choices.count()) return false
  const equation = (await page.locator('.question-panel .equation').innerText()).trim()
  const prompt = await page.locator('.question-panel > p').innerText()
  let operation: string
  const now = /Now (\d+)x =/.exec(prompt)
  const linear = /^(\d*)x ([+-]) (\d+) =/.exec(equation)
  const division = /^x\/(\d+) =/.exec(equation)
  const product = /^(\d+)x =/.exec(equation)
  if (now) operation = `Divide by ${now[1]} on each side`
  else if (linear) operation = `${linear[2] === '-' ? 'Add' : 'Subtract'} ${linear[3]} on each side`
  else if (division) operation = `Multiply by ${division[1]} on each side`
  else if (product) operation = `Divide by ${product[1]} on each side`
  else {
    const original = Number(/^\d+\/(\d+)/.exec(equation)![1])
    const denominator = Number(/denominator (\d+)/.exec(prompt)![1])
    operation = `Multiply numerator and denominator by ${denominator / original}`
  }
  const correct = (await choices.nth(0).innerText()).includes(operation) ? 0 : 1
  await choices.nth(wrong ? 1 - correct : correct).click()
  await expect(page.locator('.operation-panel')).toContainText(wrong ? 'Correct operation' : 'Good choice')
  await page.getByRole('button', { name: 'Try the calculation' }).click()
  return true
}
async function answer(page: Page, values: string[]) {
  for (let i = 0; i < values.length; i++) await page.locator(`#answer-${i}`).fill(values[i])
  await page.getByRole('button', { name: 'Check answer' }).click()
}
function slopeOf(line: string) {
  const match = /^y = (-?)(?:\((\d+)\/(\d+)\)|(\d*))x/.exec(line)!
  const sign = match[1] ? -1 : 1
  return match[2] ? [sign * Number(match[2]), Number(match[3])] : [sign * Number(match[4] || 1), 1]
}
function relation(equation: string) {
  const [[a, b], [c, d]] = equation.split(/\n+/).map(slopeOf)
  return a * d === c * b ? 'Parallel' : a * c === -b * d ? 'Perpendicular' : 'Neither'
}
function solution(equation: string): string[] {
  const points = /^Line through \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)$/.exec(equation)
  if (points) {
    const [x1, y1, x2, y2] = points.slice(1).map(Number)
    return [`${y2 - y1}/${x2 - x1}`, `${y1 * (x2 - x1) - (y2 - y1) * x1}/${x2 - x1}`]
  }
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
test('every trail can be escaped using independently calculated answers', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install()
  await page.goto('./')
  const trails = await page.locator('.level-card').count()
  expect(trails).toBe(8)
  for (let level = 0; level < trails; level++) {
    await page.locator('.level-card').nth(level).click()
    while (await page.locator('.review-intro').count() === 0) {
      await moveToGate(page)
      if (await page.locator('.review-intro').count()) break
      const equation = (await page.locator('.question-panel .equation').innerText()).trim()
      if (await page.locator('.answer-choices').count()) {
        await page.locator('.answer-choices button', { hasText: relation(equation) }).click()
        await expect(page.getByRole('status')).toContainText('Nicely done')
        await page.locator('.feedback button').click()
        continue
      }
      let values = solution(equation)
      const prompt = await page.locator('.question-panel > p').innerText()
      if (prompt.includes('First isolate')) {
        const linear = /^(\d*)x ([+-]) (\d+) = (-?\d+)$/.exec(equation)!
        values = [`${Number(values[0]) * Number(linear[1] || 1)}`]
      } else if (prompt.includes('missing numerator')) {
        const fraction = /^(\d+)\/(\d+)/.exec(equation)!
        const denominator = Number(/denominator (\d+)/.exec(prompt)![1])
        values = [`${Number(fraction[1]) * denominator / Number(fraction[2])}`]
      }
      await chooseOperation(page)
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
  await expect(page.locator('.question-panel')).toContainText('What should you do?')
  await expect(page.locator('#answer-0')).toHaveCount(0)
  await chooseOperation(page)
  const afterOperation = await page.getByRole('progressbar', { name: 'Distance from danger' }).getAttribute('value')
  await answer(page, ['1/0'])
  await expect(page.getByRole('alert')).toContainText('does not count as a mistake')
  expect(await page.getByRole('progressbar', { name: 'Distance from danger' }).getAttribute('value')).toBe(afterOperation)
  let mistakes = 0
  while (await page.locator('.review-intro').count() === 0) {
    await moveToGate(page)
    if (await page.locator('.review-intro').count()) break
    if (await chooseOperation(page, true)) mistakes++
    await answer(page, ['999'])
    mistakes++
    await expect(page.locator('.feedback')).toContainText('Correct answer')
    await page.locator('.feedback button').click()
  }
  await expect(page.locator('.review-intro h1')).toHaveText('Every explorer tries again.')
  await expect(page.locator('.review-list > .review-card')).toHaveCount(mistakes)
  for (const review of await page.locator('.review-list > .review-card').all()) {
    await expect(review).toContainText('Correct answer')
    await expect(review.locator('ol')).not.toBeEmpty()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.locator('.review-list')).toContainText('999')
  await expect(page.locator('.review-list')).toContainText('on each side')
})
test('visible debris animates while blocked and audio switches between running, puzzles and mute', async ({ page }) => {
  await page.addInitScript(() => {
    const contexts: AudioContext[] = []
    const audioActivity = { waves: 0, notes: 0 }
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) { super(options); contexts.push(this) }
      createBufferSource() { audioActivity.waves++; return super.createBufferSource() }
      createOscillator() { audioActivity.notes++; return super.createOscillator() }
    }
    Object.assign(window, { templeAudioContexts: contexts, templeAudioActivity: audioActivity })
  })
  await page.clock.install()
  await page.goto('./')
  await expect(page).toHaveTitle(/Sasha's Math Temple/)
  await page.locator('.level-card').nth(0).click()
  await expect(page.getByRole('button', { name: 'Sound on' })).toHaveAttribute('data-audio-mode', 'run')
  await expect.poll(() => page.evaluate(() => {
    const contexts = Reflect.get(window, 'templeAudioContexts') as AudioContext[]
    return contexts[0]?.state
  })).toBe('running')
  expect(await page.evaluate(() => Reflect.get(window, 'templeAudioActivity').notes)).toBeGreaterThan(0)
  expect(await page.evaluate(() => Reflect.get(window, 'templeAudioActivity').waves)).toBe(0)
  await page.clock.runFor(3000)
  await expect(page.locator('.hud-note')).toContainText('Path blocked')
  const distance = await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value')
  const first = await page.locator('.game-window canvas').evaluate(element => (element as HTMLCanvasElement).toDataURL())
  await page.clock.runFor(600)
  expect(await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value')).toBe(distance)
  const second = await page.locator('.game-window canvas').evaluate(element => (element as HTMLCanvasElement).toDataURL())
  expect(second).not.toBe(first)
  await page.keyboard.press('Space')
  await page.clock.runFor(500)
  expect(Number(await page.getByRole('progressbar', { name: 'Distance to exit' }).getAttribute('value'))).toBeGreaterThan(Number(distance))
  await moveToGate(page)
  await expect(page.getByRole('button', { name: 'Sound on' })).toHaveAttribute('data-audio-mode', 'waves')
  expect(await page.evaluate(() => Reflect.get(window, 'templeAudioActivity').waves)).toBe(1)
  await page.getByRole('button', { name: 'Sound on' }).click()
  await expect(page.getByRole('button', { name: 'Sound off' })).toHaveAttribute('data-audio-mode', 'quiet')
  await page.getByRole('button', { name: 'Sound off' }).click()
  await expect(page.getByRole('button', { name: 'Sound on' })).toHaveAttribute('data-audio-mode', 'waves')
  expect(await page.evaluate(() => Reflect.get(window, 'templeAudioActivity').waves)).toBe(2)
})
  test.describe('tactical movement', () => {
  test.use({ hasTouch: true })
  test('desktop and touch tactical stops keep hazards moving; rock hits flash before slowing', async ({ page }) => {
    await page.clock.install()
    await page.goto('./')
    await expect(page.locator('.lede').first()).toContainText('Help Sasha')
    await page.locator('.level-card').first().click()
    const distance = page.getByRole('progressbar', { name: 'Distance to exit' })
    const danger = page.getByRole('progressbar', { name: 'Distance from danger' })
    await page.clock.runFor(1000)
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('button', { name: 'Run Sasha' })).toHaveAttribute('aria-pressed', 'true')
    const stoppedAt = await distance.getAttribute('value')
    const gap = Number(await danger.getAttribute('value'))
    const frame = await page.locator('.game-window canvas').evaluate(element => (element as HTMLCanvasElement).toDataURL())
    await page.clock.runFor(600)
    expect(await distance.getAttribute('value')).toBe(stoppedAt)
    expect(Number(await danger.getAttribute('value'))).toBeLessThan(gap)
    expect(await page.locator('.game-window canvas').evaluate(element => (element as HTMLCanvasElement).toDataURL())).not.toBe(frame)
    await page.keyboard.press('KeyP')
    const pausedGap = await danger.getAttribute('value')
    await page.clock.runFor(500)
    expect(await danger.getAttribute('value')).toBe(pausedGap)
    await page.keyboard.press('KeyP')
    await expect(page.getByRole('button', { name: 'Run Sasha' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('ArrowRight')
    await page.clock.runFor(400)
    expect(Number(await distance.getAttribute('value'))).toBeGreaterThan(Number(stoppedAt))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('.game-window canvas').tap()
    const touchStopped = await distance.getAttribute('value')
    await page.clock.runFor(200)
    expect(await distance.getAttribute('value')).toBe(touchStopped)
    await page.locator('.game-window canvas').tap()
    await page.clock.runFor(200)
    expect(Number(await distance.getAttribute('value'))).toBeGreaterThan(Number(touchStopped))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: 'End run & review' }).click()
    await page.getByRole('button', { name: 'All trails' }).click()
    await page.locator('.level-card').first().click()
    await page.clock.runFor(2000)
    await page.keyboard.press('Space')
    await page.clock.runFor(1100)
    await expect(page.locator('.hud-note')).toContainText('Sasha is flashing')
    const beforeFlash = Number(await distance.getAttribute('value'))
    await page.clock.runFor(400)
    const afterFlash = Number(await distance.getAttribute('value'))
    await expect(page.locator('.hud-note')).toContainText('Sasha is flashing')
    await page.keyboard.press('KeyP')
    await page.clock.runFor(5000)
    expect(Number(await distance.getAttribute('value'))).toBe(afterFlash)
    await expect(page.locator('.hud-note')).toContainText('Sasha is flashing')
    await page.keyboard.press('KeyP')
    await page.clock.runFor(700)
    await expect(page.locator('.hud-note')).toContainText('Sasha is slowed')
    const beforeSlow = Number(await distance.getAttribute('value'))
    await page.clock.runFor(400)
    expect(Number(await distance.getAttribute('value')) - beforeSlow).toBeLessThan(afterFlash - beforeFlash)
  })
  test('only scene taps toggle movement, and stage two keeps the first answer and operation', async ({ page }) => {
    await page.clock.install()
    await page.goto('./')
    await page.locator('.level-card').nth(1).click()
    const canvas = page.locator('.game-window canvas')
    const stopped = page.getByRole('button', { name: 'Run Sasha' })
    await canvas.tap()
    await expect(stopped).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.hud').tap()
    await page.getByRole('button', { name: /Jump/ }).tap()
    await page.getByRole('button', { name: 'Sound on' }).tap()
    await expect(stopped).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: /Pause/ }).tap()
    await page.locator('.pause-overlay p').tap()
    await expect(stopped).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Keep running' }).tap()
    await canvas.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 100 })
    await canvas.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 160 })
    await expect(stopped).toHaveAttribute('aria-pressed', 'true')
    await canvas.click()
    await expect(stopped).toHaveAttribute('aria-pressed', 'true')
    await canvas.tap()
    await expect(page.getByRole('button', { name: 'Stop Sasha' })).toHaveAttribute('aria-pressed', 'false')
    await moveToGate(page)
    await chooseOperation(page, true)
    await answer(page, ['999'])
    await page.getByRole('button', { name: /Next step/ }).click()
    await expect(page.locator('.step-history')).toContainText('You chose:')
    await expect(page.locator('.step-history')).toContainText('Correct operation:')
    await expect(page.locator('.step-history')).toContainText('999')
    await expect(page.locator('.step-history')).toContainText('Correct answer:')
    const previous = await page.locator('.step-history').textContent()
    await canvas.tap()
    await page.locator('.question-meta').tap()
    await chooseOperation(page)
    await expect(page.locator('.step-history')).toHaveText(previous)
    await answer(page, solution(await page.locator('.question-panel .equation').innerText()))
    await page.getByRole('button', { name: 'Back to the trail' }).click()
    await moveToGate(page)
    await expect(page.locator('.step-history')).toHaveCount(0)
  })
  })
test('line trails explain wrong slope answers and wrong line relations in the review', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  await page.locator('.level-card').nth(6).click()
  await moveToGate(page)
  await answer(page, ['1000', '1000'])
  await expect(page.locator('.feedback')).toContainText('Correct answer: m:')
  await page.locator('.feedback button').click()
  await page.getByRole('button', { name: 'End run & review' }).click()
  await expect(page.locator('.review-card').first()).toContainText('Slope: m = (change in y) / (change in x)')
  await page.getByRole('button', { name: 'All trails' }).click()
  await page.locator('.level-card').nth(7).click()
  await moveToGate(page)
  const equation = (await page.locator('.question-panel .equation').innerText()).trim()
  const right = relation(equation)
  const wrong = ['Parallel', 'Perpendicular', 'Neither'].find(option => option !== right)!
  await page.locator('.answer-choices button', { hasText: wrong }).click()
  await expect(page.locator('.feedback')).toContainText(`Correct answer: ${right}`)
  await page.locator('.feedback button').click()
  await page.getByRole('button', { name: 'End run & review' }).click()
  await expect(page.locator('.answer-comparison').first()).toContainText(`Your answer: ${wrong}`)
  await expect(page.locator('.review-card').first()).toContainText('Perpendicular slopes multiply to -1')
})
