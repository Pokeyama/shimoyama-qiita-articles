type Mode = 'title' | 'play' | 'end'
type Effect = 'drop' | 'hit' | 'perfect' | 'miss' | 'ring' | 'near' | 'magic' | 'firework' | 'tick'
type Timbre = 'celesta' | 'strings' | 'pluck' | 'brass' | 'sine' | 'triangle'

// One measure of 3/4. Each melody position is an eighth note. A zero leaves room for the previous note.
type Bar = readonly [bass: number, chord: readonly number[], melody: readonly number[]]

const A: readonly Bar[] = [
  [48, [60, 64, 67], [72, 0, 76, 79, 76, 74]],
  [47, [62, 67, 71], [71, 0, 74, 79, 74, 71]],
  [45, [60, 64, 69], [72, 0, 76, 81, 79, 76]],
  [40, [59, 64, 67], [71, 0, 67, 71, 76, 0]],
  [41, [60, 65, 69], [77, 0, 76, 74, 72, 69]],
  [48, [60, 64, 67], [76, 0, 74, 72, 67, 0]],
  [50, [60, 65, 69], [69, 72, 77, 0, 76, 72]],
  [43, [62, 65, 71], [74, 0, 71, 67, 0, 71]],
]

const B: readonly Bar[] = [
  [45, [60, 64, 69], [81, 0, 79, 76, 72, 76]],
  [41, [60, 65, 69], [77, 0, 81, 84, 81, 77]],
  [48, [60, 64, 67], [79, 0, 76, 72, 76, 79]],
  [43, [62, 67, 71], [83, 0, 81, 79, 74, 71]],
  [41, [60, 65, 69], [77, 76, 74, 72, 69, 72]],
  [52, [60, 64, 67], [76, 74, 72, 67, 64, 67]],
  [50, [60, 65, 69], [69, 72, 77, 81, 77, 72]],
  [43, [62, 65, 71], [74, 77, 79, 0, 83, 0]],
]

const C: readonly Bar[] = [
  [48, [60, 64, 67], [84, 0, 79, 76, 79, 0]],
  [46, [62, 65, 70], [82, 0, 77, 74, 77, 0]],
  [41, [60, 65, 69], [81, 0, 77, 72, 77, 0]],
  [44, [60, 65, 68], [80, 0, 77, 72, 68, 0]],
  [48, [60, 64, 67], [79, 76, 72, 67, 72, 0]],
  [45, [60, 64, 69], [76, 72, 69, 64, 69, 0]],
  [50, [60, 65, 69], [77, 76, 74, 72, 69, 72]],
  [43, [62, 65, 71], [74, 0, 71, 67, 0, 71]],
]

const FINALE: readonly Bar[] = [
  [48, [60, 64, 67], [79, 0, 76, 79, 84, 0]],
  [41, [60, 65, 69], [81, 0, 77, 81, 84, 0]],
  [50, [60, 65, 69], [86, 84, 81, 77, 81, 84]],
  [43, [62, 65, 71], [83, 0, 79, 83, 86, 0]],
  [48, [60, 64, 67], [88, 86, 84, 79, 76, 79]],
  [41, [60, 65, 69], [84, 81, 77, 72, 77, 81]],
  [43, [62, 65, 71], [83, 81, 79, 77, 74, 71]],
  [48, [60, 64, 67], [84, 0, 0, 0, 0, 0]],
]

const SCORES: Record<Mode, readonly Bar[]> = {
  title: [...A, ...B],
  play: [...A, ...B, ...A, ...C],
  end: FINALE,
}
const BPM: Record<Mode, number> = { title: 111, play: 132, end: 114 }

function pitch(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export class Music {
  private context?: AudioContext
  private master?: GainNode
  private effects?: GainNode
  private scoreBus?: GainNode
  private roomSend?: GainNode
  private windGain?: GainNode
  private windFilter?: BiquadFilterNode
  private waves: Partial<Record<Timbre, PeriodicWave>> = {}
  private muteAudio = false
  private pauseAudio = false
  private currentMode: Mode = 'title'
  private timer?: number
  private step = 0
  private nextBeat = 0
  private boost = 0
  private windBoost = 0
  private lastWind = 0
  private lastTick = -Infinity
  private lastFirework = -Infinity

  start(): void {
    if (!this.context) {
      const Audio =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      let created: AudioContext | undefined
      try {
        created = new Audio()
        this.initialize(created)
      } catch {
        this.context = undefined
        void created?.close().catch(() => {})
        return
      }
    }

    const context = this.context
    if (!context) return
    this.prepare()
    if (context.state !== 'running') {
      void context
        .resume()
        .then(this.pump)
        .catch(() => {})
    }
  }

  mute(muted: boolean): void {
    if (this.muteAudio === muted) return
    this.muteAudio = muted
    this.prepare()
  }

  pause(paused: boolean): void {
    if (this.pauseAudio === paused) return
    this.pauseAudio = paused
    this.prepare()
  }

  mode(mode: Mode): void {
    if (this.currentMode === mode) return
    this.currentMode = mode
    this.step = 0
    this.fadeScore()
    this.prepare()
  }

  speed(boost: number): void {
    this.boost = Math.max(0, Math.min(1, boost))
    const context = this.context
    if (!context || this.currentMode !== 'play' || this.muteAudio || this.pauseAudio) return
    const now = context.currentTime
    if (now - this.lastWind >= 0.05 && Math.abs(this.boost - this.windBoost) >= 0.015) {
      this.updateWind(now)
    }
  }

  fx(name: Effect, combo = 0): void {
    const context = this.context
    const output = this.effects
    if (!context || !output || context.state !== 'running' || this.muteAudio || this.pauseAudio) return
    const now = context.currentTime
    const lift = Math.min(7, Math.max(0, combo - 1))
    const run = (
      notes: readonly number[],
      spacing: number,
      tone: Timbre,
      gain: number,
      length: number,
    ) => {
      notes.forEach((note, i) => this.voice(output, tone, pitch(note), now + i * spacing, length, gain))
    }

    switch (name) {
      case 'drop':
        this.voice(output, 'sine', 395, now, 0.19, 0.069, 168)
        this.voice(output, 'pluck', 590, now, 0.12, 0.027, 310)
        break
      case 'hit':
        run([72 + lift, 79 + lift, 84 + lift], 0.057, 'celesta', 0.077, 0.44)
        this.voice(output, 'sine', 180, now, 0.15, 0.045, 110)
        break
      case 'perfect':
        run([72 + lift, 76 + lift, 79 + lift, 84 + lift, 88 + lift], 0.05, 'celesta', 0.085, 0.56)
        this.voice(output, 'brass', pitch(60 + lift), now + 0.1, 0.53, 0.069)
        break
      case 'miss':
        this.voice(output, 'triangle', 187, now, 0.32, 0.062, 90)
        break
      case 'ring':
        run([84, 91, 96], 0.035, 'celesta', 0.062, 0.3)
        break
      case 'near':
        this.voice(output, 'triangle', 285, now, 0.2, 0.058, 113)
        this.voice(output, 'sine', 580, now, 0.12, 0.031, 229)
        break
      case 'magic':
        run([67, 72, 76, 79, 84, 88, 91], 0.066, 'celesta', 0.062, 0.71)
        this.voice(output, 'strings', pitch(60), now + 0.12, 1, 0.041)
        break
      case 'firework':
        if (now - this.lastFirework < 0.18) break
        this.lastFirework = now
        this.voice(output, 'sine', 76, now, 0.33, 0.12, 31)
        run([89, 93, 88, 84], 0.033, 'celesta', 0.045, 0.32)
        break
      case 'tick':
        if (now - this.lastTick < 0.075) break
        this.lastTick = now
        this.voice(output, 'pluck', 1090, now, 0.09, 0.031, 750)
        break
    }
  }

  private initialize(context: AudioContext): void {
    this.context = context
    this.master = context.createGain()
    this.master.gain.value = 0

    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -12
    compressor.ratio.value = 4
    this.master.connect(compressor)
    compressor.connect(context.destination)

    const room = context.createConvolver()
    const tail = context.createBuffer(2, Math.ceil(context.sampleRate * 0.78), context.sampleRate)
    for (let channel = 0; channel < tail.numberOfChannels; channel++) {
      const samples = tail.getChannelData(channel)
      for (let i = 0; i < samples.length; i++) {
        samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3
      }
    }
    room.buffer = tail
    this.roomSend = context.createGain()
    this.roomSend.gain.value = 0.19
    this.roomSend.connect(room)
    room.connect(this.master)

    this.effects = this.createBus()
    this.waves.celesta = this.wave([1, 0.24, 0.07, 0.1, 0.04, 0.015, 0.035])
    this.waves.strings = this.wave([1, 0.42, 0.16, 0.11, 0.055, 0.035, 0.02])
    this.waves.pluck = this.wave([1, 0.21, 0.34, 0.11, 0.06, 0.03])
    this.waves.brass = this.wave([1, 0.68, 0.32, 0.21, 0.095, 0.06, 0.035])

    const air = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const samples = air.getChannelData(0)
    let softNoise = 0
    for (let i = 0; i < samples.length; i++) {
      softNoise = 0.76 * softNoise + 0.24 * (Math.random() * 2 - 1)
      samples[i] = softNoise
    }
    samples[0] = samples[samples.length - 1]
    const wind = context.createBufferSource()
    wind.buffer = air
    wind.loop = true

    this.windFilter = context.createBiquadFilter()
    this.windFilter.type = 'lowpass'
    this.windFilter.frequency.value = 420
    this.windFilter.Q.value = 0.3
    this.windGain = context.createGain()
    this.windGain.gain.value = 0
    wind.connect(this.windFilter)
    this.windFilter.connect(this.windGain)
    this.windGain.connect(this.master)
    wind.start()
  }

  private createBus(): GainNode | undefined {
    if (!this.context || !this.master || !this.roomSend) return
    const bus = this.context.createGain()
    bus.connect(this.master)
    bus.connect(this.roomSend)
    return bus
  }

  private wave(harmonics: readonly number[]): PeriodicWave {
    const sine = new Float32Array([0, ...harmonics])
    return this.context!.createPeriodicWave(new Float32Array(sine.length), sine)
  }

  private prepare(): void {
    const context = this.context
    if (!context || !this.master) return
    const active = !this.muteAudio && !this.pauseAudio
    const now = context.currentTime
    this.master.gain.setTargetAtTime(active ? 0.72 : 0, now, 0.014)
    this.updateWind(now)
    if (!active) {
      this.stopTimer()
      const eighth = 30 / BPM[this.currentMode]
      if (this.scoreBus && this.nextBeat - eighth > now) {
        const steps = SCORES[this.currentMode].length * 6
        this.step = (this.step - 1 + steps) % steps
      }
      this.fadeScore()
      return
    }
    if (!this.scoreBus && !this.finished()) {
      this.scoreBus = this.createBus()
      this.nextBeat = now + 0.05
    }
    if (this.scoreBus && !this.finished() && this.timer === undefined) {
      this.timer = window.setInterval(this.pump, 42)
    }
    this.pump()
  }

  private updateWind(now: number): void {
    const flying = this.currentMode === 'play' && !this.muteAudio && !this.pauseAudio
    this.windBoost = this.boost
    this.lastWind = now
    this.windGain?.gain.setTargetAtTime(flying ? 0.043 + 0.145 * this.boost : 0, now, 0.14)
    this.windFilter?.frequency.setTargetAtTime(430 + 1370 * this.boost, now, 0.14)
  }

  private fadeScore(): void {
    const bus = this.scoreBus
    if (!bus || !this.context) return
    this.scoreBus = undefined
    bus.gain.setTargetAtTime(0, this.context.currentTime, 0.024)
    window.setTimeout(() => bus.disconnect(), 200)
  }

  private stopTimer(): void {
    if (this.timer === undefined) return
    window.clearInterval(this.timer)
    this.timer = undefined
  }

  private finished(): boolean {
    return this.currentMode === 'end' && this.step >= FINALE.length * 6
  }

  private pump = (): void => {
    const context = this.context
    const output = this.scoreBus
    if (!context || !output || context.state !== 'running') return
    const now = context.currentTime
    const eighth = 30 / BPM[this.currentMode]
    const score = SCORES[this.currentMode]
    if (this.nextBeat < now) this.nextBeat = now + 0.025

    while (this.nextBeat <= now + 0.12 && !this.finished()) {
      const barIndex = Math.floor(this.step / 6)
      const beat = this.step % 6
      const [bass, chord, melody] = score[barIndex]
      this.arrange(output, bass, chord, melody[beat], eighth, this.nextBeat, barIndex, beat)
      this.nextBeat += eighth
      this.step++
      if (this.currentMode !== 'end') this.step %= score.length * 6
    }
    if (this.finished()) this.stopTimer()
  }

  private arrange(
    output: GainNode,
    bass: number,
    chord: readonly number[],
    note: number,
    eighth: number,
    time: number,
    bar: number,
    beat: number,
  ): void {
    const flying = this.currentMode === 'play'
    const finale = this.currentMode === 'end'
    const lastBar = finale && bar === FINALE.length - 1
    const soft = this.currentMode === 'title' ? 0.72 : 1

    if (note) {
      this.voice(
        output,
        'celesta',
        pitch(flying && bar >= 24 ? note - 12 : note),
        time,
        lastBar ? 2.5 : eighth * 2.05,
        soft * (beat === 0 ? 0.104 : 0.087),
      )
      if (finale)
        this.voice(output, 'brass', pitch(note - 12), time, lastBar ? 2.2 : eighth * 1.6, 0.061)
      if (flying && bar >= 24 && beat % 2 === 0)
        this.voice(output, 'celesta', pitch(note + 12), time, 0.3, 0.028)
    }

    if (beat === 0) {
      this.voice(output, 'strings', pitch(bass - 12), time, lastBar ? 2.16 : eighth * 5.88, soft * 0.093)
      this.voice(output, 'pluck', pitch(bass), time, eighth * 2.9, soft * 0.099)
      for (const harmony of chord) {
        this.voice(
          output,
          'strings',
          pitch(harmony - 12),
          time,
          lastBar ? 2.2 : eighth * 5.95,
          soft * 0.031,
        )
      }
      if (finale && (bar % 2 === 0 || lastBar)) {
        this.voice(output, 'celesta', pitch(bass + 12), time, 1.48, 0.072)
        this.voice(output, 'celesta', pitch(bass + 19), time + 0.038, 1.18, 0.027)
      }
    }

    if (!lastBar && (beat === 2 || beat === 4)) {
      for (let i = 0; i < chord.length; i++) {
        this.voice(output, 'pluck', pitch(chord[i]), time + i * 0.014, eighth * 1.55, soft * 0.043)
      }
    }

    if (!lastBar && beat % 2 === 1) {
      this.voice(output, 'celesta', pitch(chord[(beat - 1) / 2] + 12), time, eighth * 1.1, soft * 0.032)
      if (flying)
        this.voice(output, 'celesta', 2417 + beat * 46, time + 0.013, 0.12, 0.009 + this.boost * 0.009)
    }
  }

  private voice(
    output: GainNode,
    timbre: Timbre,
    frequency: number,
    time: number,
    length: number,
    volume: number,
    slide?: number,
  ): void {
    const context = this.context!
    const oscillator = context.createOscillator()
    const wave = this.waves[timbre]
    if (wave) oscillator.setPeriodicWave(wave)
    else oscillator.type = timbre === 'triangle' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(frequency, time)
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(slide, time + length * 0.83)

    const envelope = context.createGain()
    const legato = timbre === 'strings' || timbre === 'brass'
    const attack = legato ? Math.min(0.13, length * 0.23) : 0.009
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(volume, time + attack)
    envelope.gain.exponentialRampToValueAtTime(volume * (legato ? 0.68 : 0.19), time + length * 0.58)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length)
    oscillator.connect(envelope)
    envelope.connect(output)
    oscillator.onended = () => {
      oscillator.disconnect()
      envelope.disconnect()
    }
    oscillator.start(time)
    oscillator.stop(time + length + 0.012)
  }
}
