export type AudioMode = 'run' | 'waves' | 'quiet'

export class TempleAudio {
  private context: AudioContext | null = null
  private output: GainNode | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private waveNodes: (AudioBufferSourceNode | OscillatorNode)[] = []
  private mode: AudioMode = 'quiet'

  async activate() {
    if (!this.context) {
      this.context = new AudioContext()
      this.output = this.context.createGain()
      this.output.gain.value = 0
      this.output.connect(this.context.destination)
    }
    await this.context.resume()
  }

  setMode(mode: AudioMode) {
    const context = this.context
    const output = this.output
    if (!context || !output || mode === this.mode) return
    this.mode = mode
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    for (const source of this.waveNodes) source.stop()
    this.waveNodes = []
    output.gain.cancelScheduledValues(context.currentTime)
    output.gain.setTargetAtTime(mode === 'quiet' ? 0 : .16, context.currentTime, .08)
    if (mode === 'run') {
      // Original pentatonic melody, with soft plucked notes and a bouncing bass.
      const melody = [72, 76, 79, 81, 79, 76, 74, 76, 72, 74, 76, 79, 76, 74, 69, 67]
      let beat = 0
      let when = context.currentTime + .03
      const note = (midi: number, start: number, volume: number, duration: number) => {
        const oscillator = context.createOscillator()
        const envelope = context.createGain()
        oscillator.type = 'triangle'
        oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12)
        envelope.gain.setValueAtTime(0, start)
        envelope.gain.linearRampToValueAtTime(volume, start + .015)
        envelope.gain.exponentialRampToValueAtTime(.001, start + duration)
        oscillator.connect(envelope); envelope.connect(output)
        oscillator.start(start); oscillator.stop(start + duration + .02)
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
      }
      const schedule = () => {
        while (when < context.currentTime + .3) {
          note(melody[beat % melody.length], when, .7, .22)
          if (beat % 2 === 0) note([48, 53, 55, 48][Math.floor(beat / 4) % 4], when, .45, .4)
          beat++; when += .28
        }
      }
      schedule()
      this.timer = setInterval(schedule, 100)
    } else if (mode === 'waves') {
      const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const source = context.createBufferSource()
      source.buffer = buffer; source.loop = true
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'; filter.frequency.value = 850
      const swell = context.createGain()
      swell.gain.value = .55
      const tide = context.createOscillator()
      tide.frequency.value = .12
      const depth = context.createGain()
      depth.gain.value = .35
      tide.connect(depth); depth.connect(swell.gain)
      source.connect(filter); filter.connect(swell); swell.connect(output)
      source.onended = () => { source.disconnect(); filter.disconnect(); swell.disconnect(); tide.disconnect(); depth.disconnect() }
      source.start(); tide.start()
      this.waveNodes = [source, tide]
    }
  }

  dispose() {
    this.setMode('quiet')
    if (this.context) void this.context.close()
    this.context = null
    this.output = null
  }
}
