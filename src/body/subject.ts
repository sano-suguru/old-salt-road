import type { Pose } from './core/figure.ts'

// 描く一体の状態。シミュレーションはこの形に直して渡し、描く側は中身を書き換えない。
export type Held = {
  item: string
  // 灯りに火が入っているか、刃が傷んでいるか、折れているか、矢をつがえたか。
  lit?: boolean
  dull?: boolean
  broken?: boolean
  nocked?: boolean
}
// 進行中の動作。t は始めてからの秒数、wind は予備動作、hit は有効期間、rest は硬直の長さ（秒）。
export type Act = {
  name: string
  t: number
  wind: number
  hit: number
  rest: number
  // 狙いの上下と、引き絞りなどの深さ（0〜1）。
  pitch?: number
  power?: number
}
// 敵が今していること。姿勢と歩き方を選ぶのに使う。
export type Mind =
  | 'idle'
  | 'work'
  | 'wander'
  | 'wary'
  | 'notice'
  | 'watch'
  | 'stalk'
  | 'chase'
  | 'rest'
  | 'eat'
  | 'flee'
export type Subject = {
  id: string
  // 体の種類。主人公は knight, headsman, hunter, robber、住民は本人の名、敵は種類の名。
  kind: string
  seed: number
  x: number
  y: number
  z: number
  facing: number
  size?: number
  mind?: Mind
  // 昼の死者が繰り返す生前の暮らし。well, hoe, pray, sweep, knock, sit, carry, stand など。
  routine?: string
  crouch?: boolean
  // 腰掛ける、寝転ぶなど、場面が決めた姿勢。ふだんの立ち方の代わりに使う。
  seat?: Partial<Pose> | undefined
  guard?: boolean
  running?: boolean
  // 足元の傾き。1 m進むごとに上がる高さ。急な斜面では、手をついて登り下りする。
  pitch?: number
  // 空を飛ぶ者の、地面からの高さ。
  aloft?: number
  act?: Act | undefined
  // 打たれてからの秒数と、よろめいている秒数の残り。
  hurt?: number
  stagger?: number
  // 打たれて押された向き（世界の角度）と、傷の重さ（0〜1）。
  shoved?: number
  pain?: number
  // 倒れてからの秒数。起き上がる途中は rise を 0〜1 で渡す。
  dead?: number
  rise?: number
  // 倒れた向き（世界の角度）。
  fell?: number
  right?: Held | undefined
  left?: Held | undefined
  back?: Held | undefined
  bag?: boolean
  // 矢筒に残った矢の数。
  arrows?: number
  // 鼓動の強さ（0〜1）と、直前の鼓動からの秒数。
  beat?: number
  // 地面に打った鼓動で動きを止められている残りの秒数。
  quell?: number
  // 傷と返り血（0〜1）、濡れ、神の血の影響の段階（0〜4）、息の荒さ（0〜1）。
  gore?: number
  wet?: number
  vein?: number
  breath?: number
  // 傷や疲れの重さ（0〜1）。背の丸みと足取りに出す。
  worn?: number
  // 寒さ（0〜1）。肩をすぼめ、手が震える。
  chill?: number
  // 顔を向ける先。
  look?: { x: number; y: number; z: number } | undefined
  // 失った部位。head, armL, armR, legs など。
  lost?: readonly string[]
  // 種類ごとの細かな状態（膨れ具合、隠れた深さなど）。
  form?: Readonly<Record<string, number>>
  // 長い体が通った跡。頭の次から尾まで。
  coil?: readonly { x: number; y: number }[]
  // 体から張った腱の先（世界の位置）。
  ties?: readonly { x: number; y: number; z: number }[]
  // 透け具合。1で全身が見える。
  fade?: number
}
