import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkAnswers, format, levels, parseAnswer, rational } from '../src/math.ts'

test('accepts equivalent fractions, signed denominators, and exact decimals', () => {
  for (const input of ['2/4', '0.5', '.5', '-3/-6', ' 10 / 20 ']) {
    assert.equal(checkAnswers([input], [rational(1, 2)]), 'correct')
  }
  assert.equal(checkAnswers(['−3/4'], [rational(-3, 4)]), 'correct')
  assert.equal(checkAnswers(['0.333333'], [rational(1, 3)]), 'wrong')
  assert.equal(checkAnswers(['0/-7'], [rational(0)]), 'correct')
})
test('malformed input is not a mathematical mistake', () => {
  for (const input of ['', 'x=2', '1/0', '2/3/4', 'Infinity', '1e4', '4 apples', '--2', '0.1234567']) {
    assert.equal(parseAnswer(input), null, input)
    assert.equal(checkAnswers([input], [rational(2)]), 'invalid')
  }
  assert.equal(checkAnswers(['2'], [rational(2), rational(3)]), 'invalid')
  assert.equal(checkAnswers(['2', ''], [rational(2), rational(3)]), 'invalid')
  assert.equal(checkAnswers(['2', '4'], [rational(2), rational(3)]), 'wrong')
})
function randomSeed(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
}
test('generated equation and fraction solutions satisfy the displayed question', () => {
  const random = randomSeed(127)
  for (const level of levels) {
    for (let i = 0; i < 300; i++) {
      const problem = level.generate(random)
      const final = problem.steps.at(-1)!
      assert.equal(checkAnswers(final.answers.map(format), final.answers), 'correct')
      assert.ok(final.explanation.length >= 2)
      if (level.id === 'substitution') {
        const match = /^y = x ([+-]) (\d+)\nx \+ y = (-?\d+)$/.exec(problem.equation)!
        const [x, y] = final.answers.map(a => a.n / a.d)
        assert.equal(y, x + Number(match[2]) * (match[1] === '-' ? -1 : 1))
        assert.equal(x + y, Number(match[3]))
      } else if (level.id === 'elimination') {
        const match = /^(\d+)x \+ (\d+)y = (-?\d+)\n\d+x - \d+y = (-?\d+)$/.exec(problem.equation)!
        const [x, y] = final.answers.map(a => a.n / a.d)
        assert.equal(Number(match[1]) * x + Number(match[2]) * y, Number(match[3]))
        assert.equal(Number(match[1]) * x - Number(match[2]) * y, Number(match[4]))
      } else if (level.id === 'slope' || level.id === 'lines') {
        continue
      } else if (problem.equation.includes('x')) {
        const answer = final.answers[0].n
        const division = /^x\/(\d+) = (-?\d+)$/.exec(problem.equation)
        const product = /^(\d+)x = (-?\d+)$/.exec(problem.equation)
        if (division) assert.equal(answer / Number(division[1]), Number(division[2]))
        else if (product) assert.equal(answer * Number(product[1]), Number(product[2]))
        else {
          const match = /^(\d*)x ([+-]) (\d+) = (-?\d+)$/.exec(problem.equation)!
          const a = Number(match[1] || 1)
          const b = Number(match[3]) * (match[2] === '-' ? -1 : 1)
          assert.equal(a * answer + b, Number(match[4]))
          if (problem.steps.length === 2) assert.equal(problem.steps[0].answers[0].n, a * answer)
        }
      } else {
        const match = /^(\d+)\/(\d+) ([+-]) (\d+)\/(\d+)$/.exec(problem.equation)!
        const [, a, b, operation, c, d] = match
        const expected = rational(Number(a) * Number(d) + (operation === '+' ? 1 : -1) * Number(c) * Number(b), Number(b) * Number(d))
        assert.deepEqual(final.answers[0], expected)
        if (problem.steps.length === 2) {
          const denominator = Number(/\?\/(\d+)/.exec(problem.steps[0].prompt)![1])
          assert.equal(problem.steps[0].answers[0].n / denominator, Number(a) / Number(b))
        }
      }
    }
  }
})
test('guided operations have two choices and independently correct inverse operations without prompt spoilers', () => {
  const random = randomSeed(734)
  const positions = new Set<number>()
  for (const level of levels.slice(0, 3)) {
    for (let i = 0; i < 120; i++) {
      const problem = level.generate(random)
      for (const [index, item] of problem.steps.entries()) {
        if (!item.operation) {
          assert.equal(level.id, 'fractions')
          assert.equal(index, 1)
          continue
        }
        const { options, correct } = item.operation
        assert.equal(options.length, 2)
        assert.notEqual(options[0], options[1])
        positions.add(correct)
        let expected: string
        const linear = /^(\d*)x ([+-]) (\d+) =/.exec(problem.equation)
        const division = /^x\/(\d+) =/.exec(problem.equation)
        const product = /^(\d+)x =/.exec(problem.equation)
        if (linear) expected = index === 0
          ? `${linear[2] === '-' ? 'Add' : 'Subtract'} ${linear[3]} on each side`
          : `Divide by ${linear[1]} on each side`
        else if (division) expected = `Multiply by ${division[1]} on each side`
        else if (product) expected = `Divide by ${product[1]} on each side`
        else {
          const denominator = Number(/denominator (\d+)/.exec(item.prompt)![1])
          const original = Number(/^\d+\/(\d+)/.exec(problem.equation)![1])
          expected = `Multiply numerator and denominator by ${denominator / original}`
        }
        assert.equal(options[correct], expected)
        assert.doesNotMatch(item.prompt, /Add |Subtract |Multiply |Divide |undo /i)
        assert.doesNotMatch(problem.title, /Undo|addition.*multiplication/i)
      }
    }
  }
  assert.deepEqual([...positions].sort(), [0, 1])
})
function parseLine(text: string) {
  const match = /^y = (-?)(?:\((\d+)\/(\d+)\)|(\d*))x(?: ([+-]) (\d+))?$/.exec(text)!
  const sign = match[1] ? -1 : 1
  const m = match[2] ? sign * Number(match[2]) / Number(match[3]) : sign * Number(match[4] || 1)
  const b = match[5] ? Number(match[6]) * (match[5] === '-' ? -1 : 1) : 0
  return { m, b }
}
test('slope-intercept answers pass through both displayed points, including negative and fractional slopes', () => {
  const random = randomSeed(311)
  const level = levels.find(item => item.id === 'slope')!
  let fractional = false, negative = false
  for (let i = 0; i < 400; i++) {
    const problem = level.generate(random)
    const [x1, y1, x2, y2] = /^Line through \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)$/.exec(problem.equation)!.slice(1).map(Number)
    const step = problem.steps[0]
    assert.deepEqual(step.labels, ['m', 'b'])
    const [m, b] = step.answers
    assert.notEqual(x1, x2)
    assert.deepEqual(m, rational(y2 - y1, x2 - x1))
    assert.equal(y1 * m.d * b.d, (m.n * x1 * b.d + b.n * m.d))
    assert.equal(y2 * m.d * b.d, (m.n * x2 * b.d + b.n * m.d))
    assert.equal(checkAnswers([`${y2 - y1}/${x2 - x1}`, format(b)], step.answers), 'correct')
    fractional ||= m.d > 1
    negative ||= m.n < 0
  }
  assert.ok(fractional && negative)
})
test('line relations are classified from the displayed equations and never coincide', () => {
  const random = randomSeed(902)
  const level = levels.find(item => item.id === 'lines')!
  const seen = new Set<string>()
  for (let i = 0; i < 600; i++) {
    const problem = level.generate(random)
    const [first, second] = problem.equation.split('\n').map(parseLine)
    const step = problem.steps[0]
    const expected = Math.abs(first.m - second.m) < 1e-9 ? 'Parallel'
      : Math.abs(first.m * second.m + 1) < 1e-9 ? 'Perpendicular' : 'Neither'
    assert.ok(!(Math.abs(first.m - second.m) < 1e-9 && first.b === second.b), problem.equation)
    assert.deepEqual(step.choice!.options, ['Parallel', 'Perpendicular', 'Neither'])
    assert.equal(step.choice!.options[step.choice!.correct], expected, problem.equation)
    assert.ok(step.explanation.length >= 3)
    seen.add(expected)
  }
  assert.equal(seen.size, 3)
})
test('every run of each line trail shows a non-integer fractional slope at a gate', () => {
  const random = randomSeed(4242)
  const isFraction = (value: number) => Math.abs(value - Math.round(value)) > 1e-9
  const displayedSlopes = (id: string, equation: string) => {
    if (id === 'lines') return equation.split('\n').map(line => parseLine(line).m)
    const [x1, y1, x2, y2] = /^Line through \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)$/.exec(equation)!.slice(1).map(Number)
    return [(y2 - y1) / (x2 - x1)]
  }
  for (const id of ['slope', 'lines']) {
    const level = levels.find(item => item.id === id)!
    for (let run = 0; run < 300; run++) {
      const gates = [0, 1, 2, 3].map(gate => displayedSlopes(id, level.generate(random, gate).equation))
      assert.ok(gates[0].some(isFraction), `${id} gate 1: ${gates[0]}`)
    }
  }
})
