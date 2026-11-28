import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, newRun, resume, reward } from '../src/game.ts'

test('questions freeze the race and danger; rewards and handicaps apply on resume', () => {
  const question = { ...newRun(), distance: 140, status: 'question' as const }
  assert.deepEqual(advance(question, 1), question)
  const correct = reward(question, true)
  assert.equal(correct.distance, 164)
  assert.equal(correct.gap, 112)
  const wrong = reward(question, false)
  assert.equal(wrong.slow, 4)
  assert.equal(wrong.gap, 90)
  assert.equal(advance(resume(wrong), .05).distance, 140.7)
})
test('jump clears obstacles, collision handicaps, checkpoints cannot be skipped', () => {
  const near = { ...newRun(), distance: 74.5 }
  assert.equal(advance(near, .05).gap, 87.965)
  assert.ok(advance({ ...near, jumpTime: .5 }, .05).gap > 99)
  const gate = advance({ ...newRun(), distance: 139.9 }, .05)
  assert.equal(gate.status, 'question')
  assert.equal(gate.distance, 140)
  assert.equal(advance(gate, 10).distance, 140)
})
test('runs finish or lose explicitly, including penalties at the last gate', () => {
  assert.equal(advance({ ...newRun(), checkpoint: 4, distance: 699 }, .05).status, 'won')
  assert.equal(advance({ ...newRun(), gap: .01 }, .05).status, 'lost')
  assert.equal(resume(reward({ ...newRun(), status: 'question', gap: 5 }, false)).status, 'lost')
})
