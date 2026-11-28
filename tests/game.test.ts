import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, fallingRocks, newRun, resume, reward, setMoving } from '../src/game.ts'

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
test('stopping freezes only forward movement; rocks, jump and danger still advance', () => {
  const stopped = setMoving({ ...newRun(), jumpTime: .5 }, false)
  const next = advance(stopped, .05)
  assert.equal(next.distance, 0)
  assert.ok(next.elapsed > 0)
  assert.ok(next.jumpTime < .5)
  assert.ok(next.gap < stopped.gap)
  assert.ok(advance(setMoving(next, true), .05).distance > 0)
  const question = { ...stopped, status: 'question' as const }
  assert.equal(setMoving(question, true), question)
  assert.equal(advance(question, .05), question)
})
test('real rock positions collide once, flash for one second, then slow Sasha', () => {
  let run = { ...newRun(), distance: 100, elapsed: 2, nextRockAt: 99, moving: false,
    rocks: [{ id: 1, worldX: 100, spawnedAt: 0, hit: false }] }
  const visible = fallingRocks(run)[0]
  assert.equal(visible.x, 250)
  assert.equal(visible.y, 255)
  run = advance(run, .05)
  assert.equal(run.rockFlash, 1)
  assert.equal(run.rockSlow, 0)
  assert.equal(run.slow, 0)
  assert.equal(run.rocks[0].hit, true)
  const impact = { ...run, status: 'question' as const }
  assert.deepEqual(advance(impact, .05), impact)
  for (let i = 0; i < 19; i++) run = advance(run, .05)
  assert.ok(run.rockFlash > 0 && run.rockFlash < .06)
  assert.equal(run.rockSlow, 0)
  assert.equal(run.slow, 0)
  run = advance(run, .05)
  assert.equal(run.rockFlash, 0)
  assert.equal(run.rockSlow, 2.5)
  const resumed = advance(setMoving(run, true), .05)
  assert.ok(Math.abs(resumed.distance - run.distance - 1.1) < .00001)
})
test('stop to dodge an approaching rock; fewer rocks spawn and jumped collisions use Sasha height', () => {
  const safe = { ...newRun(), moving: false, elapsed: 2, nextRockAt: 99,
    rocks: [{ id: 1, worldX: 20, spawnedAt: 0, hit: false }] }
  assert.equal(advance(safe, .05).rockFlash, 0)
  const jumping = { ...safe, jumpTime: .5, rocks: [{ id: 1, worldX: 0, spawnedAt: -.15, hit: false }] }
  assert.equal(advance(jumping, .05).rockFlash, 0)
  let stopped = setMoving(newRun(), false)
  for (let i = 0; i < 30; i++) stopped = advance(stopped, .05)
  assert.equal(stopped.rocks.length, 1)
  assert.equal(stopped.nextRockAt, 5.7)
  for (let i = 0; i < 25; i++) stopped = advance(stopped, .05)
  assert.equal(stopped.rocks.length, 1)
  assert.equal(stopped.rockFlash, 0)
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
