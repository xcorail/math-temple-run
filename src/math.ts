export type Rational = { n: number; d: number }
export type Step = {
  prompt: string
  labels: string[]
  answers: Rational[]
  explanation: string[]
  operation?: { options: [string, string]; correct: number }
  choice?: { options: string[]; correct: number }
}
export type Problem = { title: string; equation: string; steps: Step[] }
export type Level = {
  id: string
  name: string
  subtitle: string
  guided: boolean
  /** gate is the 0-based puzzle gate in the current run, for levels that pin a challenge to a gate. */
  generate: (random?: () => number, gate?: number) => Problem
}

export function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b)
}
export function rational(n: number, d = 1): Rational {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) {
    throw new Error('A rational needs safe integers and a nonzero denominator.')
  }
  const divisor = gcd(n, d) * Math.sign(d)
  return { n: n / divisor, d: d / divisor }
}
export function format(value: Rational): string {
  return value.d === 1 ? `${value.n}` : `${value.n}/${value.d}`
}
export function parseAnswer(input: string): Rational | null {
  const text = input.trim().replaceAll('−', '-')
  const fraction = /^([+-]?\d{1,8})\s*\/\s*([+-]?\d{1,8})$/.exec(text)
  if (fraction) {
    const d = Number(fraction[2])
    return d === 0 ? null : rational(Number(fraction[1]), d)
  }
  if (!/^[+-]?(?:\d{1,8}(?:\.\d{1,6})?|\.\d{1,6})$/.test(text)) return null
  const places = text.includes('.') ? text.split('.')[1].length : 0
  const d = 10 ** places
  return rational(Math.round(Number(text) * d), d)
}
export function checkAnswers(inputs: string[], expected: Rational[]): 'invalid' | 'correct' | 'wrong' {
  if (inputs.length !== expected.length) return 'invalid'
  const parsed = inputs.map(parseAnswer)
  if (parsed.some(value => value === null)) return 'invalid'
  return parsed.every((value, i) => value?.n === expected[i].n && value?.d === expected[i].d)
    ? 'correct' : 'wrong'
}
const integer = (random: () => number, min: number, max: number) =>
  min + Math.floor(random() * (max - min + 1))
const signed = (n: number) => n < 0 ? `- ${Math.abs(n)}` : `+ ${n}`
const step = (prompt: string, answer: number, explanation: string[]): Step =>
  ({ prompt, labels: ['Answer'], answers: [rational(answer)], explanation })
function withOperation(value: Step, correct: string, alternative: string, random: () => number): Step {
  const first = random() < .5
  return { ...value, operation: { options: first ? [correct, alternative] : [alternative, correct], correct: first ? 0 : 1 } }
}

function equation(random: () => number, multi: boolean, guided: boolean): Problem {
  const x = integer(random, -6, 9)
  const a = multi ? integer(random, 2, 6) : 1
  const b = integer(random, 2, 12) * (random() < .5 ? -1 : 1)
  const c = a * x + b
  const expression = `${a === 1 ? '' : a}x ${signed(b)} = ${c}`
  const explanation = [
    `${b > 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on BOTH sides: ${a === 1 ? '' : a}x = ${c} ${signed(-b)} = ${a * x}.`,
    ...(multi ? [`Divide BOTH sides by ${a}: x = ${a * x}/${a} = ${x}.`] : []),
    `Check: ${a} × (${x}) ${signed(b)} = ${c}.`,
  ]
  return {
    title: 'Keep the equation balanced',
    equation: expression,
    steps: guided && multi ? [
      withOperation(step(`First isolate the x term. ${a}x = ?`, a * x, [explanation[0]]),
        `${b > 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on each side`, `Divide by ${Math.abs(b)} on each side`, random),
      withOperation(step(`Now ${a}x = ${a * x}. What is x?`, x, explanation),
        `Divide by ${a} on each side`, `Subtract ${a} on each side`, random),
    ] : [guided ? withOperation(step('What is x?', x, explanation),
      `${b > 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on each side`, `Divide by ${Math.abs(b)} on each side`, random)
      : step('What is x?', x, explanation)],
  }
}
function multiply(random: () => number): Problem {
  const x = integer(random, -8, 9)
  const a = integer(random, 2, 8)
  const divide = random() < .5
  return {
    title: 'Find the missing value',
    equation: divide ? `x/${a} = ${x}` : `${a}x = ${a * x}`,
    steps: [withOperation(step(
      'What is x?',
      divide ? x * a : x,
      divide ? [`Multiply BOTH sides by ${a}: x = ${x} × ${a} = ${x * a}.`, `Check: ${x * a}/${a} = ${x}.`]
        : [`Divide BOTH sides by ${a}: x = ${a * x}/${a} = ${x}.`, `Check: ${a} × (${x}) = ${a * x}.`],
    ), `${divide ? 'Multiply' : 'Divide'} by ${a} on each side`, `${divide ? 'Divide' : 'Multiply'} by ${a} on each side`, random)],
  }
}
function fraction(random: () => number, guided: boolean): Problem {
  const b = integer(random, 2, 8)
  let d = integer(random, 2, 8)
  if (d === b) d = b === 8 ? 3 : b + 1
  const a = integer(random, 1, b - 1)
  const c = integer(random, 1, d - 1)
  const subtract = random() < .5
  const denominator = b * d / gcd(b, d)
  const left = a * denominator / b
  const right = c * denominator / d
  const numerator = left + (subtract ? -right : right)
  const result = rational(numerator, denominator)
  const explanation = [
    `A common denominator is ${denominator}. Multiply each numerator AND denominator by the same number.`,
    `${a}/${b} = ${left}/${denominator}; ${c}/${d} = ${right}/${denominator}.`,
    `${left}/${denominator} ${subtract ? '-' : '+'} ${right}/${denominator} = ${numerator}/${denominator}. Keep the denominator; ${subtract ? 'subtract' : 'add'} the numerators.`,
    `Simplify if possible: ${format(result)}. Equivalent fractions are also correct.`,
  ]
  return {
    title: 'Find a common denominator',
    equation: `${a}/${b} ${subtract ? '-' : '+'} ${c}/${d}`,
    steps: [
      ...(guided ? [withOperation(step(`Use denominator ${denominator}. ${a}/${b} = ?/${denominator}. Enter the missing numerator.`, left, explanation.slice(0, 2)),
        `Multiply numerator and denominator by ${denominator / b}`, `Add ${denominator - b} to numerator and denominator`, random)] : []),
      { prompt: 'What is the result? Enter a fraction or an exact decimal.',
        labels: ['Result'], answers: [result], explanation },
    ],
  }
}
function system(random: () => number, elimination: boolean): Problem {
  const x = integer(random, -5, 8)
  const y = integer(random, -5, 8)
  const a = integer(random, 2, 5)
  const b = integer(random, 1, 5)
  const c = a * x + b * y
  const sum = x + y
  const offset = y - x
  const second = a * x - b * y
  return {
    title: elimination ? 'Solve by elimination' : 'Solve by substitution',
    equation: elimination ? `${a}x + ${b}y = ${c}\n${a}x - ${b}y = ${second}`
      : `y = x ${signed(offset)}\nx + y = ${sum}`,
    steps: [{
      prompt: elimination ? 'Add the equations to eliminate y, then find both unknowns.'
        : 'Substitute the expression for y into the second equation, then find both unknowns.',
      labels: ['x', 'y'], answers: [rational(x), rational(y)],
      explanation: elimination ? [
        `Add the equations: ${2 * a}x = ${c} + (${second}) = ${2 * a * x}. The y terms cancel.`,
        `Divide by ${2 * a}: x = ${x}.`,
        `Substitute into the first equation: ${a} × (${x}) + ${b}y = ${c}.`,
        `${b}y = ${c} - (${a * x}) = ${b * y}; divide by ${b}: y = ${y}.`,
        `Check both: ${a * x} + (${b * y}) = ${c}; ${a * x} - (${b * y}) = ${second}.`,
      ] : [
        `Replace y in x + y = ${sum}: x + (x ${signed(offset)}) = ${sum}.`,
        `Combine like terms: 2x ${signed(offset)} = ${sum}.`,
        `Undo the constant: 2x = ${sum} ${signed(-offset)} = ${2 * x}. Divide by 2: x = ${x}.`,
        `Use y = x ${signed(offset)}: y = ${x} ${signed(offset)} = ${y}.`,
        `Check: ${x} + (${y}) = ${sum}; ${y} = ${x} ${signed(offset)}.`,
      ],
    }],
  }
}
const times = (a: Rational, b: Rational) => rational(a.n * b.n, a.d * b.d)
const same = (a: Rational, b: Rational) => a.n === b.n && a.d === b.d
function slopeTerm(m: Rational): string {
  if (m.d === 1) return m.n === 1 ? 'x' : m.n === -1 ? '-x' : `${m.n}x`
  return `${m.n < 0 ? '-' : ''}(${Math.abs(m.n)}/${m.d})x`
}
export function lineText(m: Rational, b: Rational): string {
  if (m.n === 0) return `y = ${format(b)}`
  return `y = ${slopeTerm(m)}${b.n === 0 ? '' : ` ${b.n < 0 ? '-' : '+'} ${format(rational(Math.abs(b.n), b.d))}`}`
}
export function randomSlope(random: () => number, fractional = false): Rational {
  let m: Rational
  do m = rational(integer(random, 1, 5) * (random() < .5 ? -1 : 1), integer(random, fractional ? 2 : 1, 4))
  while (fractional && m.d === 1)
  return m
}
// The first gate of the line trails always uses a non-integer slope.
export const FRACTIONAL_SLOPE_GATE = 0
function slopeIntercept(random: () => number, fractional = false): Problem {
  const m = randomSlope(random, fractional)
  const b = rational(integer(random, -6, 6))
  const k1 = integer(random, -3, 2)
  const k2 = k1 + integer(random, 1, 3)
  const [x1, x2] = [k1 * m.d, k2 * m.d]
  const [y1, y2] = [m.n * k1 + b.n, m.n * k2 + b.n]
  return {
    title: 'Find the line through two points',
    equation: `Line through (${x1}, ${y1}) and (${x2}, ${y2})`,
    steps: [{
      prompt: 'Write the line as y = mx + b. Enter the slope m and the y-intercept b.',
      labels: ['m', 'b'], answers: [m, b],
      explanation: [
        `Slope: m = (change in y) / (change in x) = (${y2} - (${y1})) / (${x2} - (${x1})) = ${y2 - y1}/${x2 - x1} = ${format(m)}.`,
        `Put one point into y = mx + b: ${y1} = ${format(m)} × (${x1}) + b, so ${y1} = ${format(times(m, rational(x1)))} + b.`,
        `Solve for b: b = ${y1} - (${format(times(m, rational(x1)))}) = ${format(b)}.`,
        `The line is ${lineText(m, b)}. Check the other point: ${format(m)} × (${x2}) + (${format(b)}) = ${y2}.`,
      ],
    }],
  }
}
export const relations = ['Parallel', 'Perpendicular', 'Neither'] as const
function lineRelation(random: () => number, fractional = false): Problem {
  const m1 = randomSlope(random, fractional)
  const b1 = rational(integer(random, -6, 6))
  const kind = integer(random, 0, 2)
  const negativeReciprocal = rational(-m1.d, m1.n)
  let m2 = m1
  if (kind === 1) m2 = negativeReciprocal
  else if (kind === 2) {
    const tricky = [rational(-m1.n, m1.d), rational(m1.d, m1.n)]
    do m2 = random() < .6 ? tricky[integer(random, 0, 1)] : randomSlope(random)
    while (same(m2, m1) || same(m2, negativeReciprocal))
  }
  let b2 = rational(integer(random, -6, 6))
  if (kind === 0 && same(b2, b1)) b2 = rational(b1.n === 6 ? -2 : b1.n + 3)
  const product = times(m1, m2)
  const reason = kind === 0
    ? `The slopes are equal and the y-intercepts are different (${format(b1)} and ${format(b2)}), so the lines never meet: they are parallel.`
    : kind === 1
      ? `${format(m1)} × ${format(m2)} = -1. The slopes are negative reciprocals (flip the fraction and change the sign), so the lines are perpendicular.`
      : `The slopes are different, so the lines are not parallel. ${format(m1)} × ${format(m2)} = ${format(product)}, not -1, so they are not perpendicular either: neither.`
  return {
    title: 'Compare the two lines',
    equation: `${lineText(m1, b1)}\n${lineText(m2, b2)}`,
    steps: [{
      prompt: 'Are these lines parallel, perpendicular, or neither?',
      labels: [], answers: [],
      choice: { options: [...relations], correct: kind },
      explanation: [
        `In y = mx + b, the slope m is the number in front of x. Line 1: m = ${format(m1)}. Line 2: m = ${format(m2)}.`,
        'Rules: parallel lines have equal slopes (and different b). Perpendicular slopes multiply to -1.',
        `Compare: ${format(m1)} ${same(m1, m2) ? '=' : '≠'} ${format(m2)}${same(m1, m2) ? '' : `, and ${format(m1)} × ${format(m2)} = ${format(product)}`}.`,
        reason,
      ],
    }],
  }
}
export const levels: Level[] = [
  { id: 'balance', name: 'The vine trail', subtitle: 'One-step equations', guided: true,
    generate: (r = Math.random) => r() < .5 ? equation(r, false, true) : multiply(r) },
  { id: 'equations', name: 'The stone stairway', subtitle: 'Two-step equations', guided: true,
    generate: (r = Math.random) => equation(r, true, true) },
  { id: 'fractions', name: 'The river crossing', subtitle: 'Fractions, step by step', guided: true,
    generate: (r = Math.random) => fraction(r, true) },
  { id: 'mixed', name: 'The hidden chamber', subtitle: 'Equations & fractions', guided: false,
    generate: (r = Math.random) => r() < .5 ? equation(r, true, false) : fraction(r, false) },
  { id: 'substitution', name: 'The twin doors', subtitle: 'Systems: substitution', guided: false,
    generate: (r = Math.random) => system(r, false) },
  { id: 'elimination', name: 'The mirror pools', subtitle: 'Systems: elimination', guided: false,
    generate: (r = Math.random) => system(r, true) },
  { id: 'slope', name: 'The leaning bridge', subtitle: 'Slope & y-intercept', guided: false,
    generate: (r = Math.random, gate) => slopeIntercept(r, gate === FRACTIONAL_SLOPE_GATE) },
  { id: 'lines', name: 'The crossing beams', subtitle: 'Parallel or perpendicular', guided: false,
    generate: (r = Math.random, gate) => lineRelation(r, gate === FRACTIONAL_SLOPE_GATE) },
]
