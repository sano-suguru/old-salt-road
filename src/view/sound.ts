// 聞こえる音だけを合成する。乱数列は音源バッファに閉じ、ゲームの抽選は進めない。
const beds = new WeakMap<BaseAudioContext, AudioBuffer>()
export function noise(ctx: BaseAudioContext) {
  let buffer = beds.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let random = 519
    for (let i = 0; i < data.length; i++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      data[i] = random / 2147483648 - 1
    }
    beds.set(ctx, buffer)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  return source
}

export function playEffect(
  ctx: BaseAudioContext,
  output: AudioNode,
  name: string,
  pan: number,
  level: number,
) {
  const at = ctx.currentTime
  const side = ctx.createStereoPanner()
  side.pan.value = pan
  side.connect(output)
  function envelope(
    source: AudioScheduledSourceNode,
    signal: AudioNode,
    delay: number,
    duration: number,
    amplitude: number,
    attack: number,
  ) {
    const gain = ctx.createGain()
    const start = at + delay
    const end = start + duration
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(amplitude * level, start + attack)
    gain.gain.exponentialRampToValueAtTime(0.00001, end)
    signal.connect(gain).connect(side)
    if (source instanceof AudioBufferSourceNode) source.start(start, (start * 31) % 2)
    else source.start(start)
    source.stop(end)
  }
  function tone(
    hz: number,
    to: number,
    duration: number,
    amplitude: number,
    delay = 0,
    attack = 0.003,
    type: OscillatorType = 'sine',
  ) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, at + delay)
    osc.frequency.exponentialRampToValueAtTime(to, at + delay + duration * 0.6)
    envelope(osc, osc, delay, duration, amplitude, attack)
  }
  function rub(
    hz: number,
    to: number,
    duration: number,
    amplitude: number,
    delay = 0,
    attack = 0.006,
  ) {
    const source = noise(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, at + delay)
    filter.frequency.exponentialRampToValueAtTime(to, at + delay + duration * 0.6)
    source.connect(filter)
    envelope(source, filter, delay, duration, amplitude, attack)
  }
  function knock(hz: number, t = 0) {
    tone(hz, hz * 0.46, 0.21, 0.34, t)
    rub(1700, 280, 0.14, 0.52, t)
  }
  if (/鐘|鈴/.test(name)) {
    const base = name.includes('鈴') ? 1120 : name.includes('小鐘') ? 522 : 219
    const length = base > 1000 ? 0.7 : base > 500 ? 2.1 : 3.8
    // 鐘の縁と胴の非整数倍音。近接する一対の周波数が余韻をうねらせる。
    for (const [ratio, volume, decay] of [
      [0.5, 0.11, 0.95],
      [1, 0.22, 1],
      [1.006, 0.09, 0.9],
      [1.19, 0.11, 0.82],
      [1.51, 0.08, 0.64],
      [2.04, 0.09, 0.48],
      [2.73, 0.04, 0.31],
      [4.15, 0.025, 0.2],
    ] as const) {
      const hz = ratio * base
      tone(hz, hz, length * decay, volume)
    }
    tone(base * 2.01, base * 2.01, length, 0.064, 0.15, 0.055)
    tone(base * 3.97, base * 3.97, length * 0.8, 0.036, 0.23, 0.08)
    rub(3800, 500, 0.13, 0.25)
  } else if (name === '足音') {
    tone(134, 55, 0.18, 0.095)
    rub(540, 220, 0.22, 0.32)
    rub(2400, 700, 0.18, 0.11, 0.04)
  } else if (/水|魚|飲/.test(name)) {
    rub(1300, 450, 0.55, 0.5, 0, 0.06)
    rub(3300, 1800, 0.88, 0.21, 0.11, 0.065)
    for (const [delay, pitch] of [
      [0, 440],
      [0.047, 630],
      [0.106, 521],
      [0.175, 820],
      [0.27, 419],
      [0.395, 567],
    ] as const) {
      tone(pitch, pitch * 2.2, 0.09, 0.104, delay)
    }
  } else if (/蹄/.test(name)) {
    knock(123)
    knock(180, 0.12)
    rub(850, 120, 0.72, 0.72, 0.22, 0.13)
  } else if (/鎖|鉄輪|甲冑|金槌|滑車|攻撃を受/.test(name)) {
    const weight = name.includes('甲冑') ? 320 : name.includes('鉄輪') ? 1130 : 710
    for (const offset of [0, 0.06, 0.16]) {
      rub(4000, 1450, 0.21, 0.32, offset)
      tone(weight, weight * 1.03, 0.31, 0.12, offset)
      tone(weight * 2.61, weight * 2.56, 0.25, 0.07, offset)
    }
  } else if (/呻|唸|吠|荒い息|牙|歯軋/.test(name)) {
    const base = name.includes('呻')
      ? 103
      : name.includes('唸')
        ? 71
        : name.includes('吠')
          ? 160
          : name.includes('息')
            ? 235
            : name.includes('牙')
              ? 350
              : 488
    const attack = name.includes('吠') ? 0.015 : 0.11
    tone(base, base * 0.53, 1.48, 0.23, 0, attack, 'triangle')
    tone(base * 1.044, base * 0.46, 1.07, 0.15, 0.02, attack, 'triangle')
    rub(base * 5, base * 2, 1.29, 0.65, 0, attack)
    tone(base * 2.01, base * 1.2, 0.85, 0.075, 0.12, attack, 'triangle')
  } else if (/翼|ふいご|石が擦|荒い|振り/.test(name)) {
    const heavy = name.includes('翼') || name.includes('ふいご')
    rub(heavy ? 320 : 995, heavy ? 86 : 230, heavy ? 1.4 : 0.55, 0.78, 0, heavy ? 0.3 : 0.085)
    rub(2600, 950, 0.41, 0.24, 0.06, 0.1)
  } else if (/放つ|投石|縄/.test(name)) {
    tone(440, 122, 0.37, 0.12, 0, 0.005, 'triangle')
    rub(3200, 240, 0.28, 0.56)
  } else if (/割れ|崩れ|落ちる|砕け|着地/.test(name)) {
    knock(93)
    rub(3300, 280, 0.92, 0.63, 0.01)
    for (let i = 0; i < 4; i++) tone(230 + i * 92, 55, 0.24, 0.13, i * 0.062)
  } else if (/戸|軋|掛け金|横木|閂|製材|肘/.test(name)) {
    if (name.includes('開ける')) {
      for (const [offset, hz] of [
        [0.03, 430],
        [0.128, 533],
        [0.164, 495],
        [0.214, 542],
        [0.26, 489],
      ] as const) {
        tone(hz, hz * 0.76, 0.21, 0.046, offset, 0.01, 'triangle')
      }
      knock(113, 0.397)
    }
    const creak = name.includes('軋')
    knock(creak ? 127 : 217, 0.1)
    tone(creak ? 126 : 323, creak ? 211 : 177, creak ? 0.84 : 0.38, 0.1, 0, 0.05, 'triangle')
    rub(460, 120, 0.52, 0.5, 0, 0.09)
  } else knock(156)
}
