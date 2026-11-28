import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { checkAnswers, format, levels } from './math'
import type { Problem, Step } from './math'
import { advance, FINISH, newRun, resume, reward } from './game'
import type { Run } from './game'
import { Scene } from './Scene'
import { TempleAudio } from './audio'

type Attempt = { equation: string; step: Step; inputs: string[]; correct: boolean; operationAnswer?: { actual: string; expected: string } }
type Feedback = { correct: boolean; answer: string }
function loadProgress(): { completed: string[]; notice: string } {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('temple-completed') ?? '[]')
    if (!Array.isArray(stored) || !stored.every(id => typeof id === 'string')) throw new Error('Invalid saved progress')
    return { completed: stored.filter(id => levels.some(item => item.id === id)), notice: '' }
  } catch {
    return { completed: [], notice: 'Device progress could not be loaded. You can still play every trail.' }
  }
}
function App() {
  const [screen, setScreen] = useState<'home' | 'play' | 'review'>('home')
  const [levelIndex, setLevelIndex] = useState(0)
  const [run, setRun] = useState<Run>(newRun)
  const runRef = useRef(run)
  const [paused, setPaused] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [inputs, setInputs] = useState<string[]>([''])
  const [invalid, setInvalid] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [operationReady, setOperationReady] = useState(false)
  const [operationFeedback, setOperationFeedback] = useState<boolean | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [audioNotice, setAudioNotice] = useState('')
  const [audio] = useState(() => new TempleAudio())
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [saved] = useState(loadProgress)
  const [completed, setCompleted] = useState(saved.completed)
  const [storageNotice, setStorageNotice] = useState(saved.notice)
  const level = levels[levelIndex]
  const currentStep = problem?.steps[stepIndex]
  const active = screen === 'play' && !paused && run.status === 'running'
  const audioMode = !soundEnabled || screen !== 'play' || paused ? 'quiet' : run.status === 'question' ? 'waves' : active ? 'run' : 'quiet'
  useEffect(() => { audio.setMode(audioMode) }, [audio, audioMode])
  useEffect(() => () => audio.dispose(), [audio])
  const activateSound = () => {
    if (soundEnabled) void audio.activate().then(() => {
      audio.setMode(audioMode === 'quiet' ? 'run' : audioMode)
      setAudioNotice('')
    }).catch(() => {
      setSoundEnabled(false)
      setAudioNotice('Sound could not start in this browser. The game still works; use Sound off to retry.')
    })
  }
  const updateRun = (value: Run) => { runRef.current = value; setRun(value) }
  useEffect(() => {
    if (!active) return
    let frame: number
    let previous = performance.now()
    const tick = (now: number) => {
      const next = advance(runRef.current, (now - previous) / 1000)
      previous = now
      runRef.current = next
      setRun(next)
      if (next.status === 'running') frame = requestAnimationFrame(tick)
      else if (next.status === 'question') {
        const generated = level.generate()
        setProblem(generated); setStepIndex(0); setInputs(generated.steps[0].labels.map(() => ''))
        setOperationReady(false); setOperationFeedback(null)
      } else {
        setScreen('review')
        if (next.status === 'won') {
          const progress = [...new Set([...completed, level.id])]
          setCompleted(progress)
          try { localStorage.setItem('temple-completed', JSON.stringify(progress)) }
          catch { setStorageNotice('This device cannot save progress. Your run review is still available here.') }
        }
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, level, completed])
  const jump = () => {
    if (active && runRef.current.jumpTime === 0) updateRun({ ...runRef.current, jumpTime: .9 })
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (screen !== 'play' || runRef.current.status !== 'running') return
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault()
        if (!paused && runRef.current.jumpTime === 0) {
          const next = { ...runRef.current, jumpTime: .9 }
          runRef.current = next; setRun(next)
        }
      }
      if (event.code === 'KeyP' || event.code === 'Escape') setPaused(value => !value)
    }
    const hidden = () => { if (document.hidden && screen === 'play') setPaused(true) }
    window.addEventListener('keydown', key); document.addEventListener('visibilitychange', hidden)
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden) }
  }, [screen, paused])
  useEffect(() => {
    if (screen === 'play' && currentStep && !feedback && (!currentStep.operation || operationReady)) document.getElementById('answer-0')?.focus()
  }, [screen, currentStep, feedback, operationReady])
  const start = (index: number) => {
    activateSound()
    setLevelIndex(index); updateRun(newRun()); setAttempts([]); setProblem(null)
    setFeedback(null); setInvalid(''); setPaused(false); setScreen('play')
    setOperationReady(false); setOperationFeedback(null)
  }
  const chooseOperation = (index: number) => {
    if (!problem || !currentStep?.operation || operationFeedback !== null) return
    const operation = currentStep.operation
    const correct = index === operation.correct
    setAttempts(previous => [...previous, { equation: problem.equation, step: currentStep, inputs: [], correct,
      operationAnswer: { actual: operation.options[index], expected: operation.options[operation.correct] } }])
    updateRun(reward(runRef.current, correct))
    setOperationFeedback(correct)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!currentStep || !problem || feedback || (currentStep.operation && !operationReady)) return
    const result = checkAnswers(inputs, currentStep.answers)
    if (result === 'invalid') {
      setInvalid('Enter a number, exact decimal, or fraction such as -3/4 in every box. A denominator cannot be zero. This does not count as a mistake.')
      return
    }
    const correct = result === 'correct'
    setInvalid('')
    setAttempts(previous => [...previous, { equation: problem.equation, step: currentStep, inputs: [...inputs], correct }])
    updateRun(reward(runRef.current, correct))
    setFeedback({ correct, answer: currentStep.labels.map((label, i) => `${label}: ${format(currentStep.answers[i])}`).join(', ') })
  }
  const continueRun = () => {
    if (!problem) return
    setFeedback(null); setInvalid('')
    setOperationReady(false); setOperationFeedback(null)
    if (stepIndex + 1 < problem.steps.length) {
      setStepIndex(stepIndex + 1); setInputs(problem.steps[stepIndex + 1].labels.map(() => ''))
    } else {
      const next = resume(runRef.current)
      setProblem(null); updateRun(next)
      if (next.status === 'lost') setScreen('review')
    }
  }
  const misses = attempts.filter(attempt => !attempt.correct)
  return <main>
    <header className="masthead">
      <a href="./" onClick={event => { event.preventDefault(); if (screen !== 'play') setScreen('home') }} className="brand">
        <span className="brand-mark" aria-hidden="true">S</span><span>SASHA'S MATH TEMPLE<span className="brand-sub">A LITTLE ADVENTURE. A LOT OF DISCOVERY.</span></span>
      </a>
      <button className="secondary sound-button" aria-pressed={soundEnabled} data-audio-mode={audioMode} onClick={() => {
        if (soundEnabled) { setSoundEnabled(false); audio.setMode('quiet') }
        else {
          void audio.activate().then(() => { setSoundEnabled(true); setAudioNotice('') }).catch(() => setAudioNotice('Sound is unavailable in this browser. You can keep playing silently.'))
        }
      }}>{soundEnabled ? 'Sound on' : 'Sound off'}</button>
    </header>
    {screen === 'home' ? <>
      <section className="intro">
        <div><p className="eyebrow">YOUR NEXT ADVENTURE STARTS HERE</p><h1>Outrun the rubble.<br /><em>Find your x.</em></h1>
          <p className="lede">An ancient temple is waking up. Jump over fallen stones, solve the trail's puzzles, and make your escape.</p>
          <button className="primary" onClick={() => start(0)}>Start the expedition <span aria-hidden="true">→</span></button>
          <p className="quiet">No clock on questions. Take your time. Mistakes are how we learn.</p>
        </div>
        <div className="hero-scene"><Scene run={{ ...newRun(), distance: 35, jumpTime: .45 }} active={false} /><span className="scene-label">FIELD NOTES / THE LOST TEMPLE</span></div>
      </section>
      <section className="trail-section"><div className="section-heading"><h2>Choose your trail</h2><span>6 trails · 4 puzzle gates each</span></div>
        <div className="level-grid">{levels.map((item, index) => <button className="level-card" key={item.id} onClick={() => start(index)}>
          <span className="level-number">0{index + 1}<span>{completed.includes(item.id) ? 'ESCAPED' : item.guided ? 'GUIDED' : 'CHALLENGE'}</span></span>
          <strong>{item.name}</strong><span>{item.subtitle}</span><span className="card-arrow" aria-hidden="true">↗</span>
        </button>)}</div>
      </section>
      <section className="how-to"><div><strong>01 / Run & jump</strong><p>Space, ↑, or the Jump button. Stones block your path until you jump, while the rubble keeps coming.</p></div><div><strong>02 / Think in peace</strong><p>Everything pauses at a puzzle gate. Choose your operation, then calculate. Playful music turns to gentle waves while you think.</p></div><div><strong>03 / Learn & try again</strong><p>See every missed step and its worked solution after any escape, even if the rubble catches up.</p></div></section>
    </> : screen === 'play' ? <>
      <div className="run-heading"><div><p className="eyebrow">TRAIL 0{levelIndex + 1} / {level.subtitle}</p><h1 className="small-title">{level.name}</h1></div>
        <button className="secondary" disabled={run.status !== 'running'} onClick={() => setPaused(value => !value)}>{paused ? 'Resume' : 'Pause'} <span className="key">P</span></button>
      </div>
      <div className="hud"><div><span>TO THE EXIT</span><strong>{Math.min(100, Math.floor(run.distance / FINISH * 100))}%</strong><progress value={run.distance} max={FINISH} aria-label="Distance to exit" /></div>
        <div><span>RUBBLE DISTANCE</span><strong>{run.gap < 35 ? 'Getting close!' : 'Room to breathe'}</strong><progress className="danger-meter" value={Math.max(0, run.gap)} max={140} aria-label="Distance from danger" /></div>
        <div><span>PUZZLE GATES</span><strong>{run.checkpoint} / 4</strong><span className="hud-note">{run.status === 'question' ? 'Race paused. No timer.' : run.blocked !== null ? 'Path blocked! Jump to clear it.' : run.slow > 0 ? 'A small stumble. Keep going!' : 'Keep exploring.'}</span></div>
      </div>
      <div className={`game-window ${paused || run.status === 'question' ? 'still' : ''}`}><Scene run={run} active={active} />
        {paused && run.status === 'running' && <div className="pause-overlay"><h2>Take a breather.</h2><p>The temple can wait.</p><button className="primary" onClick={() => setPaused(false)}>Keep running</button></div>}
      </div>
      {run.status === 'question' && currentStep && problem ? <section className="question-panel" aria-labelledby="puzzle-title">
        <div className="question-meta"><span className="eyebrow">PUZZLE GATE {run.checkpoint + 1} / 4</span><span className="pill">Race & danger paused</span></div>
        <h2 id="puzzle-title">{problem.title}</h2><div className="equation">{problem.equation}</div>
        <p>{problem.steps.length > 1 && <strong>Step {stepIndex + 1} of {problem.steps.length}. </strong>}{currentStep.prompt}</p>
        {currentStep.operation && !operationReady ? <div className="operation-panel">
          <h3>What should you do?</h3>
          {operationFeedback === null ? <div className="operation-choices">{currentStep.operation.options.map((option, index) =>
            <button className="secondary" key={option} onClick={() => chooseOperation(index)}>{index + 1}. {option}</button>)}</div>
            : <div role="status"><h3>{operationFeedback ? 'Good choice! Now try the calculation.' : 'Not quite. Keep both sides balanced.'}</h3>
              {!operationFeedback && <><p>Correct operation: <strong>{currentStep.operation.options[currentStep.operation.correct]}</strong></p>
                <ol>{currentStep.explanation.map((line, i) => <li key={i}>{line}</li>)}</ol>
                <p>A 4-second slowdown when running resumes. Your choice is saved for the review.</p></>}
              <button className="primary" autoFocus onClick={() => { setOperationReady(true); setOperationFeedback(null) }}>Try the calculation</button>
            </div>}
        </div> : feedback ? <div className="feedback" role="status"><h3>{feedback.correct ? 'Nicely done! A little boost for the trail.' : 'Not quite. You found something to learn.'}</h3>
          {!feedback.correct && <><p>Correct answer: <strong>{feedback.answer}</strong></p><ol>{currentStep.explanation.map((line, i) => <li key={i}>{line}</li>)}</ol><p>A 4-second slowdown when running resumes. This step is also saved for your review.</p></>}
          <button className="primary" autoFocus onClick={continueRun}>{stepIndex + 1 < problem.steps.length ? 'Next step' : 'Back to the trail'} <span aria-hidden="true">→</span></button>
        </div> : <form onSubmit={submit} noValidate>
          <div className="answer-row">{currentStep.labels.map((label, i) => <label key={`${stepIndex}-${label}`} htmlFor={`answer-${i}`}>{label}
            <input id={`answer-${i}`} type="text" inputMode="text" autoComplete="off" spellCheck={false} placeholder="e.g. -3 or 2/5" value={inputs[i] ?? ''}
              aria-invalid={Boolean(invalid)} aria-describedby={invalid ? 'input-error' : 'answer-help'}
              onChange={event => setInputs(previous => previous.map((value, index) => index === i ? event.target.value : value))} />
          </label>)}<button className="primary" type="submit">Check answer</button></div>
          <p className="quiet" id="answer-help">Fractions don't need to be simplified. Exact decimals work too. Enter only the value, not "x =".</p>
          {invalid && <p className="input-error" id="input-error" role="alert">{invalid}</p>}
        </form>}
      </section> : <div className="controls"><p><strong>{run.blocked !== null ? 'Path blocked! Jump over the stone.' : 'Watch for falling rocks & fallen stones.'}</strong><br /><span>Space or ↑ to jump · P to pause</span></p><button className="primary jump-button" disabled={!active} onPointerDown={event => { event.preventDefault(); jump() }} onClick={jump}>Jump <span aria-hidden="true">↑</span></button></div>}
      <button className="text-button" onClick={() => { updateRun({ ...runRef.current, status: 'lost' }); setScreen('review') }}>End run & review</button>
    </> : <>
      <section className="review-intro"><p className="eyebrow">EXPEDITION FIELD NOTES / {level.name}</p><h1>{run.status === 'won' ? 'You made it out.' : 'Every explorer tries again.'}</h1>
        <p className="lede">{run.status === 'won' ? 'A little braver. A little better at maths.' : 'The trail ended, but the learning keeps going. There is no penalty for trying again.'}</p>
        <div className="review-stats"><span><strong>{attempts.filter(a => a.correct).length}/{attempts.length}</strong> steps correct</span><span><strong>{misses.length}</strong> learning moments</span><span><strong>{run.checkpoint}/4</strong> gates passed</span></div>
        <div className="review-actions"><button className="primary" onClick={() => start(run.status === 'won' && levelIndex < levels.length - 1 ? levelIndex + 1 : levelIndex)}>{run.status === 'won' && levelIndex < levels.length - 1 ? 'Explore the next trail' : 'Try this trail again'}</button><button className="secondary" onClick={() => setScreen('home')}>All trails</button></div>
      </section>
      <section className="review-list"><h2>Your learning moments</h2><p>Every missed answer is here, including individual guided steps.</p>
        {misses.length === 0 && <div className="empty-review">{attempts.length ? 'No missed steps this time. Great thinking!' : 'No answers yet. Start another run to reach a puzzle gate.'}</div>}
        {misses.map((attempt, index) => <article className="review-card" key={index}><span className="eyebrow">LEARNING MOMENT {index + 1}</span><div className="equation">{attempt.equation}</div><p>{attempt.step.prompt}</p>
          <div className="answer-comparison"><span>Your answer: <strong>{attempt.operationAnswer?.actual ?? attempt.step.labels.map((label, i) => `${label}: ${attempt.inputs[i]}`).join(', ')}</strong></span><span>Correct answer: <strong>{attempt.operationAnswer?.expected ?? attempt.step.labels.map((label, i) => `${label}: ${format(attempt.step.answers[i])}`).join(', ')}</strong></span></div>
          <h3>Let's work it through</h3><ol>{attempt.step.explanation.map((line, i) => <li key={i}>{line}</li>)}</ol>
        </article>)}
        {attempts.some(attempt => attempt.correct) && <details><summary>Review the correctly answered steps too</summary>{attempts.filter(a => a.correct).map((attempt, index) => <article className="review-card" key={index}><div className="equation">{attempt.equation}</div><p>{attempt.step.prompt}</p><p>Your answer: {attempt.operationAnswer?.actual ?? attempt.inputs.join(', ')}</p><ol>{attempt.step.explanation.map((line, i) => <li key={i}>{line}</li>)}</ol></article>)}</details>}
      </section>
    </>}
    {storageNotice && <p role="status" className="input-error">{storageNotice}</p>}
    {audioNotice && <p role="status" className="input-error">{audioNotice}</p>}
    <footer><span>SASHA'S MATH TEMPLE / MADE FOR CURIOUS MINDS</span><span>No accounts. No tracking. Progress stays on this device.</span></footer>
  </main>
}
export default App
