// 品物。画面では重さや傷みを数値で出さず、段階の言葉に直す（words.ts）。
export type Kind =
  | 'weapon'
  | 'shield'
  | 'light'
  | 'wear'
  | 'food'
  | 'medicine'
  | 'ammo'
  | 'tool'
  | 'material'
  | 'key'
  | 'note'
  | 'treasure'
export type Move = {
  // 予備動作、当たりの有効期間、硬直（tick）。
  beat: readonly [number, number, number]
  // 傷の深さ。種類ごとに鎧の効き方が違う。
  harm: number
  how: 'slash' | 'blunt' | 'pierce'
  // よろめかせる強さ。
  weight: number
  // 届く距離と、振る幅（ラジアン）。
  reach: number
  arc: number
  cost: number
  // 踏み込む距離。
  step?: number
  // 何体まで切り抜けるか。
  through?: number
}
export type Weapon = {
  // 体を描く側での武器の名。
  held: string
  hands: 1 | 2
  slash: Move
  heavy: Move
  thrust?: Move
  // 打ち合いと壁への当たりで傷む速さ。1打あたりの割合。
  wear: number
  loud: number
  // 受け止めた時に防げる割合。
  ward: number
  // 飛び道具。
  shot?: {
    ammo: string
    harm: number
    speed: number
    // 引き絞り、または巻き上げの tick。
    draw: number
    reload: number
    weight: number
  }
  // 戸や板、木、岩に強い物。
  breaks?: number
  chops?: number
  digs?: number
}
export type Food = {
  fill: number
  drink?: number
  // 傷むまでの時間。
  keep?: number
  // 生の肉など、当たる見込み。
  risk?: number
  warm?: number
  // 火にかけるとできる物。
  cooked?: string
}
export type Wear = {
  slot: 'body' | 'head' | 'feet' | 'cloak'
  guard: number
  noise: number
  warm: number
  dry: number
}
export type ItemDef = {
  name: string
  kind: Kind
  weight: number
  part: string
  text: string
  stack?: number
  weapon?: Weapon
  shield?: { held: string; ward: number; wear: number }
  light?: {
    held: 'torch' | 'lantern' | 'candle'
    hours: number
    power: number
    reach: number
    blood?: boolean
  }
  food?: Food
  wear?: Wear
  medicine?: 'bandage' | 'splint' | 'salve' | 'blood' | 'tonic' | 'herb'
  // 燃やせる時間（時間）。
  fuel?: number
  worth?: number
}
const move = (
  beat: readonly [number, number, number],
  harm: number,
  how: Move['how'],
  weight: number,
  reach: number,
  arc: number,
  cost: number,
  rest: Partial<Move> = {},
): Move => ({ beat, harm, how, weight, reach, arc, cost, ...rest })

const defs = {
  // 武器
  sword: {
    name: '剣',
    kind: 'weapon',
    weight: 1.5,
    part: 'sword',
    text: '柄の革が、同じ手の形に擦り減っている。鍔の裏に騎士団の印がある。',
    worth: 40,
    weapon: {
      held: 'sword',
      hands: 1,
      slash: move([7, 4, 10], 24, 'slash', 22, 1.5, 2.2, 9, { step: 0.3, through: 2 }),
      heavy: move([14, 5, 18], 44, 'slash', 46, 1.6, 2.6, 19, { step: 0.55, through: 3 }),
      thrust: move([7, 3, 11], 30, 'pierce', 18, 1.75, 0.36, 11, { step: 0.5 }),
      wear: 0.006,
      loud: 9,
      ward: 0.55,
    },
  },
  greataxe: {
    name: '大斧',
    kind: 'weapon',
    weight: 4.6,
    part: 'greataxe',
    text: '首を落とすための幅の広い刃。柄に、数えた分だけ刻みが入っている。',
    worth: 60,
    weapon: {
      held: 'greataxe',
      hands: 2,
      slash: move([15, 5, 19], 58, 'slash', 70, 1.8, 2.5, 20, { step: 0.45, through: 4 }),
      heavy: move([19, 4, 24], 105, 'slash', 130, 1.85, 0.7, 31, { step: 0.6, through: 2 }),
      wear: 0.005,
      loud: 14,
      ward: 0.45,
      breaks: 2.2,
      chops: 2,
    },
  },
  bow: {
    name: '弓',
    kind: 'weapon',
    weight: 1.1,
    part: 'bow',
    text: '獣の腱を何度も巻き直してある。引くと、乾いた木の匂いがする。',
    worth: 45,
    weapon: {
      held: 'bow',
      hands: 2,
      slash: move([8, 3, 12], 7, 'blunt', 10, 1.2, 1.2, 8),
      heavy: move([8, 3, 14], 7, 'blunt', 14, 1.2, 1.2, 10),
      wear: 0.005,
      loud: 5,
      ward: 0.15,
      shot: { ammo: 'arrow', harm: 46, speed: 38, draw: 24, reload: 12, weight: 26 },
    },
  },
  crossbow: {
    name: '石弓',
    kind: 'weapon',
    weight: 3.4,
    part: 'crossbow',
    text: '城の武器庫の番号が焼き付けてある。巻き上げの音が大きい。',
    worth: 70,
    weapon: {
      held: 'crossbow',
      hands: 2,
      slash: move([10, 3, 14], 12, 'blunt', 18, 1.2, 1.2, 11),
      heavy: move([10, 3, 16], 12, 'blunt', 22, 1.2, 1.2, 13),
      wear: 0.004,
      loud: 10,
      ward: 0.2,
      shot: { ammo: 'bolt', harm: 88, speed: 52, draw: 5, reload: 70, weight: 60 },
    },
  },
  knife: {
    name: '小刀',
    kind: 'weapon',
    weight: 0.3,
    part: 'knife',
    text: '皮を剥ぐための薄い刃。脂が柄まで染みている。',
    worth: 8,
    weapon: {
      held: 'knife',
      hands: 1,
      slash: move([4, 3, 8], 12, 'slash', 8, 1.05, 1.5, 5),
      heavy: move([5, 3, 9], 24, 'pierce', 12, 1.1, 0.5, 8, { step: 0.3 }),
      wear: 0.006,
      loud: 4,
      ward: 0.15,
    },
  },
  pickaxe: {
    name: 'つるはし',
    kind: 'weapon',
    weight: 2.6,
    part: 'pickaxe',
    text: '嘴の片方だけが新しい。墓石の角に付いた傷と幅が合う。',
    worth: 25,
    weapon: {
      held: 'pickaxe',
      hands: 1,
      slash: move([9, 3, 15], 28, 'pierce', 34, 1.4, 1.5, 13, { step: 0.3 }),
      heavy: move([16, 4, 22], 56, 'pierce', 78, 1.45, 0.6, 24, { step: 0.45 }),
      wear: 0.004,
      loud: 12,
      ward: 0.35,
      breaks: 2.4,
      digs: 3,
    },
  },
  mace: {
    name: '鎚矛',
    kind: 'weapon',
    weight: 2.2,
    part: 'mace',
    text: '羽の一枚が曲がっている。羽の一枚が曲がっている。固い兜を殴った跡だ。',
    worth: 35,
    weapon: {
      held: 'mace',
      hands: 1,
      slash: move([9, 3, 15], 25, 'blunt', 42, 1.3, 1.8, 12, { step: 0.3, through: 2 }),
      heavy: move([17, 3, 22], 50, 'blunt', 86, 1.35, 0.8, 23, { step: 0.5 }),
      wear: 0.003,
      loud: 11,
      ward: 0.4,
      breaks: 1.6,
    },
  },
  hatchet: {
    name: '手斧',
    kind: 'weapon',
    weight: 1.2,
    part: 'hatchet',
    text: '薪割りに使われていた物。刃の根元に、木ではない繊維が残っている。',
    worth: 14,
    weapon: {
      held: 'hatchet',
      hands: 1,
      slash: move([9, 3, 15], 22, 'slash', 26, 1.2, 1.7, 10, { step: 0.25 }),
      heavy: move([17, 3, 22], 44, 'slash', 48, 1.25, 0.8, 19, { step: 0.4 }),
      wear: 0.005,
      loud: 9,
      ward: 0.3,
      breaks: 1.5,
      chops: 2.4,
    },
  },
  spear: {
    name: '槍',
    kind: 'weapon',
    weight: 2.1,
    part: 'spear',
    text: '古戦場で折れた柄を継いである。継ぎ目の布に、赤い旗の色が残る。',
    worth: 30,
    weapon: {
      held: 'spear',
      hands: 1,
      slash: move([9, 3, 15], 26, 'pierce', 24, 2.35, 0.3, 11, { step: 0.35 }),
      heavy: move([17, 3, 22], 48, 'pierce', 56, 2.45, 0.3, 21, { step: 0.7, through: 2 }),
      wear: 0.005,
      loud: 8,
      ward: 0.35,
    },
  },
  fork: {
    name: '熊手',
    kind: 'weapon',
    weight: 1.8,
    part: 'fork',
    text: '干し草をまとめる農具。三本の歯のうち、一本に人の服の切れ端が刺さっていた。',
    worth: 10,
    weapon: {
      held: 'fork',
      hands: 1,
      slash: move([9, 3, 16], 18, 'pierce', 30, 2.1, 0.36, 11, { step: 0.3 }),
      heavy: move([17, 3, 23], 34, 'pierce', 60, 2.2, 0.36, 21, { step: 0.6 }),
      wear: 0.009,
      loud: 8,
      ward: 0.35,
    },
  },
  hook: {
    name: '縄を付けた鉤',
    kind: 'tool',
    weight: 1.4,
    part: 'hook',
    text: '棺の蓋を引き開けるための鉤。遠くの物を引き寄せられる。',
    worth: 20,
  },
  // 盾
  shield: {
    name: '盾',
    kind: 'shield',
    weight: 3.4,
    part: 'shield',
    text: '白い地に、横たわる人の形が薄く残っている。上から何度も塗り直してある。',
    worth: 35,
    shield: { held: 'shield', ward: 0.92, wear: 0.01 },
  },
  buckler: {
    name: '小盾',
    kind: 'shield',
    weight: 1.3,
    part: 'buckler',
    text: '拳を隠すほどの丸い盾。へこみは、全部が中央に集まっている。',
    worth: 18,
    shield: { held: 'buckler', ward: 0.72, wear: 0.012 },
  },
  // 灯り
  torch: {
    name: '松明',
    kind: 'light',
    weight: 0.8,
    part: 'torchItem',
    text: '脂を染み込ませた布を巻いてある。火を嫌う敵を遠ざけるが、ほかの敵には見つかりやすい。',
    stack: 4,
    worth: 3,
    light: { held: 'torch', hours: 5, power: 1.6, reach: 8.6 },
  },
  lantern: {
    name: 'ランタン',
    kind: 'light',
    weight: 1.3,
    part: 'lanternItem',
    text: 'ガラスに指の跡が五つ付いている。神の血を注ぐと、赤橙に明滅する。',
    worth: 24,
    light: { held: 'lantern', hours: 12, power: 1.15, reach: 7.6 },
  },
  candle: {
    name: '蝋燭',
    kind: 'light',
    weight: 0.1,
    part: 'candleItem',
    text: '細い獣脂の蝋燭。小さな火なので、遠くからは見つかりにくい。',
    stack: 10,
    worth: 1,
    light: { held: 'candle', hours: 3, power: 0.7, reach: 4.4 },
  },
  // 着る物
  coat: {
    name: '革の上着',
    kind: 'wear',
    weight: 2.4,
    part: 'coat',
    text: '肘を二度つくろってある。針目の細かさが、左右で違う。',
    worth: 22,
    wear: { slot: 'body', guard: 0.14, noise: 1.02, warm: 14, dry: 0.35 },
  },
  gambeson: {
    name: '刺し子の胴着',
    kind: 'wear',
    weight: 3.2,
    part: 'gambeson',
    text: '刺し子の間に藁を詰めた胴着。腹の裂け目から、藁が黒くなって出ている。',
    worth: 28,
    wear: { slot: 'body', guard: 0.24, noise: 1.05, warm: 20, dry: 0.1 },
  },
  mail: {
    name: '鎖帷子',
    kind: 'wear',
    weight: 9,
    part: 'mail',
    text: '輪の一つ一つを鋲で留めてある。背中側だけが、内から押し広げられている。',
    worth: 80,
    wear: { slot: 'body', guard: 0.42, noise: 1.45, warm: 6, dry: 0 },
  },
  cloak: {
    name: '外套',
    kind: 'wear',
    weight: 1.6,
    part: 'cloak',
    text: '蝋を引いた羊毛。雨と寒さを防ぐ。裾に渡し場の砂が付いている。',
    worth: 16,
    wear: { slot: 'cloak', guard: 0.03, noise: 0.98, warm: 18, dry: 0.6 },
  },
  hat: {
    name: 'つばの広い帽子',
    kind: 'wear',
    weight: 0.3,
    part: 'hat',
    text: '雨が顔にかからない。内側に、知らない名前が縫い取られている。',
    worth: 6,
    wear: { slot: 'head', guard: 0.02, noise: 1, warm: 5, dry: 0.2 },
  },
  helm: {
    name: '鉄の兜',
    kind: 'wear',
    weight: 2.4,
    part: 'helm',
    text: '頬当てが片方ない。かぶると、自分の息ばかりが聞こえる。',
    worth: 40,
    wear: { slot: 'head', guard: 0.14, noise: 1.1, warm: 3, dry: 0.1 },
  },
  boots: {
    name: '長靴',
    kind: 'wear',
    weight: 1.4,
    part: 'boots',
    text: '膝下まで脂を塗った革。泥の中でも足首が守られる。',
    worth: 18,
    wear: { slot: 'feet', guard: 0.05, noise: 1.02, warm: 8, dry: 0.25 },
  },
  // 食べ物と飲み物
  waterskin: {
    name: '水',
    kind: 'food',
    weight: 0.6,
    part: 'waterskin',
    text: '革袋に汲んだ水。少し、煙の匂いがする。',
    stack: 6,
    worth: 1,
    food: { fill: 0, drink: 42 },
  },
  rawWater: {
    name: '沼の水',
    kind: 'food',
    weight: 0.6,
    part: 'bottleWater',
    text: '底に細い藻が揺れている。火にかければ飲める。',
    stack: 6,
    food: { fill: 0, drink: 36, risk: 0.35, cooked: 'waterskin' },
  },
  bread: {
    name: '黒パン',
    kind: 'food',
    weight: 0.4,
    part: 'bread',
    text: '麦に木の粉を混ぜて焼いてある。固いが、腹に残る。',
    stack: 6,
    worth: 3,
    food: { fill: 26, keep: 120 },
  },
  stew: {
    name: '煮込み',
    kind: 'food',
    weight: 0.7,
    part: 'stew',
    text: '根菜と肉を煮た椀。湯気が、しばらく手を温める。',
    stack: 3,
    worth: 6,
    food: { fill: 48, drink: 18, keep: 30, warm: 22 },
  },
  meatRaw: {
    name: '生の肉',
    kind: 'food',
    weight: 0.6,
    part: 'meatRaw',
    text: '獣の腿。焼くか干すかしないと、腹を壊す。',
    stack: 6,
    worth: 3,
    food: { fill: 18, keep: 26, risk: 0.45, cooked: 'meatCooked' },
  },
  meatCooked: {
    name: '焼いた肉',
    kind: 'food',
    weight: 0.5,
    part: 'meatCooked',
    text: '脂が白く固まっている。匂いで獣が寄ってくる。',
    stack: 6,
    worth: 5,
    food: { fill: 38, keep: 60 },
  },
  meatDried: {
    name: '干し肉',
    kind: 'food',
    weight: 0.3,
    part: 'meatDried',
    text: '塩と煙で固くなった肉。長い道に持って行ける。',
    stack: 8,
    worth: 6,
    food: { fill: 26, keep: 700 },
  },
  fish: {
    name: '魚',
    kind: 'food',
    weight: 0.5,
    part: 'fish',
    text: '沼の魚。鱗の下に、琥珀色の筋が一本だけ通っている。',
    stack: 6,
    worth: 3,
    food: { fill: 16, keep: 20, risk: 0.4, cooked: 'fishCooked' },
  },
  fishCooked: {
    name: '焼いた魚',
    kind: 'food',
    weight: 0.4,
    part: 'fishCooked',
    text: '枝に刺して焼いた魚。骨まで食べられる。',
    stack: 6,
    worth: 5,
    food: { fill: 34, keep: 44 },
  },
  cabbage: {
    name: 'キャベツ',
    kind: 'food',
    weight: 0.8,
    part: 'cabbage',
    text: '外側の葉は虫に食われている。芯に近いほど白い。',
    stack: 4,
    worth: 2,
    food: { fill: 16, drink: 6, keep: 200 },
  },
  turnip: {
    name: '蕪',
    kind: 'food',
    weight: 0.4,
    part: 'turnip',
    text: '畑に残っていた蕪。皮が、握った手の形にへこんでいる。',
    stack: 6,
    worth: 2,
    food: { fill: 13, drink: 4, keep: 260 },
  },
  apple: {
    name: '林檎',
    kind: 'food',
    weight: 0.2,
    part: 'apple',
    text: '小さくて酸っぱい。落ちたばかりの物を選んだ。',
    stack: 8,
    worth: 1,
    food: { fill: 9, drink: 7, keep: 180 },
  },
  berries: {
    name: '野いちご',
    kind: 'food',
    weight: 0.15,
    part: 'berries',
    text: '指が赤く染まる。鳥はこの茂みを避けていた。',
    stack: 8,
    worth: 1,
    food: { fill: 7, drink: 5, keep: 40 },
  },
  mushroom: {
    name: 'キノコ',
    kind: 'food',
    weight: 0.15,
    part: 'mushroom',
    text: '倒れた木の陰に、手のひらのように並んでいた。',
    stack: 8,
    worth: 2,
    food: { fill: 10, keep: 60, risk: 0.12 },
  },
  cheese: {
    name: 'チーズ',
    kind: 'food',
    weight: 0.4,
    part: 'cheese',
    text: '布に包まれた固いチーズ。端に小さな歯形がある。',
    stack: 4,
    worth: 6,
    food: { fill: 30, keep: 500 },
  },
  egg: {
    name: '卵',
    kind: 'food',
    weight: 0.1,
    part: 'egg',
    text: 'まだ温かい。産んだ鶏の姿は見えない。',
    stack: 8,
    worth: 2,
    food: { fill: 12, keep: 200, risk: 0.1 },
  },
  // 手当て
  bandage: {
    name: '包帯',
    kind: 'medicine',
    weight: 0.1,
    part: 'bandage',
    text: '煮て干した布。血を止め、噛み傷を覆う。',
    stack: 8,
    worth: 4,
    medicine: 'bandage',
  },
  splint: {
    name: '添え木',
    kind: 'medicine',
    weight: 0.5,
    part: 'splint',
    text: '椅子の脚を割った板と紐。折れた手足を支える。',
    stack: 3,
    worth: 4,
    medicine: 'splint',
  },
  salve: {
    name: '薬草の軟膏',
    kind: 'medicine',
    weight: 0.2,
    part: 'salve',
    text: '苦い匂いの緑色の軟膏。傷が膿むのを抑える。',
    stack: 5,
    worth: 8,
    medicine: 'salve',
  },
  bloodVial: {
    name: '神の血',
    kind: 'medicine',
    weight: 0.3,
    part: 'bottleBlood',
    text: '瓶の中で、鼓動に合わせて赤橙に光る。飲めば傷が塞がり、灯りの油にもなる。',
    stack: 8,
    worth: 20,
    medicine: 'blood',
  },
  tonic: {
    name: '血抜きの薬',
    kind: 'medicine',
    weight: 0.3,
    part: 'tonic',
    text: 'リーゼが煎じた黒い薬。体に残った神の血を、汗と一緒に少しずつ出す。',
    stack: 4,
    worth: 18,
    medicine: 'tonic',
  },
  herb: {
    name: '薬草',
    kind: 'medicine',
    weight: 0.1,
    part: 'herb',
    text: '白い石のそばに生える草。噛むと舌がしびれ、痛みが引く。',
    stack: 10,
    worth: 2,
    medicine: 'herb',
  },
  // 矢と弾
  arrow: {
    name: '矢',
    kind: 'ammo',
    weight: 0.05,
    part: 'arrows',
    text: '烏の羽を付けた矢。折れていなければ、拾って使い直せる。',
    stack: 40,
    worth: 1,
  },
  bolt: {
    name: '太矢',
    kind: 'ammo',
    weight: 0.08,
    part: 'bolts',
    text: '石弓で撃つ短く重い矢。鎧の板を抜く。',
    stack: 30,
    worth: 2,
  },
  // 道具
  flint: {
    name: '火打ち石',
    kind: 'tool',
    weight: 0.2,
    part: 'flint',
    text: '角が丸くなるまで使われている。濡れた手では火が付きにくい。',
    worth: 5,
  },
  hammer: {
    name: '金槌',
    kind: 'tool',
    weight: 1,
    part: 'hammer',
    text: '板を打ち付ける、物を直す、胸に釘を打つ。どれにも同じ音がする。',
    worth: 10,
  },
  saw: {
    name: '鋸',
    kind: 'tool',
    weight: 1.1,
    part: 'saw',
    text: '倒木から板を挽ける。歯の間に白い粉が詰まっている。',
    worth: 14,
  },
  spade: {
    name: '鋤',
    kind: 'tool',
    weight: 2,
    part: 'spade',
    text: '畑を起こし、墓を掘り返せる。刃の角が片方だけ減っている。',
    worth: 12,
  },
  needle: {
    name: '針と糸',
    kind: 'tool',
    weight: 0.1,
    part: 'needle',
    text: '骨の針。服も傷口も縫える。',
    worth: 6,
  },
  whetstone: {
    name: '砥石',
    kind: 'tool',
    weight: 0.6,
    part: 'whetstone',
    text: '真ん中がくぼんだ石。刃こぼれを落とせる。何度も使うと割れる。',
    worth: 8,
  },
  snare: {
    name: '罠',
    kind: 'tool',
    weight: 0.4,
    part: 'snare',
    text: '獣道に仕掛ける輪。兎が掛かるのを待つ。死者の足も取れる。',
    stack: 4,
    worth: 5,
  },
  fishingRod: {
    name: '釣り竿',
    kind: 'tool',
    weight: 0.8,
    part: 'fishingRod',
    text: '柳の枝と馬の尾の毛。水辺で待つ間、背中が無防備になる。',
    worth: 8,
  },
  lure: {
    name: '匂い袋',
    kind: 'tool',
    weight: 0.3,
    part: 'lure',
    text: '血と脂を詰めた袋。投げた所へ、鼻の利くものが集まる。',
    stack: 4,
    worth: 5,
  },
  pot: {
    name: '割れやすい壺',
    kind: 'tool',
    weight: 0.7,
    part: 'pot',
    text: '投げると大きな音で割れる。音を追うものを、よそへ向けられる。',
    stack: 3,
    worth: 2,
  },
  firepot: {
    name: '火の壺',
    kind: 'tool',
    weight: 0.8,
    part: 'pot',
    text: '脂を詰めて布で栓をした壺。火を付けて投げると、しばらく燃える。',
    stack: 3,
    worth: 9,
  },
  // 材料
  nails: {
    name: '釘',
    kind: 'material',
    weight: 0.02,
    part: 'nails',
    text: '長い鉄釘。板を留めるにも、死者の胸を留めるにも要る。',
    stack: 60,
    worth: 1,
  },
  plank: {
    name: '板',
    kind: 'material',
    weight: 1.8,
    part: 'plankItem',
    text: '戸や窓を塞ぐ板。床から剥がした物には、足の跡が残っている。',
    stack: 10,
    worth: 3,
    fuel: 1.2,
  },
  wood: {
    name: '薪',
    kind: 'material',
    weight: 1.1,
    part: 'wood',
    text: '火にくべる薪。湿った物は、長く煙を出す。',
    stack: 12,
    worth: 1,
    fuel: 1.6,
  },
  charcoal: {
    name: '炭',
    kind: 'material',
    weight: 0.4,
    part: 'charcoal',
    text: '煙を出さずに長く燃える。鍛冶場で使われていた。',
    stack: 12,
    worth: 2,
    fuel: 2.4,
  },
  cloth: {
    name: '布',
    kind: 'material',
    weight: 0.2,
    part: 'cloth',
    text: '裂けば包帯に、巻けば松明になる。寝台の敷布だった。',
    stack: 12,
    worth: 2,
    fuel: 0.2,
  },
  leather: {
    name: '革',
    kind: 'material',
    weight: 0.5,
    part: 'leather',
    text: 'なめした獣の皮。裏に、毛の代わりに細い筋が残っている。',
    stack: 8,
    worth: 4,
  },
  scrap: {
    name: '鉄くず',
    kind: 'material',
    weight: 0.6,
    part: 'scrap',
    text: '蝶番、折れた刃、馬の蹄鉄。溶かせば釘になる。',
    stack: 12,
    worth: 2,
  },
  rope: {
    name: '縄',
    kind: 'material',
    weight: 0.9,
    part: 'rope',
    text: '麻の縄。何本かは麻ではなく、長い髪で編まれている。',
    stack: 5,
    worth: 5,
  },
  tallow: {
    name: '獣脂',
    kind: 'material',
    weight: 0.3,
    part: 'tallow',
    text: '白く固まった脂。松明と蝋燭の元になる。',
    stack: 10,
    worth: 2,
    fuel: 0.6,
  },
  stone: {
    name: '石',
    kind: 'material',
    weight: 0.5,
    part: 'stoneItem',
    text: '手に収まる石。投げれば音が立つ。',
    stack: 10,
  },
  grain: {
    name: '麦',
    kind: 'material',
    weight: 0.4,
    part: 'grain',
    text: '粉にして焼けばパンになる。袋の底に、小さな虫がいる。',
    stack: 12,
    worth: 2,
  },
  flour: {
    name: '粉',
    kind: 'material',
    weight: 0.3,
    part: 'flour',
    text: '水車で挽いた麦の粉。麦のまま焼くより、多くのパンになる。',
    stack: 12,
    worth: 3,
  },
  seeds: {
    name: '種',
    kind: 'material',
    weight: 0.05,
    part: 'seeds',
    text: '蕪とキャベツの種。畑にまけば、日が経って実る。',
    stack: 12,
    worth: 3,
  },
  feather: {
    name: '羽',
    kind: 'material',
    weight: 0.02,
    part: 'arrow',
    text: '烏の羽。矢に付ける。裏側に、まつ毛のような毛が並ぶ。',
    stack: 20,
    worth: 1,
  },
  // 値打ちのある物
  coin: {
    name: '銀貨',
    kind: 'treasure',
    weight: 0.01,
    part: 'coins',
    text: '王の横顔の裏に、横たわる山の形が打ってある。',
    stack: 200,
    worth: 1,
  },
  ring: {
    name: '指輪',
    kind: 'treasure',
    weight: 0.02,
    part: 'ring',
    text: '内側に二人の名が彫ってある。片方だけが削られている。',
    stack: 10,
    worth: 25,
  },
  whiteStone: {
    name: '白い石',
    kind: 'treasure',
    weight: 0.4,
    part: 'whiteStone',
    text: '軽くて、細かな穴が空いている。墓荒らしは「神の骨」と呼んで売る。',
    stack: 8,
    worth: 18,
  },
  // 一度だけの物
  greatHammer: {
    name: '楔打ちの大槌',
    kind: 'tool',
    weight: 6,
    part: 'hammerGreat',
    text: '楔を打つための大槌。頭の両面が、同じ深さにへこんでいる。',
  },
  pipe: {
    name: '骨の笛',
    kind: 'treasure',
    weight: 0.05,
    part: 'bones',
    text: '指の穴が、大人の手の幅に空けてある。口元だけが、よく磨れている。',
  },
  bellToken: {
    name: '小さな鐘',
    kind: 'treasure',
    weight: 0.6,
    part: 'coins',
    text: 'ベルタが試しに鋳た鐘。鳴らすと、都の大鐘と同じ高さの音がする。',
  },
  minersTag: {
    name: '坑夫の札',
    kind: 'treasure',
    weight: 0.02,
    part: 'coin',
    text: '番号と名前を打った札。奥へ下りた者は、入口の板にこれを掛けた。',
    stack: 6,
  },
} satisfies Record<string, ItemDef>
export type ItemId = keyof typeof defs
const extra: Record<string, ItemDef> = {}
// 鍵は地域の設計で増やす。
export function addItem(id: string, d: ItemDef) {
  extra[id] = d
}
export const key = (id: string, name: string, text: string, part = 'keyIron') =>
  addItem(id, { name, kind: 'key', weight: 0.05, part, text })
export const items = defs as Record<ItemId, ItemDef>
export function itemOf(id: string): ItemDef {
  const d = (defs as Record<string, ItemDef>)[id] ?? extra[id]
  if (!d) throw Error(`品物がありません: ${id}`)
  return d
}
export const isItem = (id: string) => id in defs || id in extra
export const allItems = () => [...Object.keys(defs), ...Object.keys(extra)]
