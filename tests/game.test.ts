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
test('missed jumps stop movement until a jump clears the obstacle; danger keeps moving', () => {
  let blocked = advance({ ...newRun(), distance: 62.5 }, .05)
  assert.equal(blocked.distance, 63)
  assert.equal(blocked.blocked, 75)
  const gap = blocked.gap
  for (let i = 0; i < 40; i++) blocked = advance(blocked, .05)
  assert.equal(blocked.distance, 63)
  assert.ok(blocked.gap < gap - 12)
  assert.ok(blocked.elapsed >= 2)
  assert.equal(blocked.hit.length, 0)
  const cleared = advance({ ...blocked, jumpTime: .5 }, .05)
  assert.ok(cleared.distance > 63)
  assert.equal(cleared.blocked, null)
  assert.deepEqual(cleared.hit, [75])
  assert.ok(advance({ ...cleared, jumpTime: 0 }, .05).distance > cleared.distance)
})
test('checkpoints and obstacles cannot be skipped by forward boosts', () => {
  const gate = advance({ ...newRun(), distance: 139.9 }, .05)
  assert.equal(gate.status, 'question')
  assert.equal(gate.distance, 140)
  assert.equal(advance(gate, 10).distance, 140)
  let boosted = { ...newRun(), distance: 140, status: 'question' as const }
  for (let i = 0; i < 8; i++) boosted = { ...reward(boosted, true), status: 'question' }
  assert.equal(boosted.distance, 198)
  assert.equal(advance(resume(boosted), .05).blocked, 210)
  const beforeGate = reward({ ...newRun(), distance: 270, checkpoint: 1, hit: [75, 210] }, true)
  assert.equal(beforeGate.distance, 280)
  assert.equal(advance(beforeGate, .05).status, 'question')
})
test('runs finish or lose explicitly, including penalties at the last gate', () => {
  assert.equal(advance({ ...newRun(), checkpoint: 4, distance: 699 }, .05).status, 'won')
  assert.equal(advance({ ...newRun(), gap: .01 }, .05).status, 'lost')
  assert.equal(resume(reward({ ...newRun(), status: 'question', gap: 5 }, false)).status, 'lost')
})
