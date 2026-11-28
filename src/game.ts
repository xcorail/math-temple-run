export const FINISH = 700
export const CHECKPOINTS = [140, 280, 420, 560]
export const OBSTACLES = [75, 210, 350, 490, 635]
type Rock = { id: number; worldX: number; spawnedAt: number; hit: boolean }
export type Run = {
  distance: number; gap: number; jumpTime: number; slow: number
  elapsed: number; blocked: number | null
  moving: boolean; rockFlash: number; rockSlow: number; nextRockAt: number; rocks: Rock[]
  checkpoint: number; hit: number[]; status: 'running' | 'question' | 'won' | 'lost'
}
export const newRun = (): Run => ({
  moving: true, rockFlash: 0, rockSlow: 0, nextRockAt: 1.2, rocks: [],
  distance: 0, gap: 100, jumpTime: 0, slow: 0, elapsed: 0, blocked: null, checkpoint: 0, hit: [], status: 'running',
})
export const jumpHeight = (time: number) => Math.sin(Math.PI * Math.min(1, time / .9)) * 90
export function fallingRocks(run: Run) {
  return run.rocks.map(rock => {
    const age = run.elapsed - rock.spawnedAt
    return { ...rock, x: 250 + (rock.worldX - run.distance) * 3, y: -25 + 70 * age * age, age }
  })
}
export function setMoving(run: Run, moving: boolean): Run {
  return run.status === 'running' ? { ...run, moving } : run
}
export function advance(run: Run, seconds: number): Run {
  if (run.status !== 'running') return run
  const dt = Math.min(.05, Math.max(0, seconds))
  const next = { ...run, hit: [...run.hit], rocks: run.rocks.map(rock => ({ ...rock })) }
  next.elapsed += dt
  next.blocked = null
  next.jumpTime = run.jumpTime > 0 ? Math.max(0, run.jumpTime - dt) : 0
  next.slow = Math.max(0, run.slow - dt)
  next.rockSlow = Math.max(0, run.rockSlow - dt)
  next.rockFlash = Math.max(0, run.rockFlash - dt)
  if (run.rockFlash > 0 && next.rockFlash === 0) next.rockSlow = Math.max(next.rockSlow, 2.5)
  next.distance += run.moving ? (run.slow > 0 ? 14 : run.rockSlow > 0 ? 22 : 26) * dt : 0
  for (const obstacle of OBSTACLES) {
    if (run.moving && run.distance <= obstacle - 12 && next.distance >= obstacle - 12 && !next.hit.includes(obstacle)) {
      if (jumpHeight(next.jumpTime) < 38) {
        next.distance = obstacle - 12
        next.blocked = obstacle
        break
      } else next.hit.push(obstacle)
    }
  }
  // Rocks stay at world positions, so stopping lets a warned-about rock fall ahead.
  if (next.elapsed >= next.nextRockAt) {
    next.rocks.push({ id: next.nextRockAt, worldX: next.distance + 44, spawnedAt: next.nextRockAt, hit: false })
    next.nextRockAt += 4.5
  }
  next.rocks = next.rocks.filter(rock => next.elapsed - rock.spawnedAt < 2.5)
  const feet = 310 - jumpHeight(next.jumpTime)
  for (const rock of fallingRocks(next)) {
    if (!rock.hit && Math.abs(rock.x - 250) <= 32 && rock.y >= feet - 89 && rock.y <= feet + 14) {
      next.rocks.find(item => item.id === rock.id)!.hit = true
      if (next.rockFlash === 0) next.rockFlash = 1
    }
  }
  next.gap += next.distance - run.distance - 26.7 * dt
  if (next.gap <= 0) next.status = 'lost'
  else if (next.checkpoint < CHECKPOINTS.length && next.distance >= CHECKPOINTS[next.checkpoint]) {
    next.distance = CHECKPOINTS[next.checkpoint]
    next.status = 'question'
  } else if (next.distance >= FINISH) next.status = 'won'
  return next
}
export function reward(run: Run, correct: boolean): Run {
  const nextObstacle = OBSTACLES.find(obstacle => obstacle - 12 >= run.distance && !run.hit.includes(obstacle))
  const nextGate = CHECKPOINTS.find(gate => gate > run.distance)
  return { ...run, gap: correct ? Math.min(140, run.gap + 12) : run.gap - 10,
    distance: correct ? Math.min(run.distance + 24, nextObstacle === undefined ? FINISH : nextObstacle - 12, nextGate ?? FINISH) : run.distance,
    slow: correct ? run.slow : Math.max(run.slow, 4) }
}
export function resume(run: Run): Run {
  return { ...run, checkpoint: run.checkpoint + 1, status: run.gap <= 0 ? 'lost' : 'running' }
}
