import { breastplate, bounces } from './clatter'
import { recordings, type ClipName } from './samples'
import { omens, voicing, type Footing, type Layer } from './voicing'

// 録音を鳴らし、読み込みが済むまでは合成音で代替する。
// 合成に使う乱数列は音源バッファに閉じ、ゲームの抽選は進めない。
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

// 風と雨の地音。中央の風圧に左右で違うざわめきと細かな飛沫を混ぜる。
// 一度だけ作り、晴天と軒下ではフィルターで高い雨粒を隠す。
export function weatherBed(ctx: BaseAudioContext) {
  const rate = 24000
  const bed = ctx.createBuffer(2, Math.round(rate * 7.31), rate)
  const left = bed.getChannelData(0),
    right = bed.getChannelData(1)
  let seed = 518
  function draw() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return seed / 2147483648
  }
  let swell = 1
  let target = 1
  for (let i = 0; i < bed.length; i++) {
    if (i % 4096 === 0) target = 0.79 + 0.12 * draw()
    swell += (target - swell) * 0.001
    const common = draw() * 0.65
    left[i] = swell * (common + 0.54 * draw())
    right[i] = swell * (common + 0.54 * draw())
  }
  // 跳ねる一粒は10〜35ms。高域の小さな塊を散らし、はっきりした落水の効果音とは分ける。
  for (let j = 0; j < 231; j++) {
    const length = Math.floor(rate * (0.021 + draw() * 0.012))
    const at = Math.floor((draw() + 1) * 0.5 * (bed.length - length))
    const channel = draw() < 0 ? left : right
    const level = 0.8 + draw() * 0.6
    const pitch = (2 * Math.PI * (1900 + draw() * 1120)) / rate
    for (let i = 0; i < length; i++) {
      const fade = 1 - i / length
      channel[at + i]! +=
        (draw() + 0.95 * Math.sin(i * pitch * (1 + (i / length) * 0.43))) * level * fade * fade
    }
  }
  const source = ctx.createBufferSource()
  source.buffer = bed
  source.loop = true
  return source
}

const fadeSeconds = 0.012
type Voice = {
  until: number
  stop: (fade?: boolean) => void
  turn?: (angle: number) => void
  interrupted?: () => boolean
}
type Effect = Voice & { priority: number; level: number }

// 鐘の倍音や鎖の複数の打音をまとめて一つと数える。描画の境界で発音枠を戻さない。
export class Voices {
  static readonly limit = 8
  private active: Effect[] = []
  clear() {
    for (const voice of this.active) voice.stop()
    this.active.length = 0
  }
  turn(now: number, angle: number) {
    for (const v of this.active) if (v.until > now) v.turn?.(angle)
  }
  prune(now: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const voice = this.active[i]!
      if (voice.until > now) {
        if (!voice.interrupted?.()) continue
        voice.stop(true)
        // 減衰中も八音に数え、新しい音に最初に枠を譲る。
        voice.until = Math.min(voice.until, now + fadeSeconds)
        voice.priority = -Infinity
        delete voice.interrupted
        delete voice.turn
        continue
      }
      this.active.splice(i, 1)
    }
  }
  play(now: number, priority: number, level: number, start: () => Voice | undefined) {
    this.prune(now)
    const active = this.active
    if (active.length >= Voices.limit) {
      let weakest = active[0]!
      for (const v of active)
        if (
          v.priority < weakest.priority ||
          (v.priority === weakest.priority && v.level < weakest.level)
        )
          weakest = v
      if (priority < weakest.priority || (priority === weakest.priority && level <= weakest.level))
        return
      weakest.stop()
      active.splice(active.indexOf(weakest), 1)
    }
    const voice = start()
    if (voice) active.push({ ...voice, priority, level })
  }
}

// 音だけに使う乱数。シミュレーションの抽選とは独立させる。
let fate = 0x2c1b
function chance() {
  fate = (Math.imul(fate, 1664525) + 1013904223) >>> 0
  return fate / 4294967296
}
const recent = new Map<ClipName, number>()
// 直前と同じ録音を続けて使わない。
function pick(name: ClipName, takes: AudioBuffer[]) {
  let i = Math.floor(chance() * takes.length)
  if (i === recent.get(name)) i = (i + 1) % takes.length
  recent.set(name, i)
  return takes[i]!
}

export function playEffect(
  ctx: BaseAudioContext,
  output: AudioNode,
  name: string,
  pan: number,
  level: number,
  surface: Footing = 'earth',
  impact = 0,
  muffled = false,
  // 個体ごとの声の高さ
  timbre = 1,
): (Voice & { pan: AudioParam }) | undefined {
  if (level <= 0) return undefined
  const at = ctx.currentTime
  const sources: AudioScheduledSourceNode[] = []
  let until = at
  const side = ctx.createStereoPanner()
  side.pan.value = pan
  const bank = recordings()
  let destination = output
  if (muffled) {
    // 閉じた戸や壁を回った音は高域が落ちる。半径と音量の距離減衰は共有の音路判定に任せる。
    // 録音は高域の割合が大きいので、急な傾きで切る。
    for (let i = 0; i < (bank ? 2 : 1); i++) {
      const panel = ctx.createBiquadFilter()
      panel.type = 'lowpass'
      panel.frequency.value = bank ? 1200 : 1600
      panel.Q.value = -3
      panel.connect(destination)
      destination = panel
    }
  }
  const layers = bank && voicing(name, surface, impact)
  if (layers) {
    // 遠い音ほど高域が落ちる。予告は離れていても方向が分かる高さまで残す。
    const air = ctx.createBiquadFilter()
    air.type = 'lowpass'
    air.frequency.value = Math.min(
      ctx.sampleRate / 2,
      (omens[name] ? 5200 : 2600) + 15000 * level * level,
    )
    air.connect(destination)
    destination = air
  }
  side.connect(destination)
  // 予告は毎回同じ音だと分かるように、揺らぎを小さくする。
  // 鐘と鈴は、同じ物を打つ限り音高が変わらない。
  const sway = omens[name] ? 0.015 : /[鐘鈴]/.test(name) ? 0 : 0.05
  const drift = timbre * (1 + (chance() * 2 - 1) * sway)
  // 予告は環境音と打撃より前に出す。
  const loud =
    level * (omens[name] ? 1.3 : 1) * 10 ** (((chance() * 2 - 1) * (omens[name] ? 0.5 : 1.5)) / 20)
  function strike(layer: Layer, takes: AudioBuffer[]) {
    const source = ctx.createBufferSource()
    source.buffer = layer.only === undefined ? pick(layer.clip, takes) : takes[layer.only]!
    const rate = (layer.rate ?? 1) * drift
    source.playbackRate.value = rate
    let signal: AudioNode = source
    for (const [type, frequency] of [
      ['lowpass', layer.low],
      ['highpass', layer.high],
    ] as const) {
      if (!frequency) continue
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = frequency
      signal.connect(filter)
      signal = filter
    }
    const gain = ctx.createGain()
    const start = at + (layer.at ?? 0)
    const natural = source.buffer.duration / rate
    const length = Math.min(natural, layer.length ?? natural)
    const amplitude = layer.gain * loud
    const attack = Math.min(layer.attack ?? 0, length / 2)
    if (attack) {
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(amplitude, start + attack)
    } else gain.gain.setValueAtTime(amplitude, start)
    if (length < natural) {
      gain.gain.setValueAtTime(amplitude, start + Math.max(attack, length * 0.7))
      gain.gain.linearRampToValueAtTime(0, start + length)
    }
    signal.connect(gain).connect(side)
    source.start(start)
    source.stop(start + length)
    sources.push(source)
    until = Math.max(until, start + length)
  }
  let noiseOffset = (at * 31) % 2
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
    // 息や羽音は立ち上がりの後も風圧が続く。短い打音は早く減衰させる。
    if (attack >= 0.05) {
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.00001, amplitude * level * 0.063),
        end - 0.028,
      )
      gain.gain.linearRampToValueAtTime(0, end)
    } else gain.gain.exponentialRampToValueAtTime(0.00001, end)
    signal.connect(gain).connect(side)
    if (source instanceof AudioBufferSourceNode) {
      source.start(start, noiseOffset)
      noiseOffset = (noiseOffset + 0.317) % 2
    } else source.start(start)
    source.stop(end)
    sources.push(source)
    until = Math.max(until, end)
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
  // 革の震えと喉の震え。ゆらぎを音源だけに掛け、周囲の音の高さは変えない。
  function rasp(
    hz: number,
    to: number,
    duration: number,
    amplitude: number,
    delay: number,
    rate: number,
  ) {
    const voice = ctx.createOscillator()
    voice.type = 'triangle'
    voice.frequency.setValueAtTime(hz, at + delay)
    voice.frequency.exponentialRampToValueAtTime(to, at + delay + duration * 0.68)
    const tremor = ctx.createOscillator(),
      depth = ctx.createGain()
    tremor.frequency.setValueAtTime(rate, at + delay)
    tremor.frequency.linearRampToValueAtTime(rate * 0.78, at + delay + duration)
    depth.gain.value = hz * 0.23
    tremor.connect(depth).connect(voice.frequency)
    tremor.start(at + delay)
    tremor.stop(at + delay + duration)
    sources.push(tremor)
    envelope(voice, voice, delay, duration, amplitude, 0.064)
  }
  function throat(hz: number, formant: number, length: number, volume: number, delay = 0) {
    const voice = ctx.createOscillator(),
      mouth = ctx.createBiquadFilter()
    voice.type = 'sawtooth'
    voice.frequency.setValueAtTime(hz, at + delay)
    voice.frequency.exponentialRampToValueAtTime(hz * 1.33, at + delay + length * 0.27)
    voice.frequency.exponentialRampToValueAtTime(hz * 0.58, at + delay + length)
    mouth.type = 'bandpass'
    mouth.Q.value = 1.8
    mouth.frequency.setValueAtTime(formant, at + delay)
    mouth.frequency.exponentialRampToValueAtTime(formant * 0.52, at + delay + length)
    voice.connect(mouth)
    envelope(voice, mouth, delay, length, volume, 0.05)
  }
  function scrape(offset: number, scale = 1) {
    rub(3600 * scale, 1080 * scale, 0.26, 0.43, offset, 0.071)
    for (let j = 0; j < 2; j++) {
      const t = offset + j * 0.048
      tone((840 + j * 145) * scale, 767 * scale, 0.117, 0.084, t, 0.007, 'triangle')
      rub(1880, 510, 0.095, 0.39, t, 0.016)
    }
  }
  if (layers) for (const layer of layers) strike(layer, bank.clips[layer.clip])
  else if (name === '大きな羽音') {
    rub(495, 87, 0.63, 0.84, 0, 0.17)
    tone(72, 34, 0.47, 0.12, 0.071, 0.114)
    rub(1930, 720, 0.55, 0.24, 0.062, 0.096)
    rub(240, 1030, 0.47, 0.4, 0.41, 0.16)
  } else if (name === '翼をたたむ') {
    // 翼膜が張った低い二打から、急に狭くなる風切り音へ。
    rub(1730, 423, 0.34, 0.51, 0, 0.087)
    tone(168, 42, 0.45, 0.29, 0.035, 0.073)
    rasp(103, 54, 0.51, 0.13, 0.11, 34)
    rub(860, 132, 0.78, 0.83, 0.18, 0.11)
    tone(134, 37, 0.58, 0.25, 0.24, 0.075)
    rub(410, 3450, 1.03, 0.33, 0.46, 0.57)
    throat(255, 961, 0.59, 0.23, 0.33)
    rasp(340, 739, 0.87, 0.047, 0.47, 18)
  } else if (name === '重い着地') {
    knock(109)
    tone(97, 39, 0.91, 0.35, 0.017, 0.062)
    rub(540, 87, 1.15, 0.84, 0, 0.069)
    rub(1510, 630, 0.85, 0.31, 0.19, 0.13)
    knock(135, 0.23)
  } else if (name === '石像の寝息') {
    rub(340, 970, 0.68, 0.41, 0, 0.27)
    rub(1070, 210, 0.93, 0.42, 0.61, 0.21)
    rasp(184, 125, 0.57, 0.055, 0.76, 17)
  } else if (name === '翼を広げる') {
    // 石の関節が二度外れ、左右の爪から粉がこぼれる。滑空予告は0.9秒。
    scrape(0)
    scrape(0.21, 1.29)
    tone(510, 329, 0.34, 0.13, 0.22, 0.011, 'triangle')
    rub(980, 3650, 0.51, 0.31, 0.31, 0.18)
    rub(1620, 230, 0.43, 0.61, 0.43, 0.078)
  } else if (name === '石畳に着地') {
    knock(260)
    knock(198, 0.091)
    scrape(0.13, 0.8)
    rub(2450, 920, 0.46, 0.38, 0.24, 0.069)
  } else if (name === '爪が石を掻く') {
    for (const t of [0, 0.36, 0.85, 1.23, 1.68]) {
      rub(2920, 821, 0.23, 0.47, t, 0.06)
      tone(1245 - 217 * t, 900, 0.112, 0.087, t + 0.02, 0.007, 'triangle')
    }
  } else if (name === '戸を叩く' || name === '木を叩く' || name === '木への着弾') {
    // 木口の乾いた音と板の低い共鳴。刺さった軸は短く震える。
    const shaft = name === '木への着弾'
    rub(shaft ? 3400 : 1870, 530, 0.096, 0.48, 0, 0.001)
    tone(shaft ? 277 : 152, shaft ? 234 : 119, 0.236, 0.22)
    tone(shaft ? 540 : 307, shaft ? 517 : 276, 0.16, 0.109, 0.004)
    if (shaft) {
      rub(1770, 446, 0.17, 0.32, 0.016)
      rasp(138, 98, 0.286, 0.048, 0.014, 34)
    } else {
      rub(438, 119, 0.28, 0.52, 0.01)
      rub(824, 340, 0.177, 0.253, 0.052)
    }
  } else if (name === '土への着弾') {
    // 土に沈む短い低音。後から軸が一度しなり、砂が落ちる。
    rub(1180, 184, 0.118, 0.62, 0, 0.001)
    tone(172, 61, 0.156, 0.205)
    rub(2630, 575, 0.127, 0.25, 0.006, 0.008)
    rasp(137, 94, 0.181, 0.044, 0.015, 35)
    rub(1970, 836, 0.141, 0.121, 0.041, 0.032)
  } else if (name === '板が割れる') {
    // 木目に沿う亀裂、そのあとに別々の板が落ちる。
    rub(1600, 420, 0.17, 0.68, 0, 0.002)
    for (const t of [0.014, 0.038, 0.086, 0.15]) rub(4170, 1050, 0.167, 0.41, t, 0.002)
    knock(156, 0.112)
    tone(242, 115, 0.176, 0.144, 0.234)
    rub(650, 145, 0.389, 0.56, 0.226, 0.082)
  } else if (name === '石への着弾' || name === '石肌が欠ける') {
    // 石の縁に当たる硬い一打と、欠片の不規則な跳ね返り。
    const split = name === '石肌が欠ける'
    rub(4730, 1930, 0.12, 0.56, 0, 0.001)
    tone(1050, 940, 0.077, 0.127)
    rub(1290, 590, 0.158, 0.45, 0.005)
    if (split) rub(2280, 750, 0.39, 0.42, 0.018, 0.082)
    for (const t of split ? [0.046, 0.127, 0.19, 0.258] : [0.082, 0.141]) {
      rub(3920, 2470, 0.082, 0.27 - t * 0.48, t, 0.002)
      tone(886 + 2480 * t, 900 + 2370 * t, 0.064, 0.05, t)
    }
  } else if (
    name === '甲冑が鳴る' ||
    name === '甲冑が崩れる' ||
    name === '鉄への着弾' ||
    name === '攻撃を受ける'
  ) {
    // 金属板の非整数倍の響き。黒騎士が振りかぶる長い三打とは分ける。
    const armour = name === '甲冑が鳴る' || name === '甲冑が崩れる'
    const scale = armour ? 0.72 : name === '鉄への着弾' ? 1.26 : 1
    rub(4750, 1400, 0.136, 0.48, 0, 0.001)
    rub(2570, 5560, 0.174, 0.246, 0.014, 0.013)
    tone(1243 * scale, 1238 * scale, 0.18, 0.076, 0.003)
    tone(742 * scale, 727 * scale, 0.345, 0.108)
    tone(1841 * scale, 1814 * scale, 0.47, 0.086, 0.001)
    tone(2680 * scale, 2667 * scale, 0.242, 0.082, 0.002)
    if (armour) {
      rub(2160, 575, 0.23, 0.48, 0.026)
      tone(916, 908, 0.21, 0.081, 0.071)
    } else if (name === '攻撃を受ける') knock(159, 0.013)
    if (name === '甲冑が崩れる') {
      // 肩の留め具が外れ、胸甲が石を打つ。空の兜だけ短く二度跳ね返る。
      rub(3480, 1550, 0.25, 0.25, 0.145, 0.027)
      tone(2176, 2150, 0.22, 0.047, 0.188)
      rub(2010, 372, 0.28, 0.45, breastplate, 0.002)
      tone(126, 68, 0.31, 0.25, breastplate)
      tone(376, 362, 0.34, 0.15, breastplate + 0.003)
      tone(977, 959, 0.29, 0.09, breastplate + 0.013)
      for (const [i, when] of bounces.entries()) {
        const k = 0.59 ** i
        rub(3860, 786, 0.173, 0.41 * k, when, 0.001)
        tone(568, 559, 0.44, 0.157 * k, when)
        tone(1470, 1463, 0.5, 0.114 * k, when + 0.002)
        tone(2399, 2368, 0.23, 0.072 * k, when + 0.004)
      }
      rub(970, 199, 0.39, 0.092, bounces[2] + 0.008, 0.067)
    }
  } else if (name === '肉を打つ' || name === '負傷') {
    // 布がこすれる短い音と低く沈む打音。自分が負傷したときは息が漏れる。
    rub(1100, 177, 0.15, 0.5, 0, 0.002)
    tone(173, 57, 0.218, 0.29, 0.003)
    rub(3280, 870, 0.17, 0.24, 0.017)
    rub(816, 180, 0.171, 0.39, 0.022)
    if (name === '負傷') {
      rub(1660, 571, 0.31, 0.3, 0.014, 0.058)
      rasp(125, 55, 0.212, 0.125, 0.006, 33)
    }
  } else if (name === '石に大槌が弾かれる') {
    knock(312)
    tone(1480, 1460, 0.57, 0.11)
    tone(2570, 2490, 0.26, 0.088)
  } else if (name === '石壁にひびが走る' || name === '石を積む') {
    knock(126)
    rub(3320, 310, 0.41, 0.51, 0.021)
    for (const delay of [0.068, 0.121, 0.236]) rub(4620, 1230, 0.11, 0.44, delay)
    if (name === '石を積む') knock(225, 0.41)
  } else if (name === '石が擦れる') {
    scrape(0, 0.67)
    rub(930, 2590, 0.34, 0.49, 0.16, 0.11)
  } else if (name === '石が崩れる') {
    knock(94)
    rub(1400, 170, 0.84, 0.74, 0.01)
    for (const t of [0.093, 0.161, 0.346, 0.49, 0.59]) {
      tone(320 + t * 295, 255 + t * 328, 0.13, 0.1 - t * 0.11, t, 0.006, 'triangle')
      rub(4670, 630, 0.145, 0.62 - t * 0.64, t)
    }
  } else if (name === '石が落ちる') {
    for (const t of [0, 0.33, 0.52, 0.63]) {
      tone(295 + t * 251, 267 + t * 242, 0.172, 0.16 - t * 0.17, t, 0.009, 'triangle')
      rub(2940, 430, 0.22, 0.62 - t * 0.49, t)
    }
  } else if (name === '窓の外の息') {
    rub(970, 363, 0.59, 0.8, 0, 0.13)
    rub(540, 740, 0.48, 0.69, 0.34, 0.15)
    rub(2400, 890, 0.56, 0.41, 0.63, 0.1)
    rasp(147, 64, 0.57, 0.064, 0.57, 22)
  } else if (name === '掛け金が鳴る' || name === '掛け金が外れる') {
    const delay = name === '掛け金が鳴る' ? 0.19 : 0.089
    for (const t of [0, delay]) {
      tone(1430, 1320, 0.23, 0.138, t)
      tone(836, 852, 0.4, 0.113, t)
      rub(3176, 1012, 0.134, 0.4, t)
    }
    if (name.endsWith('外れる')) knock(144, 0.18)
  } else if (name === '吠え声') {
    throat(176, 896, 0.198, 1.08)
    throat(153, 524, 0.254, 0.91, 0.031)
    rasp(175, 88, 0.261, 0.234, 0.018, 55)
    rub(1810, 390, 0.255, 0.41, 0, 0.037)
    rub(910, 277, 0.28, 0.224, 0.193, 0.07)
  } else if (name === '唸り声') {
    throat(51, 324, 0.47, 0.72)
    throat(64, 413, 0.34, 0.57, 0.18)
    rasp(86, 125, 0.49, 0.12, 0, 31)
    rasp(138, 72, 0.38, 0.18, 0.22, 29)
    rub(380, 692, 0.49, 0.76, 0.05, 0.17)
    rub(2190, 980, 0.39, 0.33, 0.13, 0.11)
  } else if (name === '棒が地面を叩く') {
    for (const t of [0, 0.68]) {
      knock(154, t)
      tone(85, 38, 0.64, 0.25, t + 0.012, 0.05)
      rub(410, 150, 0.51, 0.69, t, 0.072)
    }
  } else if (name === '棒を振り上げる') {
    throat(65, 231, 0.64, 0.68)
    rasp(72, 147, 0.72, 0.18, 0, 28)
    rub(270, 1520, 0.74, 0.63, 0.22, 0.32)
  } else if (name === '頭が持ち上がる' || name === '牙を剥く') {
    const stare = name.startsWith('頭')
    rub(1750, 4560, stare ? 0.76 : 0.32, 0.49, 0, stare ? 0.38 : 0.075)
    if (stare) {
      for (let j = 0; j < 6; j++) rub(3600, 1950, 0.088, 0.54, j * 0.075)
    } else {
      tone(880, 525, 0.16, 0.16, 0.092)
      rub(4400, 1150, 0.24, 0.5, 0.18, 0.071)
    }
  } else if (name === '縄が張る') {
    rub(1110, 3340, 0.54, 0.48, 0.02, 0.22)
    rasp(176, 544, 0.62, 0.14, 0.097, 21)
    tone(310, 171, 0.27, 0.13, 0.58, 0.012, 'triangle')
  } else if (name === '水草が揺れる') {
    rub(2970, 1550, 0.61, 0.33, 0, 0.17)
    rub(712, 342, 0.82, 0.65, 0.096, 0.23)
    throat(91, 411, 0.37, 0.51, 0.18)
    rasp(126, 72, 0.61, 0.14, 0.19, 27)
    for (let i = 0; i < 4; i++) tone(214 + i * 130, 621 + i * 230, 0.12, 0.097, 0.24 + i * 0.093)
  } else if (name === '籠が軋む') {
    rasp(135, 239, 0.89, 0.19, 0, 18)
    rub(870, 270, 0.94, 0.62, 0.08, 0.19)
    for (let j = 0; j < 5; j++)
      tone(386 + j * 61, 329 + j * 62, 0.15, 0.118, j * 0.11 + 0.24, 0.007, 'triangle')
  } else if (name === '背を縮める' || name === '歯軋り') {
    const leap = name.startsWith('背')
    rasp(leap ? 213 : 478, leap ? 467 : 306, leap ? 0.61 : 0.37, 0.125, 0, 45)
    for (let j = 0; j < 4; j++) rub(4100, 1150, 0.153, 0.51, j * (leap ? 0.14 : 0.072), 0.015)
  } else if (name === '骨を噛む' || name === '魚を噛む') {
    for (const t of [0, 0.14, 0.22, 0.43]) {
      rub(3240, 620, 0.126, 0.52, t, 0.015)
      tone(440, 426, 0.11, 0.063, t, 0.008, 'triangle')
    }
    if (name.startsWith('魚')) rub(520, 1670, 0.39, 0.45, 0.2, 0.06)
  } else if (name === '息を吸う' || name === '荒い息') {
    const inhale = name.startsWith('息')
    rub(inhale ? 480 : 1650, inhale ? 2620 : 490, 0.54, 0.63, 0, inhale ? 0.38 : 0.068)
    rub(3300, 1970, 0.37, 0.29, inhale ? 0.13 : 0.015, 0.14)
  } else if (/鐘|鈴/.test(name)) {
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
  } else if (name === '首輪の音') {
    // 蹴った土に遅れて革帯の小さな輪が触れる。身を沈める予告の三打より薄く短く。
    const hard = surface === 'stone' || surface === 'wood'
    rub(hard ? 2860 : 1520, 390, 0.129, 0.315)
    tone(137 + impact * 17, 84, 0.099, 0.085)
    const delay = 0.029 + 0.015 * impact
    const ring = 1631 + impact * 69
    rub(5281, 1935, 0.093, 0.244, delay)
    tone(ring, ring * 0.995, 0.159, 0.046, delay)
    tone(3670 + impact * 73, 3641, 0.091, 0.034, delay)
    if (impact > -0.28) {
      const tap = delay + 0.042 + impact * 0.021
      rub(3100, 1131, 0.085, 0.15, tap)
      tone(2200, 2174, 0.08, 0.034, tap)
    }
  } else if (name === '蹄の音') {
    // 石に返る鉄蹄の縁と胴。突進の予告で地面を掻く音より短く軽い。
    const hard = surface === 'stone' || surface === 'wood'
    const root = 218 + impact * 21
    tone(root, root * 0.74, 0.17, 0.145)
    tone(488 + impact * 39, 413, 0.1, 0.085, 0.018)
    rub(hard ? 3500 : 1380, 426, 0.124, 0.4)
    rub(2130, 720, 0.093, 0.23, 0.036 + 0.01 * impact)
    if (hard) tone(1492, 1471, 0.179, 0.052, 0.025)
    // 轡が遅れて揺れる。規則的な攻撃予告の二打と違い、毎歩は鳴らさない。
    if (impact > 0.25) {
      tone(1597, 1581, 0.173, 0.066, 0.078)
      tone(2773, 2751, 0.135, 0.046, 0.082)
    }
  } else if (name === '足を引きずる' || name === '具足の音' || name === '駆け足') {
    const fast = name === '駆け足'
    const hard = surface === 'stone' || surface === 'wood'
    const heel = (surface === 'wood' ? 167 : 114) + impact * 19
    tone(heel, heel * 0.67, 0.197, 0.135)
    rub(hard ? 3100 : 1130, 353, 0.125, 0.39)
    if (!fast)
      rub(490, 1710 + impact * 610, 0.28 + 0.06 * impact, 0.28, 0.061 + 0.029 * impact, 0.081)
    if (name === '具足の音') tone(1160 + impact * 52, 1070, 0.154, 0.054, 0.068)
  } else if (name === '水音') {
    // 浅瀬で踵が沈んだ後、爪先の水が散る。飲む音や投石の気泡と分ける。
    tone(111 + 21 * impact, 49, 0.167, 0.122)
    rub(872 + 165 * impact, 243, 0.206, 0.56, 0, 0.027)
    rub(3420 + 630 * impact, 815, 0.192, 0.225, 0.013, 0.034)
    rub(560, 2690 + 740 * impact, 0.187, 0.32, 0.092 + 0.034 * impact, 0.06)
    rub(3250, 983, 0.104, 0.149, 0.178 + 0.042 * impact, 0.018)
    tone(426 + 120 * impact, 752, 0.048, 0.038, 0.113)
  } else if (name === '足音') {
    // 踵から爪先へ重心が移る。板だけ胴鳴りを残し、ぬかるみは蹴り出しに泥が離れる。
    if (surface === 'wood') {
      tone(151 + 9 * impact, 146 + 6 * impact, 0.235, 0.08)
      tone(312, 303, 0.13, 0.041, 0.003, 0.002, 'triangle')
      rub(1820, 334, 0.116, 0.31)
      rub(708, 1023, 0.167, 0.22, 0.064 + 0.018 * impact, 0.04)
    } else if (surface === 'stone') {
      tone(191 + 24 * impact, 76, 0.093, 0.074)
      rub(3250, 590, 0.092, 0.43)
      rub(4190, 856, 0.106, 0.21, 0.066 + 0.018 * impact)
    } else {
      tone(134 + 21 * impact, 55 + 5 * impact, 0.18, 0.095)
      rub(540, 220, 0.22, 0.32)
      if (surface === 'mud') {
        rub(2400, 360, 0.172, 0.28, 0.012, 0.039)
        rub(350, 1520, 0.155, 0.31, 0.093 + 0.018 * impact, 0.041)
        tone(291 + 50 * impact, 503 + 77 * impact, 0.053, 0.036, 0.143)
      } else rub(2400, 700, 0.18, 0.11, 0.04 + 0.014 * impact)
    }
  } else if (name === '櫂の音') {
    // 入水、船縁の木の軋み、引き波、櫂板から落ちる滴。
    rub(2890, 540, 0.235, 0.45, 0, 0.022)
    tone(162, 123, 0.136, 0.092, 0.016)
    rasp(277, 163, 0.205, 0.05, 0.055, 26)
    rub(760, 259, 0.432, 0.68, 0.028, 0.134)
    rub(2380, 3810, 0.183, 0.24, 0.264, 0.047)
    tone(422, 769, 0.056, 0.046, 0.358)
    tone(761, 1160, 0.045, 0.031, 0.422)
  } else if (name === '製材台') {
    // 鋸は2秒に3往復。下ろす側だけ歯が材に食い込む。
    for (let i = 0; i < 3; i++) {
      const t = (i * 2) / 3
      rub(3900, 1070, 0.309, 0.46, t, 0.085)
      rasp(158, 103, 0.229, 0.09, t + 0.013, 49)
      tone(259, 122, 0.132, 0.14, t + 0.272)
      rub(680, 2380, 0.225, 0.22, t + 0.35, 0.071)
    }
  } else if (name === '水車') {
    // 16枚の羽板。板が沈む低い音の間から水がこぼれる。
    rub(1210, 462, 1.91, 0.21, 0, 0.26)
    for (let i = 0; i < 5; i++) {
      const t = (i * 2) / 5
      tone(117 + (i % 2) * 22, 56, 0.25, 0.154, t, 0.014)
      rub(712, 292, 0.321, 0.46, t, 0.063)
      rub(2842, 1253, 0.234, 0.17, t + 0.111, 0.067)
    }
  } else if (name === '織機') {
    for (const t of [0, Math.PI / 8]) {
      rub(1710, 4100, 0.23, 0.21, t, 0.069)
      knock(t === 0 ? 367 : 428, t + 0.194)
      tone(274, 205, 0.097, 0.19, t + 0.237)
    }
  } else if (name === '水門') {
    knock(159)
    knock(103, 0.143)
    rub(382, 905, 1.71, 0.63, 0.112, 0.38)
    rub(2920, 1200, 1.42, 0.29, 0.24, 0.32)
  } else if (name === '閂') {
    rub(911, 318, 0.227, 0.35, 0, 0.065)
    knock(148, 0.203)
    tone(1382, 1283, 0.301, 0.094, 0.216)
    knock(256, 0.29)
  } else if (name === '滑車') {
    for (const t of [0, 0.277, 0.573]) {
      rasp(487, 624, 0.21, 0.061, t, 29)
      tone(995, 990, 0.134, 0.073, t + 0.127)
      knock(193, t + 0.151)
    }
  } else if (name === '石の着水音') {
    // 水面を抜ける小さな泡と、遅れて落ちる雫。
    rub(4210, 1340, 0.085, 0.45, 0, 0.003)
    tone(375, 915, 0.12, 0.18, 0.008, 0.006)
    rub(1270, 410, 0.17, 0.39, 0.008, 0.016)
    tone(700, 1587, 0.065, 0.058, 0.105)
    rub(2810, 1480, 0.13, 0.23, 0.068, 0.052)
    tone(804, 1380, 0.058, 0.024, 0.198)
    rub(4210, 1710, 0.099, 0.14, 0.161, 0.058)
  } else if (name === '棒で水を打つ') {
    // 木の鳴りに続いて、横に広がる短い飛沫。
    tone(222, 169, 0.162, 0.21)
    tone(511, 443, 0.102, 0.098, 0.002)
    rub(1934, 530, 0.121, 0.53, 0, 0.001)
    rub(600, 240, 0.312, 0.58, 0.015, 0.053)
    rub(1860, 2960, 0.32, 0.235, 0.04, 0.093)
    tone(413, 716, 0.115, 0.129, 0.071)
    tone(711, 1367, 0.1, 0.069, 0.196)
    rub(2630, 982, 0.216, 0.139, 0.231, 0.083)
  } else if (name === '水しぶき') {
    // 足を取られる勢いから、衣を引く尾を残す。
    rub(2470, 447, 0.28, 0.57, 0, 0.022)
    rub(532, 184, 0.29, 0.68, 0.022, 0.07)
    rub(972, 2040, 0.46, 0.398, 0.075, 0.13)
    rub(3820, 1200, 0.35, 0.21, 0.26, 0.078)
    tone(305, 586, 0.093, 0.14, 0.102)
    tone(541, 1375, 0.12, 0.117, 0.136)
    tone(242, 646, 0.094, 0.103, 0.375)
    tone(473, 811, 0.076, 0.102, 0.303)
  } else if (name === '着水音') {
    // 水馬。前脚から後脚へ沈み、押し出した水が戻る。
    for (const t of [0, 0.145]) {
      tone(t === 0 ? 164 : 110, 69, 0.28, 0.236, t, 0.018)
      rub(560, 144, 0.34, 0.72, t + 0.01, 0.063)
      tone(t === 0 ? 271 : 421, 915, 0.157, 0.163, t + 0.071, 0.012)
    }
    rub(1670, 490, 0.62, 0.47, 0.011, 0.096)
    rub(3200, 410, 0.59, 0.308, 0.24, 0.111)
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
  } else if (/鎖|鉄輪|甲冑|金槌/.test(name)) {
    const armour = name.includes('甲冑')
    const weight = armour ? 313 : name.includes('鉄輪') ? 1130 : 710
    if (armour) {
      scrape(0.12, 0.59)
      rub(723, 116, 0.84, 0.61, 0.21, 0.1)
    } else if (name === '鎖を引く') {
      rub(2170, 734, 0.58, 0.34, 0, 0.24)
      knock(137, 0.43)
      knock(108, 0.89)
    } else if (name === '鎖の音') {
      tone(421, 405, 0.49, 0.21, 0.17)
      tone(620, 607, 0.45, 0.17, 0.23)
    }
    for (const offset of armour
      ? [0, 0.29, 0.52]
      : name === '鎖を引く'
        ? [0.07, 0.21, 0.33, 0.55, 0.79]
        : [0, 0.06, 0.16]) {
      rub(4000, 1450, 0.21, 0.32, offset)
      tone(weight, weight * 1.03, 0.31, 0.12, offset)
      tone(weight * 2.61, weight * 2.56, 0.25, 0.07, offset)
    }
  } else if (name === '呻き声') {
    throat(119, 448, 0.77, 0.58)
    rasp(115, 64, 0.86, 0.17, 0, 21)
    rub(435, 290, 0.62, 0.57, 0.034, 0.16)
  } else if (name === '肘が鳴る') {
    rub(620, 316, 0.39, 0.52, 0, 0.17)
    knock(280, 0.18)
    tone(740, 641, 0.097, 0.112, 0.238)
  } else if (/ふいご|振り/.test(name)) {
    const heavy = name.includes('ふいご')
    rub(heavy ? 320 : 995, heavy ? 86 : 230, heavy ? 1.4 : 0.55, 0.78, 0, heavy ? 0.3 : 0.085)
    rub(2600, 950, 0.41, 0.24, 0.06, 0.1)
  } else if (/放つ|投石|縄/.test(name)) {
    tone(440, 122, 0.37, 0.12, 0, 0.005, 'triangle')
    rub(3200, 240, 0.28, 0.56)
  } else if (/割れ|崩れ|落ちる|砕け|着地/.test(name)) {
    knock(93)
    rub(3300, 280, 0.92, 0.63, 0.01)
    for (let i = 0; i < 4; i++) tone(230 + i * 92, 55, 0.24, 0.13, i * 0.062)
  } else if (/戸|軋|掛け金|横木|肘/.test(name)) {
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
  return {
    until,
    pan: side.pan,
    stop(fade = false) {
      side.disconnect()
      const now = ctx.currentTime
      // 構えの中断時に唸り声が途切れてクリック音にならないよう、末尾だけを短く減衰させる。
      if (fade) {
        const tail = ctx.createGain()
        tail.gain.setValueAtTime(1, now)
        tail.gain.linearRampToValueAtTime(0, now + fadeSeconds)
        side.connect(tail).connect(destination)
      }
      for (const source of sources) source.stop(fade ? now + fadeSeconds : now)
    },
  }
}
