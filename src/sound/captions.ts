import type { Cue, CueName } from './cue.ts'
import { danger, folk, heroes } from './recipes.ts'

// 音の字幕。正体は書かず、聞こえたとおりの音だけを示す。
// 空の文字列は、字幕にしない音（自分の動作と画面の音）。
export const sounds: Record<CueName, string> = {
  step: '足音',
  land: '重い着地の音',
  slip: '足を滑らせる音',
  mail: '鎧の鳴る音',
  cloth: '衣擦れの音',
  breath: '息づかい',
  gasp: '息を呑む音',
  hurt: 'うめき声',
  die: '途切れる声',
  fall: '倒れる音',
  crawl: '這う音',
  swim: '水をかく音',
  splash: '水しぶきの音',
  swing: '風を切る音',
  heave: '重い物を振り上げる音',
  draw: '弓を引き絞る音',
  loose: '弦の音',
  arrow: '矢の刺さる音',
  hit: '打つ音',
  block: '受け止める音',
  shove: '押し返す音',
  break: '折れる音',
  unsheathe: '刃を抜く音',
  door: '戸の開く音',
  doorShut: '戸の閉まる音',
  latch: '掛け金の音',
  locked: '鍵の掛かった戸の音',
  unlock: '鍵の開く音',
  pound: '戸を叩く音',
  splinter: '板の割れる音',
  crash: '崩れ落ちる音',
  creak: '軋む音',
  crack: 'ひびの走る音',
  nail: '釘を打つ音',
  saw: '木を挽く音',
  chop: '斧の音',
  dig: '土を掘る音',
  pick: 'つるはしの音',
  chest: '箱の開く音',
  cloths: '布を探る音',
  coins: '硬貨の音',
  paper: '紙の音',
  pot: '壺の割れる音',
  glass: 'ガラスの割れる音',
  vials: '小瓶の触れ合う音',
  cast: '板の上に物が落ちる音',
  chain: '鎖の音',
  tendon: '腱の切れる音',
  winch: '巻き上げ機の音',
  wheel: '水車の回る音',
  gate: '門の動く音',
  bridge: '跳ね橋の動く音',
  lift: '昇降機の音',
  oar: '櫂の音',
  cart: '荷車の音',
  bell: '小さな鐘の音',
  horn: '角笛の音',
  ignite: '火のつく音',
  douse: '火の消える音',
  fire: '火の燃える音',
  drip: '滴の落ちる音',
  pour: '注ぐ音',
  bubble: '泡立つ音',
  burst: '破裂する音',
  sizzle: '焼ける音',
  ember: '火のはぜる音',
  moan: 'うめき声',
  growl: '低い唸り声',
  shriek: '叫び声',
  sniff: '匂いを嗅ぐ音',
  chitter: '細かく鳴く声',
  buzz: '羽虫の音',
  gurgle: '喉の鳴る音',
  whinny: 'いななき',
  howl: '遠吠え',
  bark: '吠え声',
  caw: 'しわがれた鳥の声',
  roar: '咆哮',
  whisper: 'ささやき声',
  call: '呼び声',
  sob: 'すすり泣く声',
  laugh: '笑い声',
  chew: '噛む音',
  wing: '羽音',
  drag: '重い物を引きずる音',
  slither: '這いずる音',
  grind: '石の擦れる音',
  mutter: 'つぶやく声',
  hush: '息が止まる',
  heartbeat: '地の底の鼓動',
  stake: '楔を打つ音',
  quake: '地鳴り',
  toll: '鐘の音',
  collapse: '崩れる音',
  fingers: '岩の動く音',
  gaze: '光の唸り',
  awaken: '地を震わせる声',
  thunder: '雷鳴',
  open: '',
  close: '',
  pickUp: '',
  putDown: '',
  equip: '',
  write: '',
  deny: '',
  choose: '',
}

type Said = Partial<Record<CueName, string>>
// 聞き分けられる違いだけを、言葉でも分ける。
const voiced: Record<string, Said> = {
  walker: {
    step: '引きずる足音',
    growl: '喉の奥の唸り声',
    breath: 'かすれた息',
    mutter: '低く続くうめき声',
  },
  runner: {
    step: '乱れた駆け足',
    moan: '荒い息',
    growl: '首の骨の鳴る音',
    breath: '荒い息',
    shriek: '裂けた叫び声',
  },
  crawler: {
    step: '床を引っ掻いて這う音',
    crawl: '床を引っ掻いて這う音',
    moan: '低い所のかすれた息',
  },
  bloated: {
    step: '水の揺れる重い足音',
    moan: '泡の混じるうめき声',
    growl: '泡の混じる唸り声',
    burst: '肉の破裂する音',
  },
  armored: { step: '鎧の足音', moan: '兜にこもる息', growl: '兜にこもる唸り声' },
  deserter: { growl: '短い掛け声', winch: '石弓を巻く音', loose: '石弓の弦の音' },
  paired: { step: '二人分の足音', moan: '重なる二つのうめき声', growl: '重なる二つの唸り声' },
  headless: {
    moan: '管を抜けるような息',
    growl: '管を抜けるような荒い息',
    whisper: '低い所のささやき声',
  },
  ghoul: {
    growl: '歯を鳴らす唸り声',
    chew: '骨を噛む音',
    howl: '仲間を呼ぶ笑い声',
    shriek: '甲高い笑い声',
  },
  drowned: { step: '濡れた足音', moan: '水の混じるうめき声', growl: '水を吐く唸り声' },
  dog: { growl: '犬の唸り声', howl: '犬の遠吠え', bark: '犬の吠える声' },
  hound: { step: '獣の駆ける足音', growl: '犬の唸り声', moan: '犬の荒い息', breath: '犬の荒い息' },
  wolf: { step: '重い獣の足音', growl: '獣の低い唸り声', moan: '獣の喉の音', breath: '獣の息' },
  charger: {
    step: '重い蹄の音',
    whinny: 'こもったいななき',
    sniff: '蹄で地面を掻く音',
    growl: 'こもったいななき',
  },
  stag: {
    step: '蹄の音',
    roar: '鹿の太い鳴き声',
    growl: '鹿の太い鳴き声',
    sniff: '蹄で地面を掻く音',
  },
  kelpie: { step: '濡れた蹄の音', whinny: '馬のいななき', growl: '水の混じる馬の叫び' },
  harpy: {
    shriek: '人に似た叫び声',
    caw: '人に似た鳥の声',
    laugh: '鳥の笑い声',
    wing: '大きな鳥の羽音',
  },
  wyvern: {
    shriek: '空を裂く叫び声',
    wing: '巨大な羽音',
    swing: '急降下する風の音',
    moan: '喉を鳴らす低い音',
    step: '爪の重い足音',
  },
  gargoyle: {
    step: '石の足音',
    growl: '石の擦れる唸り声',
    land: '石の落ちてくる音',
    moan: '石の擦れる音',
    wing: '石の羽音',
  },
  troll: { step: '地面に響く足音', growl: '太い唸り声', moan: '太い喉の音' },
  basilisk: {
    step: '鱗を引きずる足音',
    growl: '息を吸う鋭い音',
    roar: '石に変える息の音',
    slither: '鱗の擦れる音',
    grind: '石に変わる音',
  },
  bearer: { step: '籠の軋む重い足音', moan: '長く低い呼び声', mutter: '籠の中のうめき声' },
  bowel: { step: '床の下を這う音', slither: '床の下を這う音', growl: '底から響く声' },
  leech: {
    step: '小さな虫の這う音',
    chitter: '小さな虫の群れの音',
    moan: '小さな虫の群れの音',
    slither: '濡れた虫の這う音',
  },
  flies: {
    step: '羽虫の群れ',
    moan: '羽虫の群れ',
    buzz: '羽虫の群れ',
    wing: '羽虫の群れが飛び立つ音',
  },
  wisp: {
    whisper: '細く高い響き',
    growl: '火の膨らむ音',
    swing: '火の噴き出す音',
    die: '火の消える音',
  },
  rat: { step: '小さな爪の足音', chitter: '鼠の鳴き声', chew: '小さくかじる音' },
  hand: { step: '指で床を叩く音', crawl: '指で床を叩く音', chitter: '指の骨の鳴る音' },
  oswald: {
    step: '重い荷の軋む足音',
    creak: '骨と木の軋む音',
    winch: '腱を巻き上げる音',
    tendon: '大勢の腱が張る音',
    roar: 'しわがれた怒鳴り声',
  },
  congregation: {
    step: '水面の盛り上がる音',
    moan: '水の底の大勢の声',
    roar: '大勢の叫び声',
    growl: '大勢のうめき声',
  },
  tailor: {
    step: '裾を引く足音',
    growl: '縫った口の奥の唸り',
    moan: '鼻の息と衣擦れの音',
    breath: '鼻から漏れる息',
    tendon: '糸を引き締める音',
    drag: '遺体を担ぎ上げる音',
  },
  sewn: {
    step: '揃わない重い足音',
    growl: '重なった唸り声',
    moan: '重なった呻き声',
    breath: 'いくつもの息',
  },
  louse: {
    step: '鉤爪が地面を掴む音',
    growl: '腹の奥で血の揺れる音',
    sniff: '触角の擦れる音',
    chew: '血を吸い上げる音',
    roar: '殻の軋む音',
    shriek: '空気の漏れる高い音',
    sizzle: '腹の焼ける音',
  },
  bailer: {
    step: '桶の揺れる重い足音',
    pour: '血を汲む湿った音',
    burst: '血の噴き出す音',
    moan: '桶の奥で響く息',
    roar: '袋の膨らむ音',
    splash: '桶から血がこぼれる音',
  },
  golm: {
    step: '岩を踏む巨大な足音',
    breath: '太く息を吐く音',
    drag: '岩を擦る足音',
    sniff: '長く吸う息',
    moan: '坑道に響く低い声',
    roar: '坑道を揺らす咆哮',
  },
  knell: {
    step: '石畳を砕く歩み',
    toll: '歩く鐘の音',
    moan: '大きな骨の軋む音',
    roar: '鐘と骨のけたたましい音',
  },
  lamplighter: {
    step: '棒を突く足音',
    moan: '管を通る息',
    call: '灯りを掲げて呼ばわる声',
    creak: '管の張る音',
    roar: '長い棒を引く音',
    heave: '棒を振り下ろす音',
  },
  thatcher: {
    step: '高い所を踏む重い足音',
    drag: '屋根を草の束が擦る音',
    hush: '草の擦れる音が止んだ',
    moan: '頭の上から降る長い息',
    creak: '頭の上で屋根の軋む音',
    heave: '大きな腕の軋む音',
  },
  caller: {
    call: '息継ぎのない呼び声',
    whisper: '重なるささやき声',
    laugh: '息を吸う笑い声',
    sob: '息を吸うすすり泣き',
  },
  eye: {
    gaze: '見据える光の唸り',
    grind: '濡れた巨大な物が回る音',
    moan: '濡れた巨大な物が回る音',
  },
  wolfram: {
    heave: '重い鉄を振り下ろす音',
    step: '片足を引く重い足音',
    drag: '引きずる鉄の音',
    breath: '血の泡立つ長い息',
    moan: '血の泡立つ長い息',
    growl: '兜にこもる低い声',
  },
  sexton: {
    step: '骨と肉の足音',
    moan: '一つに重なる低い歌声',
    roar: '歌いながら叫ぶ大勢の声',
    growl: '歌いながら叫ぶ大勢の声',
  },
  // 住民は、誰の声かまで聞き分けられる。
  liese: { call: 'リーゼの呼び声', shriek: 'リーゼの叫び声', sob: 'リーゼの泣く声' },
  till: { call: 'ティルの呼び声', shriek: 'ティルの叫び声', sob: 'ティルの泣く声' },
  jost: { call: 'ヨーストの呼び声', shriek: 'ヨーストの叫び声', sob: 'ヨーストの泣く声' },
  berta: { call: 'ベルタの呼び声', shriek: 'ベルタの叫び声', sob: 'ベルタの泣く声' },
  mathis: { call: 'マティスの呼び声', shriek: 'マティスの叫び声', sob: 'マティスの泣く声' },
}
const own = new Set<CueName>([
  'step',
  'land',
  'slip',
  'mail',
  'cloth',
  'breath',
  'gasp',
  'hurt',
  'die',
  'fall',
  'crawl',
  'swim',
  'splash',
  'swing',
  'heave',
  'draw',
  'loose',
  'hit',
  'block',
  'shove',
  'unsheathe',
  'chew',
])

// 同じ種類の音でも、鳴った場所や物で言い分ける。
const struck: Record<string, Partial<Record<CueName, string>>> = {
  tug: { bell: '金具が擦れ、鐘が小さく鳴る音' },
  taut: { bell: '綱が張り、鐘が低く唸る音' },
  tower: { bell: '塔の鐘が鳴り響く音' },
  glass: { pound: '窓を叩く音', crash: '窓の破れる音' },
  metal: { pound: '鉄の戸を叩く音' },
  plank: { pound: '板を叩く音' },
  ceiling: { crawl: '天井を引っ掻く音', hush: '頭の上で止まる音' },
  song: { mutter: '壁の奥の低い歌声' },
  prayer: { mutter: '低く重なる声', whisper: '重なるささやき声' },
  stone: { crack: '石にひびの走る音', pound: '石壁を打つ音' },
}

export function describe(cue: Cue, floor = 0): string | undefined {
  const { name, who } = cue
  // 主人公自身の動きは、目で見て分かるので出さない。
  if (who && heroes.has(who)) return undefined
  if (!who && own.has(name) && name !== 'fall') return undefined
  if (who && who in folk && own.has(name) && name !== 'die') return undefined
  // 真似た声は、よく聞くと本人と違うことを文字でも確かめられるようにする。
  const text =
    cue.stuff === 'caller'
      ? voiced.caller![name]
      : cue.stuff === 'ceiling' || cue.stuff === 'prayer'
        ? struck[cue.stuff]![name]
        : ((who ? voiced[who]?.[name] : undefined) ?? struck[cue.stuff ?? '']?.[name])
  const said =
    name === 'splinter' && cue.boards === 0 ? '最後の板が割れる音' : (text ?? sounds[name])
  if (!said) return undefined
  if (floor > 0) return '上の階の' + said
  if (floor < 0) return '下の階の' + said
  return (cue.muffle ?? 0) > 0.45 ? '壁の向こうの' + said : said
}

export type Line = {
  text: string
  // 画面の上での向き。0が右、増えるほど時計回り。
  turn: number
  // 近さ（0〜1）
  near: number
}
type Entry = Line & { danger: number; left: number; source: string | undefined }
const sector = (turn: number) => ((Math.round((turn / Math.PI) * 4) % 8) + 8) % 8

// 音声を開いていなくても動く、直前に聞こえた音の控え。
export class Log {
  #lines: Entry[] = []
  hear(cue: Cue, at: { turn: number; near: number; floor: number; gain: number }) {
    const text = describe(cue, at.floor)
    if (!text || at.gain < 0.03) return
    const risk = danger(cue)
    // 危険のない遠い音は、文字にすると危険な音を埋もれさせる。
    if (risk < 0.2 && at.gain < 0.16) return
    const left = risk >= 0.6 ? 2.6 : 1.8
    const { source } = cue
    const held = this.#lines.find(
      (l) => l.source === source && l.text === text && sector(l.turn) === sector(at.turn),
    )
    if (held) {
      Object.assign(held, { turn: at.turn, near: Math.max(at.near, held.near * 0.9), left })
      return
    }
    this.#lines.push({ text, turn: at.turn, near: at.near, danger: risk, left, source })
  }
  tick(dt: number, quelled?: ReadonlySet<string>) {
    for (const l of this.#lines) l.left -= dt
    this.#lines = this.#lines.filter((l) => l.left > 0 && !(l.source && quelled?.has(l.source)))
  }
  clear() {
    this.#lines = []
  }
  // 危険な音、近い音の順に、読み切れる数だけ返す。
  read(most = 5): Line[] {
    const lines: Line[] = []
    // 同じ方角の同じ声も、一人だけ鼓動で止まることがある。表示するときにまとめる。
    const ordered = this.#lines.toSorted((a, b) => b.danger - a.danger || b.near - a.near)
    for (const { text, turn, near } of ordered) {
      if (lines.length >= most) break
      if (!lines.some((l) => l.text === text && sector(l.turn) === sector(turn)))
        lines.push({ text, turn, near })
    }
    return lines
  }
}
