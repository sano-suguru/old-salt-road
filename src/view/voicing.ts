import { breastplate, bounces } from './clatter'
import type { ClipName } from './samples'

// 地面の材質。落ち葉や草と藁は、足音を描き分けるためだけに使う。
export type Footing = 'earth' | 'mud' | 'wood' | 'stone' | 'grass' | 'straw'

export type Layer = {
  clip: ClipName
  gain: number
  // 発音からの遅れ（秒）
  at?: number
  // 再生の速さ。1未満で低く長くなる。
  rate?: number
  low?: number
  high?: number
  // この長さで減衰させて止める（秒）。rate を掛けた後の実時間。
  length?: number
  attack?: number
  only?: number
}
type Shape = Omit<Layer, 'clip' | 'gain'>
const use = (clip: ClipName, gain: number, shape: Shape = {}): Layer => ({ clip, gain, ...shape })

const steps: Record<Footing, ClipName> = {
  earth: 'stepEarth',
  grass: 'stepGrass',
  straw: 'stepStraw',
  mud: 'stepMud',
  stone: 'stepStone',
  wood: 'stepWood',
}
const hard = (ground: Footing) => ground === 'stone' || ground === 'wood'

// 死者が襲う直前に、口をふさいだ蝋が割れる。種別ごとの声より先に聞こえ、
// 襲っていない死者や環境の物音では使わない。
const wax = use('crack', 0.65, { rate: 1.25 })

// 攻撃の予告。頭が鋭く方向の分かる音を最初に置き、互いに別の録音を主に使う。
export const omens: Record<string, Layer[]> = {
  呻き声: [wax, use('moan', 0.74, { at: 0.03, attack: 0.02, length: 0.95 })],
  肘が鳴る: [
    wax,
    use('bone', 0.76, { at: 0.1, only: 1 }),
    use('dragBody', 0.43, { at: 0.12, length: 0.6 }),
  ],
  荒い息: [
    wax,
    use('breath', 0.84, { at: 0.04, only: 4, length: 0.8 }),
    use('bark', 0.35, { at: 0.08, rate: 0.75, only: 0 }),
  ],
  鎖の音: [
    wax,
    use('chain', 0.7, { at: 0.03, length: 0.9 }),
    use('wheeze', 0.4, { at: 0.15, rate: 0.8, length: 0.8 }),
  ],
  息を吸う: [use('gasp', 0.8, { rate: 0.85, only: 0 }), use('crack', 0.28, { at: 0.42 })],
  歯軋り: [
    use('chew', 0.55, { rate: 1.25, length: 0.55 }),
    use('bark', 0.72, { rate: 0.85, length: 0.6, only: 1 }),
  ],
  背を縮める: [
    use('leather', 0.55, { length: 0.6 }),
    use('bone', 0.46, { at: 0.08, rate: 0.9 }),
    use('bark', 0.69, { at: 0.2, rate: 0.7, length: 0.65 }),
  ],
  籠が軋む: [
    use('stepStraw', 0.7, { rate: 0.7 }),
    use('leather', 0.8, { at: 0.12, rate: 0.75, length: 0.9 }),
    use('troll', 0.45, { at: 0.1, rate: 1.2, length: 1.1 }),
  ],
  縄が張る: [
    use('ratchet', 0.5, { rate: 0.7, length: 0.6, low: 2600 }),
    use('bow', 0.72, { at: 0.55, rate: 0.6 }),
  ],
  鉄輪が鳴る: [use('collar', 0.75, { rate: 0.55 }), use('snarl', 0.75, { at: 0.02, length: 0.75 })],
  甲冑が軋む: [
    use('screech', 0.56, { rate: 0.85, length: 1.25 }),
    use('plate', 0.7, { at: 0.02 }),
    use('grate', 0.33, { at: 0.35, rate: 0.7, length: 1 }),
  ],
  唸り声: [use('beast', 0.85, { rate: 0.85, length: 1.1 })],
  棒を振り上げる: [
    use('troll', 0.77, { length: 1.3 }),
    use('swing', 0.43, { at: 0.75, rate: 0.55 }),
  ],
  石が擦れる: [use('grind', 0.75, { rate: 1.15, length: 0.7 }), use('claw', 0.4, { at: 0.05 })],
  牙を剥く: [use('hiss', 0.95, { rate: 1.1, length: 0.75, attack: 0.01 })],
  水草が揺れる: [
    use('splash', 0.7, { only: 0 }),
    use('gurgle', 0.55, { at: 0.1, length: 1 }),
    use('snort', 0.55, { at: 0.3, rate: 0.75, length: 0.9 }),
  ],
  掛け金が鳴る: [use('latch', 0.54), use('latch', 0.51, { at: 0.24, rate: 0.9 })],
  翼をたたむ: [
    use('wing', 0.79, { rate: 1.1 }),
    use('shriek', 0.66, { at: 0.42, length: 1.05 }),
    use('hide', 0.48, { at: 0.3, rate: 0.85 }),
  ],
  翼を広げる: [
    use('claw', 0.68, { only: 0 }),
    use('grind', 0.63, { rate: 1.2, length: 0.8, high: 200 }),
    use('claw', 0.54, { at: 0.24, only: 2 }),
  ],
  蹄が地面を掻く: [use('paw', 0.76), use('snort', 0.48, { at: 0.35, rate: 0.85, length: 0.65 })],
  頭が持ち上がる: [
    use('lizard', 0.55, { rate: 0.85, length: 0.95 }),
    use('hiss', 0.6, { at: 0.1, rate: 0.8, length: 0.85, attack: 0.2 }),
  ],
  棒が地面を叩く: [
    use('chop', 0.59, { rate: 0.55 }),
    use('bodyfall', 0.49, { rate: 0.6, only: 0 }),
    use('chop', 0.59, { at: 0.68, rate: 0.52 }),
    use('bodyfall', 0.49, { at: 0.68, rate: 0.55, only: 1 }),
  ],
  鎖を引く: [
    use('chainDrag', 0.74, { length: 1.35 }),
    use('growl', 0.32, { at: 0.2, length: 1.1 }),
  ],
}

// 倒した死者と同じ録音を環境の物音に使うと危険と誤解する。ambience.ts も別の群を選ぶ。
const voices: Record<string, Layer[]> = {
  // 襲っていない敵の気配
  喉が鳴る: [use('throat', 0.55, { rate: 0.85, attack: 0.15 })],
  床を引っ掻く: [
    use('scratch', 0.55, { rate: 0.8 }),
    use('dragBody', 0.35, { at: 0.35, rate: 0.85 }),
  ],
  浅い息: [
    use('breath', 0.5, { only: 1, attack: 0.08 }),
    use('breath', 0.42, { at: 0.62, only: 2, rate: 0.9, attack: 0.08 }),
  ],
  鎖帷子が擦れる: [use('mail', 0.6, { rate: 0.9 }), use('leather', 0.25, { at: 0.2, rate: 0.8 })],
  肉をすする: [
    use('gore', 0.45, { rate: 0.8 }),
    use('chew', 0.55, { at: 0.2, rate: 0.85, low: 5000 }),
  ],
  水がしたたる: [
    use('drop', 0.5, { only: 0, rate: 0.85 }),
    use('drop', 0.42, { at: 0.41, only: 1, rate: 0.75 }),
    use('drop', 0.34, { at: 0.93, only: 0, rate: 0.95 }),
  ],
  遠い唸り: [use('howl', 0.4, { rate: 0.72, low: 1600, attack: 0.3 })],
  首輪の音: [use('collar', 0.38, { rate: 0.85 }), use('rush', 0.4, { rate: 1.15 })],
  車を引く: [use('wagon', 0.55, { rate: 0.75, attack: 0.15 }), use('growl', 0.2, { rate: 0.8 })],
  低い寝息: [use('snort', 0.5, { rate: 0.55, low: 1800, attack: 0.3 })],
  石の軋み: [use('grind', 0.45, { rate: 0.75, attack: 0.15 })],
  遠い蹄: [
    use('hoof', 0.55, { low: 1500, rate: 0.85, only: 2 }),
    use('hoof', 0.45, { at: 0.34, low: 1500, rate: 0.8, only: 3 }),
    use('hoof', 0.5, { at: 0.72, low: 1500, rate: 0.85, only: 2 }),
    use('hoof', 0.4, { at: 1.07, low: 1500, rate: 0.8, only: 3 }),
  ],
  水の下の息: [use('gurgle', 0.6, { rate: 0.6, low: 1400, attack: 0.2 })],
  皮膜が鳴る: [use('hide', 0.5, { rate: 0.7, low: 3000 })],
  鱗が擦れる: [
    use('dragBody', 0.4, { rate: 1.3, high: 900 }),
    use('hiss', 0.2, { at: 0.25, rate: 0.7, length: 1.1, attack: 0.3 }),
  ],
  石像の寝息: [use('snort', 0.4, { rate: 0.7 }), use('grind', 0.22, { rate: 0.6, attack: 0.3 })],
  窓の外の息: [
    use('breath', 0.75, { only: 5, rate: 0.8 }),
    use('breath', 0.6, { at: 0.85, only: 0, rate: 0.75 }),
  ],
  // 敵の動き
  首が鳴る: [use('bone', 0.6, { only: 2 }), use('bone', 0.4, { at: 0.13, rate: 0.8, only: 1 })],
  骨が鳴る: [
    use('bone', 0.75, { rate: 0.85 }),
    use('bone', 0.55, { at: 0.38 }),
    use('cloth', 0.35, { at: 0.2 }),
  ],
  骨を噛む: [
    use('bone', 0.6, { only: 5 }),
    use('chew', 0.6, { at: 0.1 }),
    use('bone', 0.45, { at: 0.55, only: 1, rate: 0.9 }),
  ],
  魚を噛む: [use('chew', 0.7, { rate: 1.05 }), use('gore', 0.45, { at: 0.15, rate: 1.15 })],
  吠え声: [use('woof', 0.95, { only: 0 }), use('snarl', 0.45, { at: 0.2, length: 0.7 })],
  掛け金が外れる: [use('latch', 0.75), use('bolt', 0.7, { at: 0.12, length: 0.6 })],
  大きな羽音: [use('wing', 0.95, { rate: 0.8 }), use('hide', 0.3, { at: 0.05, rate: 0.7 })],
  重い着地: [
    use('bodyfall', 0.95, { rate: 0.55, only: 0 }),
    use('rubble', 0.5, { at: 0.08 }),
    use('hide', 0.4, { at: 0.2, rate: 0.7 }),
  ],
  石畳に着地: [
    use('rock', 0.85, { rate: 1.1 }),
    use('claw', 0.45, { at: 0.1 }),
    use('rubble', 0.35, { at: 0.12, only: 1 }),
  ],
  爪が石を掻く: [
    use('claw', 0.6),
    use('scratch', 0.6, { at: 0.12, rate: 1.1, high: 600 }),
    use('claw', 0.5, { at: 0.72 }),
    use('claw', 0.42, { at: 1.25, rate: 0.9 }),
  ],
  水しぶき: [use('plunge', 0.75), use('splash', 0.5, { at: 0.04 })],
  着水音: [use('plunge', 0.82, { rate: 0.75 }), use('bodyfall', 0.42, { rate: 0.6, low: 900 })],
  // 打撃と着弾
  振りかぶる: [use('swing', 0.5), use('cloth', 0.25, { rate: 1.1 })],
  押し返す: [use('punch', 0.7, { rate: 0.85 }), use('cloth', 0.4, { at: 0.03 })],
  肉を打つ: [use('punch', 0.9), use('gore', 0.3, { at: 0.02, length: 0.3 })],
  負傷: [
    use('punch', 0.85, { rate: 0.9 }),
    use('gore', 0.35, { at: 0.03, length: 0.45 }),
    use('hurt', 0.5, { at: 0.1, rate: 0.9 }),
  ],
  攻撃を受ける: [use('iron', 0.59), use('chop', 0.34, { rate: 1.2, length: 0.2 })],
  倒れる: [use('bodyfall', 0.9), use('cloth', 0.35, { at: 0.12 })],
  甲冑が鳴る: [use('plate', 0.9), use('iron', 0.25, { length: 0.35 })],
  甲冑が崩れる: [
    use('plate', 0.62, { only: 0 }),
    use('mail', 0.38, { at: 0.1, length: 0.7 }),
    use('plate', 0.7, { at: breastplate, only: 2 }),
    use('bodyfall', 0.4, { at: breastplate, only: 1, length: 0.45 }),
    use('plate', 0.57, { at: bounces[0], rate: 1.25, only: 3 }),
    use('plate', 0.38, { at: bounces[1], rate: 1.35, only: 4 }),
    use('plate', 0.27, { at: bounces[2], rate: 1.3, only: 2, length: 0.4 }),
  ],
  石肌が欠ける: [
    use('chip', 0.85, { high: 350 }),
    use('rubble', 0.55, { at: 0.06, only: 1, high: 400 }),
  ],
  石に大槌が弾かれる: [use('iron', 0.68, { rate: 0.7 }), use('chip', 0.5, { rate: 0.85 })],
  石壁にひびが走る: [use('rock', 0.8), use('rubble', 0.6, { at: 0.2 })],
  石が崩れる: [use('rock', 0.75, { rate: 0.75 }), use('rubble', 0.7, { at: 0.12, only: 3 })],
  石が落ちる: [use('chip', 0.6, { rate: 0.8 }), use('rubble', 0.6, { at: 0.25, only: 1 })],
  石が砕ける: [use('chip', 0.85), use('rubble', 0.4, { at: 0.05, only: 1 })],
  石を積む: [
    use('rock', 0.5, { rate: 1.2, length: 0.4 }),
    use('grind', 0.35, { at: 0.35, length: 0.8 }),
  ],
  投石: [use('swing', 0.65, { rate: 1.2 }), use('leather', 0.3, { length: 0.3 })],
  放つ: [use('bow', 0.8), use('swing', 0.3, { at: 0.03, rate: 1.7 })],
  着弾: [use('punch', 0.65, { rate: 1.1 })],
  土への着弾: [use('arrowSoft', 0.75, { only: 0, rate: 0.9, low: 1300, length: 0.26 })],
  木への着弾: [use('arrowWood', 0.85)],
  石への着弾: [
    use('claw', 0.75, { only: 1, rate: 1.4, high: 1500 }),
    use('chip', 0.35, { high: 1800, length: 0.2 }),
  ],
  鉄への着弾: [use('iron', 0.8, { rate: 1.05, length: 0.4 })],
  石の着水音: [use('drop', 0.75, { rate: 0.8 }), use('splash', 0.45, { at: 0.02, only: 1 })],
  棒で水を打つ: [use('knock', 0.35), use('splash', 0.85)],
  // 戸、窓、板
  戸を開ける: [use('latch', 0.45), use('creak', 0.6, { at: 0.1, length: 1.05 })],
  戸を閉める: [use('doorShut', 0.75)],
  戸を突き開ける: [
    use('doorBang', 0.9),
    use('hinge', 0.4, { at: 0.03, rate: 0.9, length: 0.5 }),
    use('timber', 0.4, { at: 0.16, rate: 1.3, length: 0.6 }),
  ],
  戸が軋む: [use('hinge', 0.5, { rate: 0.75 }), use('creak', 0.4, { at: 0.2 })],
  鍵を回す: [use('key', 0.6), use('bolt', 0.4, { at: 0.3, length: 0.45 })],
  戸を叩く: [use('doorBang', 0.95), use('bolt', 0.25, { at: 0.03, only: 1, length: 0.2 })],
  窓を叩く: [use('knock', 0.75, { rate: 1.15 }), use('pane', 0.18, { at: 0.02, length: 0.22 })],
  木を叩く: [use('knock', 0.85, { rate: 0.9 })],
  窓が破れる: [use('glass', 0.7), use('pane', 0.75), use('splinter', 0.45, { at: 0.03 })],
  板が割れる: [use('splinter', 0.75, { only: 1 }), use('breach', 0.6, { at: 0.05, length: 1.2 })],
  // 金具と設備
  鎖: [use('chain', 0.7)],
  鎖が軋む: [use('chain', 0.6, { rate: 0.8 }), use('screech', 0.35, { at: 0.2, rate: 0.7 })],
  滑車: [
    use('ratchet', 0.7, { rate: 0.75, low: 1100 }),
    use('wheelSqueak', 0.2, { at: 0.3, rate: 0.8, low: 2200 }),
  ],
  閂: [
    use('dragWood', 0.6, { rate: 1.3, length: 0.5 }),
    use('bolt', 0.65, { at: 0.4, length: 0.5 }),
  ],
  横木: [
    use('dragWood', 0.6, { rate: 1.1, length: 0.7 }),
    use('knock', 0.6, { at: 0.6, rate: 0.8 }),
  ],
  水門: [use('grind', 0.5, { rate: 0.9 }), use('sluice', 0.75, { at: 0.25, attack: 0.4 })],
  取水板: [use('dragWood', 0.45, { length: 0.6 }), use('gurgle', 0.5, { at: 0.35 })],
  留め具を外す: [use('latch', 0.55), use('chain', 0.35, { at: 0.12, length: 0.5 })],
  留め具を戻す: [use('chain', 0.35, { length: 0.4 }), use('latch', 0.6, { at: 0.3 })],
  金槌: [use('anvil', 0.75)],
  ふいご: [use('hide', 0.55, { rate: 0.65 }), use('flare', 0.55, { at: 0.35, rate: 0.8 })],
  製材台: [use('sawing', 0.85, { high: 900 })],
  水車: [use('millwheel', 0.55, { low: 2600 }), use('millgear', 0.4, { low: 1800 })],
  織機: [use('loom', 0.75, { high: 600 })],
  前庭の鐘: [use('toll', 0.6, { rate: 0.66 })],
  遠い鐘: [use('toll', 0.34, { rate: 0.66, low: 900, attack: 0.08 })],
  頭上の鐘: [use('toll', 0.75, { rate: 0.66, low: 3000 })],
  格子の小鐘: [use('handbell', 0.9)],
  格子下の小鐘: [use('handbell', 0.88, { low: 5200 })],
  小鐘: [use('handbell', 0.9)],
  馬の鈴: [use('jingle', 0.5)],
  // 乗り物
  櫂の音: [use('oar', 0.65), use('leather', 0.2, { at: 0.1, rate: 0.7 })],
  車輪の軋み: [
    use('wagon', 0.45, { length: 0.75, attack: 0.05 }),
    use('wheelSqueak', 0.28, { rate: 0.7 }),
  ],
  流木に衝突: [use('chop', 0.8, { rate: 0.6 }), use('splash', 0.55, { at: 0.03 })],
  船底から浸水: [use('splinter', 0.6, { rate: 0.8 }), use('gurgle', 0.75, { at: 0.12 })],
  // 建築と生活
  木を打つ: [use('chop', 0.75)],
  板を打つ: [use('chop', 0.65, { rate: 1.25 }), use('iron', 0.2, { rate: 1.3, length: 0.15 })],
  梁が軋む: [use('creakLong', 0.7, { rate: 0.75 })],
  屋根が落ちる: [use('collapse', 0.95), use('timber', 0.5, { rate: 0.8 })],
  吊り木が割れる: [use('splinter', 0.75, { only: 0 }), use('timber', 0.8, { at: 0.25, rate: 0.8 })],
  灯がともる: [use('match', 0.5, { rate: 0.8 }), use('flare', 0.35, { at: 0.12 })],
  灯が消える: [
    use('flare', 0.3, { rate: 1.4, only: 2, length: 0.4 }),
    use('hide', 0.22, { rate: 1.5, high: 700 }),
  ],
  脂がはぜる: [use('ember', 0.7, { rate: 1.1 }), use('match', 0.4, { at: 0.2 })],
  薪がはぜる: [use('ember', 0.55), use('ember', 0.3, { at: 0.3, rate: 0.8 })],
  押し殺した悲鳴: [use('cloth', 0.35), use('sob', 0.65, { at: 0.05, low: 1500, only: 0 })],
  悲鳴: [use('sob', 0.95, { rate: 1.35, only: 2 }), use('hurt', 0.8, { at: 0.35, rate: 1.2 })],
  // 足元と道端の、触れると音を立てる物
  枝が折れる: [use('splinter', 0.62, { rate: 1.6, length: 0.25 })],
  カラスが飛び立つ: [
    use('wing', 0.6, { rate: 1.9, high: 500 }),
    use('bark', 0.45, { at: 0.12, rate: 1.7, high: 700, only: 2, length: 0.35 }),
    use('wing', 0.5, { at: 0.3, rate: 2.1, high: 600 }),
    use('bark', 0.4, { at: 0.62, rate: 1.6, high: 700, only: 4, length: 0.35 }),
    use('wing', 0.35, { at: 0.65, rate: 2.2, high: 700 }),
  ],
  陶器が割れる: [
    use('chip', 0.6, { rate: 1.5, high: 700 }),
    use('glass', 0.35, { at: 0.02, rate: 0.7, low: 3200 }),
    use('rubble', 0.25, { at: 0.12, rate: 1.7, high: 900, length: 0.5 }),
  ],
  鎖を引く吠え声: [
    use('chain', 0.6, { length: 0.8 }),
    use('woof', 0.95, { at: 0.08, only: 1 }),
    use('snarl', 0.5, { at: 0.35, length: 0.8 }),
    use('chain', 0.4, { at: 0.75, rate: 1.1, length: 0.5 }),
  ],
  炉が沈む: [
    use('flare', 0.6, { rate: 0.55 }),
    use('collapse', 0.45, { at: 0.5, rate: 0.6, low: 900 }),
    use('grind', 0.4, { at: 1.2, rate: 0.6, attack: 0.3 }),
    use('ember', 0.5, { at: 1.6, rate: 0.7 }),
  ],
  水を飲む: [use('drink', 0.55)],
  水を汲む: [use('splash', 0.5, { only: 2 }), use('gurgle', 0.45, { at: 0.2 })],
  落水: [use('plunge', 0.5, { rate: 0.9 }), use('drop', 0.3, { at: 0.5 })],
  落水音: [use('plunge', 0.5, { rate: 0.9 }), use('drop', 0.3, { at: 0.5 })],
  // 幻。攻撃の予告に使う群は使わない。
  名を呼ぶ声: [use('whisper', 0.6)],
  誰かの祈り: [use('prayer', 0.4, { attack: 0.4 })],
}

// 足運びは材質で変わる。grade は一歩ごとの揺れ（-1〜1）。
function footfall(name: string, ground: Footing, grade: number): Layer[] | undefined {
  const step = steps[ground]
  switch (name) {
    case '足音':
      return [
        use(step, 0.5, { rate: 1 + grade * 0.04 }),
        // 板は時々だけ軋む。
        ...(ground === 'wood' && grade > 0.72 ? [use('boardCreak', 0.22, { at: 0.05 })] : []),
      ]
    case '水音':
      return [use('stepWater', 0.55, { rate: 0.95 + grade * 0.05 }), use('stepMud', 0.2)]
    case '足を引きずる':
      return [
        use(step, 0.45, { rate: 0.85 }),
        use('drag', 0.5, { at: 0.12, rate: 0.95 + grade * 0.08, length: 0.65 }),
      ]
    case '具足の音':
      return [use(step, 0.5, { rate: 0.8 }), use('gear', 0.5, { at: 0.03, rate: 0.9 })]
    case '駆け足':
      return hard(ground)
        ? [use(step, 0.6, { rate: 1.05 })]
        : [use('rush', 0.65), use(step, 0.25, { rate: 1.2, length: 0.2 })]
    case '蹄の音':
      return hard(ground)
        ? [use('hoof', 0.8, { rate: 0.95 })]
        : [use('hoof', 0.6, { rate: 0.7, low: 1300 }), use(step, 0.4, { rate: 0.7 })]
    default:
      return undefined
  }
}

export function voicing(name: string, ground: Footing = 'earth', grade = 0) {
  return footfall(name, ground, grade) ?? omens[name] ?? voices[name]
}

export const voicedNames = [
  ...Object.keys(omens),
  ...Object.keys(voices),
  '足音',
  '水音',
  '足を引きずる',
  '具足の音',
  '駆け足',
  '蹄の音',
]
