export const FINISH = 700
export const CHECKPOINTS = [140, 280, 420, 560]
export const OBSTACLES = [75, 210, 350, 490, 635]
export type Run = {
  distance: number; gap: number; jumpTime: number; slow: number
  checkpoint: number; hit: number[]; status: 'running' | 'question' | 'won' | 'lost'
}
export const newRun = (): Run => ({
  distance: 0, gap: 100, jumpTime: 0, slow: 0, checkpoint: 0, hit: [], status: 'running',
})
export const jumpHeight = (time: number) => Math.sin(Math.PI * Math.min(1, time / .9)) * 90
export function advance(run: Run, seconds: number): Run {
  if (run.status !== 'running') return run
  const dt = Math.min(.05, Math.max(0, seconds))
  const next = { ...run, hit: [...run.hit] }
  next.jumpTime = run.jumpTime > 0 ? Math.max(0, run.jumpTime - dt) : 0
  next.slow = Math.max(0, run.slow - dt)
  next.distance += (run.slow > 0 ? 14 : 26) * dt
  next.gap -= (run.slow > 0 ? 3 : .7) * dt
  for (const obstacle of OBSTACLES) {
    if (run.distance <= obstacle && next.distance > obstacle && !next.hit.includes(obstacle)) {
      next.hit.push(obstacle)
      if (jumpHeight(next.jumpTime) < 38) {
        next.gap -= 12
        next.slow = Math.max(next.slow, 1.5)
      }
    }
  }
  if (next.gap <= 0) next.status = 'lost'
  else if (next.checkpoint < CHECKPOINTS.length && next.distance >= CHECKPOINTS[next.checkpoint]) {
    next.distance = CHECKPOINTS[next.checkpoint]
    next.status = 'question'
  } else if (next.distance >= FINISH) next.status = 'won'
  return next
}
export function reward(run: Run, correct: boolean): Run {
  return { ...run, gap: correct ? Math.min(140, run.gap + 12) : run.gap - 10,
    distance: correct ? run.distance + 24 : run.distance,
    slow: correct ? run.slow : Math.max(run.slow, 4) }
}
export function resume(run: Run): Run {
  return { ...run, checkpoint: run.checkpoint + 1, status: run.gap <= 0 ? 'lost' : 'running' }
}
