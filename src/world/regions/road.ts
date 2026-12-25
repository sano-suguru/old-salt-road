import type { Region } from '../region.ts'
import type { Site } from '../site.ts'
import { verge } from '../lay/wayside.ts'
import { wear } from './wear.ts'

const q = Math.PI / 2
// 地域の間の道端。30秒歩くうちに、必ず一つは目を引く物に出会う。
export const road: Region = {
  id: 'road',
  name: '',
  reach: 0,
  ground: () => [],
  lay(s) {
    toVillage(s)
    toCity(s)
    toField(s)
    toMarsh(s)
    toMine(s)
    toForest(s)
    toFortress(s)
    toFlower(s)
    wear(s)
  },
}
function toVillage(s: Site) {
  let v = verge(s, 'ferry-village', 0.13)
  // 道を外れないように、灯りを次の灯りが見える間隔で続ける。
  for (const [u, side] of [
    [0.1, 2.6],
    [0.2, -2.6],
    [0.3, 2.4],
    [0.38, -2.6],
    [0.5, 2.6],
    [0.6, -2.6],
    [0.7, 2.6],
    [0.79, -2.6],
    [0.88, 2.8],
  ] as const)
    verge(s, 'ferry-village', u).put('lamppost', 0, side, side > 0 ? -q : q, { lit: true })
  v.put('fenceBroken', 0, 3.4)
  v.put('fenceRail', 3, 3.6, 0.1)
  v.put('gibbet', -3, -4.8, q)
  v.put('signpost', 3.6, -2.4, 0.2)
  s.seat('perch', 'crow', v.at(-2.4, -3.2))
  s.post('oil', 'sign', '吊られた男', v.at(-3, -3.4), {
    text: '首の札に「灯りの油を盗んだ者」とある。道の灯りには、今朝の油が入っている。',
    reach: 2,
  })
  v = verge(s, 'ferry-village', 0.24)
  s.seat('pinned', 'crawler', { ...v.at(2.6, 2.9), turn: v.turn + 2 }, { mood: 'corpse' })
  v.put('cartOverturned', 1, 4, 0.5)
  v.put('crate', -2.2, 3.4, 0.4)
  v.put('potShards', -1.6, 4.6)
  v.put('corpseCloth', 3.6, 3.2, 0.9)
  s.store('salt', '横倒しの荷車', v.at(1, 3), { fixed: ['cloth*2', 'rope'], reach: 2.2 })
  s.seat('crow', 'crow', v.at(3.4, 2.4))
  v = verge(s, 'ferry-village', 0.42)
  v.put('shrineRoad', 0, -3.6, 0, { lit: true })
  v.put('flowersWhite', -1.8, -3.4)
  v.put('candles', 1.6, -2.8, 0, { lit: true })
  s.post('names', 'sign', '道端の祠', v.at(0, -3), {
    text: '旅人の名を書いた札が下がっている。新しい札の字は、まだ濡れている。',
  })
  v = verge(s, 'ferry-village', 0.58)
  v.put('bloodSpring', 0, 4, 0.3)
  v.put('fern', 2.4, 4.6)
  v.put('bones', -2, 3.2, 0.7)
  s.post('spring', 'gather', '光る湧き水', v.at(0, 3.4), {
    data: { gives: ['bloodVial'], back: 9999 },
    reach: 2,
  })
  s.post('springSign', 'sign', '獣の骨', v.at(-2, 3.2), {
    text: '兎の骨だ。肉はないのに、光る水に触れている足だけが、まだ走ろうとしている。',
  })
  v = verge(s, 'ferry-village', 0.5)
  v.put('horseSkeleton', -2, -4.4, 0.4)
  v.put('wagonWreck', 3.4, -5.4, 0.2)
  v.put('fenceRail', 7, -3.2)
  s.store('wagon', '壊れた荷馬車', v.at(3.4, -4), { fixed: ['nails*6', 'tallow'], reach: 2.2 })
  s.seat('gnaw1', 'rat', v.at(-2, -3.6))
  s.seat('gnaw2', 'rat', v.at(-1, -4))
  v = verge(s, 'ferry-village', 0.66)
  // 避難の列が襲われた跡。遺体の一つは、近づくと起きる。
  v.put('barricade', -1.4, -1.8, q + 0.2)
  v.put('barricade', 0.4, 3.2, q - 0.3)
  v.put('corpseCloth', 2.2, -3, 0.5)
  v.put('sacks', 3.4, 3.4, 0.4)
  v.put('basket', 2.6, 2.4)
  s.seat('fled', 'runner', { ...v.at(4.6, 1.5), turn: 1.1 }, { mood: 'corpse' })
  s.store('fled', '落ちた荷', v.at(3.4, 3), { table: 'barrel', reach: 2 })
  v = verge(s, 'ferry-village', 0.72)
  v.put('fenceRail', -3, -3.2)
  v.put('fenceBroken', 0, -3.4)
  v.put('handcart', 3, -3.8, 0.6)
  s.seat('carrier', 'walker', { ...v.at(6, 1.2), turn: v.turn + Math.PI }, { routine: 'carry' })
}
function toCity(s: Site) {
  let v = verge(s, 'village-city', 0.17)
  v.put('milestone', 0, -3)
  v.put('gibbet', 4, -4.6, q)
  v.put('hangedCage', -4.2, -4.8, 0.2)
  s.post('mile', 'sign', '道標', v.at(0, -2.6), {
    text: 'ローデンまで一里。下に、釘で引っかいた字がある。「戻れ」',
  })
  s.seat('cage', 'crow', v.at(-3, -3))
  v = verge(s, 'village-city', 0.27)
  // 逃げてきた家族の野営。火は、昨日まで燃えていた。
  v.put('brazier', 0, 5, 0)
  v.put('straw', -2.6, 5.6, 0.4)
  v.put('straw', 2.4, 6, -0.5)
  v.put('handcart', 4.4, 4, 0.8)
  v.put('logFallen', 0.4, 7.8, 0.1)
  v.put('cradle', -3.8, 4.2, 0.3)
  s.store('camp', '野営の荷', v.at(4.4, 4), { table: 'chest', reach: 2 })
  s.post('camp', 'sign', '揺りかご', v.at(-3.8, 4.2), {
    text: '揺りかごは空だ。毛布は、きちんと畳まれている。',
  })
  v = verge(s, 'village-city', 0.36)
  v.put('horseSkeleton', 1, 4.2, 0.6)
  v.put('wagonWreck', -4, -5, 0.4)
  v.put('bannerTorn', 3, 5.6, 0.2)
  s.store('coach', '壊れた馬車', v.at(-4, -4), { fixed: ['coin*9', 'cloak'], reach: 2.4 })
  s.seat('charger', 'charger', { ...v.at(9, -8), turn: v.turn })
  v = verge(s, 'village-city', 0.45)
  v.put('ribBroken', 0, -9, 0.3)
  v.put('vertebra', 5, -7, 0.8)
  v.put('boneSpur', -5, -6.4, 0.2)
  v.put('spade', -2, -4.6, 0.7)
  v.put('sacks', -3.2, -5, 0)
  s.store('bone', '掘りかけの穴', v.at(-2.4, -5), { fixed: ['whiteStone*2', 'pickaxe'], reach: 2 })
  s.post('bone', 'sign', '白い石', v.at(1, -5.6), {
    text: '石切り場の跡だ。切り口に、細かい管の穴が並んでいる。',
    reach: 2.4,
  })
  v = verge(s, 'village-city', 0.55)
  v.put('oakDead', 0, 6, 0)
  v.put('impaled', -2.6, 4, 0.2)
  v.put('impaled', 2.8, 4.4, -0.3)
  v.put('impaled', 5.6, 4, 0.1)
  s.post('row', 'sign', '杭の列', v.at(2.8, 4), {
    text: '杭に札が打ってある。「地鳴りの間隔を数えた者」',
    reach: 2.2,
  })
  s.seat('harpy', 'harpy', v.at(0, 6))
  v = verge(s, 'village-city', 0.66)
  v.put('trough', -2, -4, 0)
  v.put('wellhead', 1.4, -4.6, 0)
  v.put('fenceRail', 4.4, -4)
  v.put('hayStack', -5, -6, 0)
  s.post('well', 'well', '街道の井戸', v.at(1.4, -4.6), { reach: 2 })
  s.seat('drinker', 'walker', { ...v.at(0, -3), turn: v.turn - q }, { routine: 'well' })
  s.seat('next', 'runner', { ...v.at(-3.4, -8), turn: v.turn })
}
function toField(s: Site) {
  let v = verge(s, 'village-field', 0.3)
  v.put('cairn', 0, -3.4)
  v.put('spearRow', 3.6, -4.6, 0.1)
  v.put('corpseCloth', -3, -4, 0.6)
  v.put('corpseCloth', -4.4, -3, 1.1)
  s.store('scout', '布を掛けた遺体', v.at(-3, -4), { fixed: ['arrow*6', 'bandage'], reach: 2 })
  s.seat('played', 'walker', { ...v.at(-4.4, -3), turn: 0 }, { mood: 'corpse' })
  v = verge(s, 'village-field', 0.44)
  v.put('fieldKitchen', 0, 6, 0.3)
  v.put('barrel', 3.4, 5)
  v.put('crate', 3.6, 6.4, 0.3)
  v.put('chairBroken', -3, 5.4)
  s.store('kitchen', '軍の釜', v.at(0, 4.6), { fixed: ['pot', 'grain*3', 'tallow*2'], reach: 2.4 })
  s.seat('rats1', 'rat', v.at(1.4, 5))
  s.seat('rats2', 'rat', v.at(2.2, 4.4))
  v = verge(s, 'village-field', 0.58)
  v.put('siegeRam', 1, -5.4, 0.4)
  v.put('horseSkeleton', -5, -4.4, 0.9)
  v.put('bannerRed', -2.4, -3.4, 0.1)
  s.post('ram', 'sign', '破城槌', v.at(1, -4), {
    text: '城門を壊すための槌が、村へ向けて捨てられている。',
    reach: 2.6,
  })
  v = verge(s, 'village-field', 0.88)
  s.seat('charger3', 'charger', v.at(0, -14))
  v = verge(s, 'field-hill', 0.45)
  v.put('bannerTorn', 0, -3.4)
  v.put('mantlet', 2.4, 3.8, 0.3)
  v.put('boneHeap', -2, 4)
}
function toMarsh(s: Site) {
  let v = verge(s, 'field-marsh', 0.3)
  v.put('willow', 1, -7)
  v.put('boatWreck', -2, 5, 0.6)
  v.put('reeds', 1.6, 5.4)
  v.put('netRack', 4.6, 4.8, 0.2)
  s.post('boat', 'sign', '丘の上の舟', v.at(-2, 3.8), {
    text: '水辺まで、まだ遠い。舟底に、爪で掻いた跡が並んでいる。',
    reach: 2.4,
  })
  s.store('boat', '舟の荷', v.at(-2.6, 4), { fixed: ['rope', 'fish*2'], reach: 2 })
  v = verge(s, 'field-marsh', 0.48)
  v.put('stakeRow', 0, -3.4)
  v.put('stakeRow', 4, -3.6, 0.1)
  v.put('corpseHeap', -4, -6, 0.4)
  v.put('flowersPale', 2, -5)
  s.seat('flies', 'flies', v.at(-4, -5.4))
  s.seat('under', 'walker', { ...v.at(-3, -4), turn: 1 }, { mood: 'corpse' })
}
function toMine(s: Site) {
  let v = verge(s, 'marsh-mine', 0.4)
  v.put('mineCartTipped', 0, 4.4, 0.3)
  v.put('bloodPool', 1.8, 4.6)
  v.put('bloodTrough', -4, 4.6, 0)
  s.store('cart', '倒れた鉱車', v.at(0, 3.4), { fixed: ['bloodVial', 'charcoal*3'], reach: 2.2 })
  s.seat('leech1', 'leech', v.at(1.8, 4.6))
  s.seat('leech2', 'leech', v.at(2.6, 5))
  v = verge(s, 'marsh-mine', 0.9)
  v.put('boulder2', -3, -9)
  s.seat('troll3', 'troll', { ...v.at(0, -13), turn: v.turn })
  v = verge(s, 'marsh-mine', 0.62)
  v.put('tagBoard', 0, -4.4)
  v.put('graveMound', 3.4, -5, 0.1)
  v.put('graveMound', 5.4, -5.2, -0.1)
  v.put('graveCross', 5.4, -6.4)
  s.post('tags', 'sign', '坑夫の札掛け', v.at(0, -3.4), {
    text: '掛かっている札は7枚分の釘だけ。釘は、毎日磨かれている。',
    reach: 2.2,
  })
}
function toForest(s: Site) {
  let v = verge(s, 'mine-forest', 0.2)
  v.put('kiln', 0, -6, 0)
  v.put('woodpile', 4, -5, 0.1)
  v.put('stump', -4, -5)
  v.put('stump', -5.4, -3.6)
  s.store('kiln', '炭焼き窯', v.at(0, -4), { fixed: ['charcoal*5', 'hatchet'], reach: 2.6 })
  v = verge(s, 'mine-forest', 0.38)
  v.put('effigy', 0, 3.8, 0.2)
  v.put('effigy', 3, 4.4, -0.2)
  v.put('effigy', -3, 4.6, 0.4)
  v.put('hairStrand', 0, -4)
  s.post('dolls', 'sign', '藁と髪の人形', v.at(0, 3), {
    text: '人形は五つの村人だ。一つだけ、まだ顔が編まれていない。',
    reach: 2.2,
  })
  s.seat('hound1', 'hound', v.at(9, 9))
  s.seat('hound2', 'hound', v.at(11, 8))
  v = verge(s, 'mine-forest', 0.55)
  v.put('logHollow', 0, 4.6, 0.3)
  v.put('mushroomBig', 2.8, 5)
  v.put('mushroomRing', -3, 4.4)
  s.post('mushroom', 'gather', 'キノコ', v.at(-3, 4.4), { data: { gives: ['mushroom*2'] } })
  s.seat('stag', 'stag', v.at(-6, 12))
}
function toFortress(s: Site) {
  let v = verge(s, 'city-fortress', 0.42)
  v.put('toothRow', 0, -6, 0.1)
  v.put('toothRow', 6.4, -6.6, -0.1)
  v.put('ballista', -6, -6, 0.4)
  s.post('teeth', 'sign', '白い石垣', v.at(2, -4.6), {
    text: '石垣の石は、どれも根が深い。噛み合わせるように並んでいる。',
    reach: 2.6,
  })
  v = verge(s, 'city-fortress', 0.6)
  v.put('watchPost', 0, 7, 0)
  v.put('spearRow', 4, 4.8)
  s.store('post', '見張り小屋の箱', v.at(0, 7), { table: 'soldier', reach: 3 })
  s.seat('guard1', 'armored', { ...v.at(2, 0), turn: v.turn + Math.PI })
  s.seat('guard2', 'armored', { ...v.at(2, 1.3), turn: v.turn + Math.PI })
  // 乗り手を失った軍馬が、城塞の前の草地を回り続けている。
  v = verge(s, 'city-fortress', 0.84)
  s.seat('charger2', 'charger', v.at(0, 13))
  v = verge(s, 'fortress-forest', 0.2)
  v.put('boulder1', 3, 8)
  v.put('corpseHeap', -2, 9, 0.4)
  s.seat('troll2', 'troll', { ...v.at(0, 12), turn: v.turn })
  v = verge(s, 'fortress-forest', 0.5)
  v.put('cage', 0, 4, 0.2)
  v.put('chainPost', 2.4, 4)
  v.put('bones', -2, 4)
  s.post('cage', 'sign', '獣の檻', v.at(0, 3), {
    text: '檻の格子は、内側へ曲がっている。何かが、入ろうとした。',
    reach: 2,
  })
  s.seat('wolf', 'wolf', v.at(-8, 10))
}
function toFlower(s: Site) {
  let v = verge(s, 'mine-flower', 0.24)
  v.put('bridgeStone', 0, -8, q)
  v.put('saint', 0, 4.4, -q)
  v.put('candles', 1.4, 3.6, 0, { lit: true })
  s.post('saint', 'sign', '手のない像', v.at(0, 3.4), {
    text: '像の手だけが、丁寧に外されている。台座に「返します」とある。',
    reach: 2,
  })
  v = verge(s, 'mine-flower', 0.42)
  v.put('barricade', 0, -3, 0.2)
  v.put('boulder0', 2, 3)
  v.put('corpseHeap', 5, 6, 0.3)
  s.seat('troll', 'troll', { ...v.at(6, 9), turn: v.turn })
  s.store('troll', '石の間の荷', v.at(5, 4.6), { fixed: ['coin*11', 'mail'], reach: 2.2 })
  v = verge(s, 'mine-flower', 0.6)
  v.put('ribbonPole', 0, -3.6)
  v.put('ribbonPole', 6, 3.8, 0.4)
  v.put('flowersWhite', 1.6, -4.4)
  v.put('flowersWhite', 7.4, 4.8)
  v = verge(s, 'field-flower', 0.24)
  v.put('fistRock', 0, 8, 0.4)
  v.put('horseSkeleton', -4, -4, 0.3)
  s.seat('stag1', 'stag', v.at(9, 13))
  v = verge(s, 'field-flower', 0.42)
  v.put('prayerSeat', 0, -3.8, 0, { lit: true })
  v.put('stoneSteps', -4, -6, 0)
  v.put('cairn', 3.4, -4)
  s.post('seat', 'sign', '路傍の座', v.at(0, -3), {
    text: '膝の形に、石がへこんでいる。向きは、花の丘だ。',
    reach: 2,
  })
  v = verge(s, 'field-flower', 0.6)
  v.put('tentB', 0, 7, 0.5)
  v.put('brazier', 3.6, 4.6)
  v.put('corpseCloth', -3, 4.6, 0.4)
  s.store('deserter', '脱走兵の荷', v.at(0, 6), { fixed: ['bolt*8', 'crossbow'], reach: 2.4 })
  s.post('deserter', 'sign', '天幕の布', v.at(-3, 4), {
    text: '「花の見える所まで来た。もう旗は見えない」と、布の内側に書いてある。',
    reach: 2,
  })
  v = verge(s, 'field-flower', 0.76)
  v.put('ribbonPole', 0, 3.6)
  v.put('flowersPale', 2, 4.4)
}
