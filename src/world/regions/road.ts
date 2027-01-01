import type { Region } from '../region.ts'
import type { Site } from '../site.ts'
import { keeper, lamp } from '../lay/lamp.ts'
import { along, verge } from '../lay/wayside.ts'
import { spanLong } from '../../art/forms/village-pipes.ts'
import { camps, trodden } from './camps.ts'
import { wakes } from './wakes.ts'
import { wear } from './wear.ts'

const q = Math.PI / 2
// 地域の間の道端。30秒歩くうちに、必ず一つは目を引く物に出会う。
export const road: Region = {
  id: 'road',
  name: '',
  reach: 0,
  ground: () => trodden,
  lay(s) {
    toVillage(s)
    toCity(s)
    toField(s)
    toMarsh(s)
    toMine(s)
    toForest(s)
    toFortress(s)
    toFlower(s)
    camps(s)
    wear(s)
    seep(s)
    rests(s)
  },
}
// 目を覚ます所のすぐ脇で、地面の下を通る神の血が土の上へ浮いている。
function seep(s: Site) {
  for (const w of Object.values(wakes).flat()) {
    s.put('bloodVein', w.x + Math.sin(w.turn) * 2.3, w.y - Math.cos(w.turn) * 2.3, {
      turn: w.turn + 0.2,
    })
    s.put('stainD', w.x - Math.cos(w.turn) * 0.5, w.y - Math.sin(w.turn) * 0.5, { turn: w.turn })
  }
}
function toVillage(s: Site) {
  let v = verge(s, 'ferry-village', 0.13)
  // 道を外れないように、灯りを次の灯りが見える間隔で続ける。
  for (const [u, side, kind] of [
    [0.1, 2.6, 'lampOld'],
    [0.2, -2.6, 'lampBlood'],
    [0.3, 2.4, 'lampBlood'],
    [0.38, -2.6, 'lampOld'],
    [0.5, 2.6, 'lampBlood'],
    [0.6, -2.6, 'lampBlood'],
    [0.7, 2.6, 'lampOld'],
    [0.79, -2.6, 'lampBlood'],
    [0.88, 2.8, 'lampBlood'],
  ] as const)
    verge(s, 'ferry-village', u).put(kind, 0, side, side > 0 ? -q : q)
  v.put('fenceBroken', 0, 3.4)
  v.put('fenceRail', 3, 3.6, 0.1)
  v.put('gibbet', -3, -4.8, q)
  v.put('signpost', 3.6, -2.4, 0.2)
  s.seat('perch', 'crow', v.at(-2.4, -3.2))
  s.post('oil', 'sign', '吊られた男', v.at(-3, -3.4), {
    text: '首の札に「灯りの袋を切った者」とある。道の灯りの袋には、今朝の血が入っている。',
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
  s.post('spring', 'gather', '光る湧き水', v.at(0, 3.9), {
    data: { gives: ['bloodVial'], back: 9999, verb: '汲む' },
    reach: 2.4,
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
  shipped(s)
}
// 管が通る所の、道の中心から右への距離。
const aside = (u: number) => (u < 0.29 ? -7 : u < 0.313 ? -4.2 : 3.9)
// 村から港へ血を送った管。道の北を通り、一度だけ道をまたぐ。途中で落ち、今は何も流れない。
function shipped(s: Site) {
  const id = 'ferry-village',
    spot = (u: number) => {
      const { x, y, turn } = along(id, u),
        b = aside(u)
      return { x: x - b * Math.sin(turn), y: y + b * Math.cos(turn) }
    }
  const posts = [spot(0.075)]
  for (let u = 0.075; u < 0.335; u += 0.0004) {
    const last = posts.at(-1)!,
      p = spot(u),
      far = Math.hypot(p.x - last.x, p.y - last.y)
    if (far < spanLong) continue
    // 管の長さは決まっているので、次の柱はちょうどその先に立てる。
    posts.push({
      x: last.x + ((p.x - last.x) / far) * spanLong,
      y: last.y + ((p.y - last.y) / far) * spanLong,
    })
  }
  posts.forEach((p, i) => {
    s.put(i ? 'pipePost' : 'pipeEnd', p.x, p.y, { turn: i * 1.7 })
    const next = posts[i + 1]
    // 段差のある所と、柱の抜けた所では落ちている。
    if (!next || i === 5 || Math.abs(s.ground(p.x, p.y) - s.ground(next.x, next.y)) > 1.2) return
    s.put('pipeSpanDry', p.x, p.y, {
      z: (s.ground(p.x, p.y) + s.ground(next.x, next.y)) / 2,
      turn: Math.atan2(next.y - p.y, next.x - p.x),
    })
  })
  const mouth = posts[0]!
  s.post('shipped', 'sign', '管の口', s.at(mouth.x, mouth.y + 1.2), {
    text: '木札に「都行き。樽が満ちたら閉じること」とある。口は、開いたまま乾いている。',
    reach: 2.2,
  })
}
function toCity(s: Site) {
  s.seat('thatcher', 'thatcher', { ...s.at(604, 206), turn: -0.02 })
  s.post('mound', 'sign', '黒い草の山', s.at(606.4, 209.6), {
    text: '森の草と同じ黒さで、家ほどの高さに積み上がっている。先を尖らせた長い骨が、何本も横たわる。下の土だけが、温かい。',
    reach: 2.6,
  })
  let v = verge(s, 'village-city', 0.17)
  v.put('milestone', 0, -3)
  v.put('gibbet', 4, -4.6, q)
  v.put('hangedCage', -4.2, -4.8, 0.2)
  s.post('mile', 'sign', '道しるべ', v.at(0, -2.6), {
    text: 'ローデンは、この先。下に、釘で引っかいた字がある。「戻れ」',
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
  v = verge(s, 'village-city', 0.76)
  // 道の真ん中に据えた食卓。二人は、食べ終えることができない。
  v.put('tableLong', 0, 0.6, q)
  v.put('chairBroken', -2.2, 2.8, 0.7)
  v.put('candles', 1.4, 3, 0, { lit: true })
  v.put('fenceBroken', -1, 4.8)
  s.seat('supper1', 'walker', { ...v.at(-1.5, 0.3), turn: v.turn }, { routine: 'sit' })
  s.seat('supper2', 'walker', { ...v.at(1.6, 0.8), turn: v.turn + Math.PI }, { routine: 'sit' })
  s.post('supper', 'sign', '道の真ん中の食卓', v.at(0, 0.6), {
    text: '皿が六枚並んでいる。どれも空なのに、匙だけが、休みなく動かされた跡でつやを帯びている。',
    reach: 2.4,
  })
  v = verge(s, 'village-city', 0.82)
  v.put('stump', 0, -3.4)
  v.put('coffin', 2.6, -4.2, 0.3)
  v.put('coffinOpen', 4.6, -4.8, -0.2)
  v.put('handcart', 7, -4, 0.4)
  s.store('coffins', '荷車の棺', v.at(4.6, -4), { fixed: ['cloth*2', 'coin*4'], reach: 2.2 })
  s.post('coffins', 'sign', '棺の蓋', v.at(2.6, -3.6), {
    text: '蓋の内側に、都から運び出した日が書いてある。その下に、別の字で「夜、身内の声がしても戸を開けるな」とある。',
    reach: 2,
  })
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
  // 関所が開くのを待った人の列。
  v = verge(s, 'village-field', 0.8)
  v.put('handcart', -9, 3.4, q + 0.2)
  v.put('sacks', -7.2, 4.6, 0.3)
  v.put('cartOverturned', -2, 4.2, 0.2)
  v.put('barrel', 0.8, 5.4)
  v.put('stool', 1.4, 3)
  v.put('wagonWreck', 6, 4, 0.1)
  v.put('horseSkeleton', 10, 3.8, 0.2)
  v.put('milestone', 4, -3)
  v.put('basket', -5.2, 3.2)
  s.seat('queue', 'walker', { ...v.at(-4.6, 2.8), turn: v.turn }, { routine: 'stand' })
  s.store('queue', '先頭の荷車', v.at(6, 3), { fixed: ['grain*2', 'cloth', 'candle'], reach: 2.4 })
  s.post('queue', 'sign', '荷車の列', v.at(-2, 3), {
    text: '荷車が、関所へ向かって並んでいる。車輪にはどれも草が絡み、いちばん後ろの荷車にだけ、新しい轍がある。',
    reach: 2.4,
  })
  v = verge(s, 'field-hill', 0.45)
  v.put('bannerTorn', 0, -3.4)
  v.put('mantlet', 2.4, 3.8, 0.3)
  v.put('boneHeap', -2, 4)
  v = verge(s, 'village-field', 0.735)
  v.put('stakeRow', 0, 3.6)
  v.put('barrel', -2.6, 5.2)
  v.put('corpseCloth', 2, 4.4, 0.4)
  v.put('thornTree', 5, 6)
  s.seat('drummer', 'walker', { ...v.at(-2, 4.2), turn: v.turn - q }, { mood: 'corpse' })
  s.store('drummer', '太鼓を抱えた兵', v.at(2, 4.4), { fixed: ['salve', 'arrow*3'], reach: 2 })
  s.post('drummer', 'sign', '塞がれた耳', v.at(2, 3.6), {
    text: '兵の耳には、蝋が詰めてある。それでも指は、丘の巻き上げ機が鳴るたびに、膝を叩いている。',
    reach: 2,
  })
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
  v = verge(s, 'field-marsh', 0.72)
  v.put('scarecrow', 0, -4, 0.2)
  v.put('reeds', 2.6, -5)
  v.put('eelTrap', -2.4, -4.6, 0.5)
  v.put('willow', -6, -8)
  s.store('eel', '乾いた畑の罠籠', v.at(-2.4, -4), { fixed: ['fish', 'cloth'], reach: 2 })
  s.post('tide', 'sign', '案山子の胸', v.at(0, -3.2), {
    text: '服の胸の高さまで、泥が輪になって乾いている。輪は幾重にもあり、間はどれも指一本分だ。水は毎晩、ここまで来て帰っていく。',
    reach: 2,
  })
}
function toMine(s: Site) {
  let v = verge(s, 'marsh-mine', 0.4)
  v.put('sledgeTipped', 0, 4.4, 0.3)
  v.put('bloodPool', 1.8, 4.6)
  v.put('bloodTrough', -4, 4.6, 0)
  s.store('cart', '倒れた橇', v.at(0, 3.4), { fixed: ['bloodVial', 'charcoal*3'], reach: 2.2 })
  s.seat('leech1', 'leech', v.at(1.8, 4.6))
  s.seat('leech2', 'leech', v.at(2.6, 5))
  v = verge(s, 'marsh-mine', 0.8)
  v.put('boulder2', -3, -9)
  s.seat('troll3', 'troll', { ...v.at(0, -13), turn: v.turn })
  v = verge(s, 'marsh-mine', 0.62)
  v.put('tagBoard', 0, -4.4)
  v.put('graveMound', 3.4, -5, 0.1)
  v.put('graveMound', 5.4, -5.2, -0.1)
  v.put('graveMark', 5.4, -6.4)
  s.post('tags', 'sign', '坑夫の札掛け', v.at(0, -3.4), {
    text: '札はなく、7枚分の釘だけが残っている。釘は、毎日磨かれている。',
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
    text: '人形は五つ。どれも村人の姿だ。一つだけ、まだ顔が編まれていない。',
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
  let v = verge(s, 'city-fortress', 0.315)
  v.put('lampEmpty', 0, -3, q)
  v.put('bench', 2.6, -3.6)
  v.put('fenceBroken', -3.4, -3.8, 0.1)
  v.put('leafPile', 4.4, -4)
  v.put('bushRed', -5.6, -5)
  s.post('blind', 'sign', '消えた灯り', v.at(0, -2.4), {
    text: '灯りの袋が切り取られ、管の口が布で縛ってある。管の中の血は、まだ温かい。袋は、城塞の方を向いた側から切られている。',
    reach: 2.2,
  })
  v = verge(s, 'city-fortress', 0.42)
  v.put('toothRow', 0, -6, 0.1)
  v.put('toothRow', 6.4, -6.6, -0.1)
  v.put('ballista', -6, -6, 0.4)
  s.post('teeth', 'sign', '白い石垣', v.at(2, -4.6), {
    text: '石垣の石は、どれも根が深い。噛み合わせるように並んでいる。',
    reach: 2.6,
  })
  deserters(s)
  v = verge(s, 'city-fortress', 0.6)
  v.put('watchPost', 0, 7, 0)
  v.put('spearRow', 4, 4.8)
  v.put('coffer', 1.9, 6.4, 1.4)
  s.store('post', '見張り小屋の箱', v.at(1.9, 6.4), { table: 'soldier', reach: 2 })
  s.seat('guard1', 'armored', { ...v.at(2, 0), turn: v.turn + Math.PI })
  s.seat('guard2', 'armored', { ...v.at(2, 1.3), turn: v.turn + Math.PI })
  // 乗り手を失った軍馬が、城塞の前の草地を回り続けている。
  v = verge(s, 'city-fortress', 0.84)
  s.seat('charger2', 'charger', v.at(0, 13))
  v = verge(s, 'city-fortress', 0.76)
  const post = v.at(0, -3)
  lamp(s, 'lampFort', post.x, post.y, v.turn + q)
  keeper(s, 'lampFort', post.x, post.y, v.turn + q)
  s.post('keeper', 'sign', '灯りの柱の札', v.at(1.6, -4), {
    text: '「点灯の役。任期は次の者が来るまで」。名前は一人分しか書かれていない。',
    reach: 2,
  })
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
  v = verge(s, 'city-fortress', 0.8)
  v.put('mantlet', 0, -3.8, 0.1)
  v.put('corpseHeap', 3.4, -4.6, 0.6)
  v.put('stump', -3, -4.4)
  v.put('bundle', 1.8, -4.5, 0.4)
  s.store('shade', '衝立の陰の荷', v.at(1.8, -4.5), { fixed: ['bandage', 'bolt*5'], reach: 2.2 })
  s.post('shade', 'sign', '焼けた衝立', v.at(0, -3), {
    text: '城塞の側だけが、白く焼けている。陰に隠れた形のまま、人の影が一つ、板に残っている。',
    reach: 2.2,
  })
  v = verge(s, 'fortress-forest', 0.255)
  v.put('logFallen', 0, 4.4, 0.2)
  v.put('chopBlock', 2.6, 3.6, 0.3)
  v.put('bush', -3, 5)
  s.post('axe', 'sign', '切りかけの木', v.at(0, 3.6), {
    text: '切り口の中に、木目の代わりに細い毛が詰まっている。木こりは、ここで斧を置いた。',
    reach: 2.2,
  })
}
// 城塞の見張りを捨てた4人の野営地。道に火を向け、弩砲を城塞の方へ向けたまま使っている。
function deserters(s: Site) {
  const v = verge(s, 'city-fortress', 0.39)
  s.during('!bandGone', () => v.put('campfire', -3, -7.2, 0, { lit: true }))
  s.during('bandGone', () => v.put('campfireCold', -3, -7.2))
  v.put('tentD', -7, -10.4, 0.2)
  v.put('bedroll', -4.6, -10, 1.3)
  v.put('bedroll', -1.4, -9.8, 1.7)
  v.put('palisadeStakes', -7.4, -5, 0.1)
  v.put('palisadeStakes', 3.4, -4.4, -0.15)
  v.put('sack', 0.4, -9.4, 0.5)
  v.put('barrel', -5.9, -8.6)
  v.put('wood', -5.6, -6.4, 0.4)
  s.put('chest', v.at(-0.5, -8.6).x, v.at(-0.5, -8.6).y, { turn: v.turn + q })
  s.store('band', '脱走兵の箱', v.at(-0.5, -8.6), {
    fixed: ['coin*14', 'bolt*10', 'bread*2', 'bandage*2', 'boots'],
    reach: 1.8,
  })
  for (const [who, a, b, turn] of [
    ['sergeant', -2.2, -5.7, q],
    ['axeman', -4.6, -7.6, 0.2],
    ['bolter', -2.6, -8.9, 1.9],
    ['spearman', 1.4, -5.2, 0.5],
  ] as const)
    s.seat(
      who,
      'deserter',
      { ...v.at(a, b), turn: v.turn + turn },
      { look: who, band: 'deserters' },
    )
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
  v.put('bundle', 5.4, 3.5, 1.2)
  s.store('troll', '石の間の荷', v.at(5.4, 3.5), { fixed: ['coin*11', 'mail'], reach: 2.2 })
  v = verge(s, 'mine-flower', 0.6)
  v.put('ribbonPole', 0, -3.6)
  v.put('ribbonPole', 6, 3.8, 0.4)
  v.put('flowersWhite', 1.6, -4.4)
  v.put('flowersWhite', 7.4, 4.8)
  v = verge(s, 'field-flower', 0.24)
  v.put('fistRock', 0, 8, 0.4)
  s.post('fist', 'sign', '丸い岩', v.at(0, 5.4), {
    text: '岩の割れ目が四本、同じ方へ曲がって並んでいる。間に、古い矢が何本も挟まっている。',
    reach: 3,
  })
  v.put('horseSkeleton', -4, -4, 0.3)
  s.seat('stag1', 'stag', v.at(9, 13))
  v = verge(s, 'field-flower', 0.42)
  v.put('prayerSeat', 0, -3.8, 0, { lit: true })
  v.put('stoneSteps', -4, -6, 0)
  v.put('cairn', 3.4, -4)
  s.post('seat', 'sign', '道端の祈りの場', v.at(0, -3), {
    text: '膝の形に、石がへこんでいる。へこみは、花の丘の方を向いている。',
    reach: 2,
  })
  v = verge(s, 'field-flower', 0.6)
  v.put('tentD', 0, 7, 0.5)
  v.put('brazier', 3.6, 4.6)
  v.put('corpseCloth', -3, 4.6, 0.4)
  v.put('travelPack', 0, 6, 0.3)
  s.store('deserter', '脱走兵の荷', v.at(0, 6), { fixed: ['bolt*8', 'crossbow'], reach: 2.4 })
  s.post('deserter', 'sign', '天幕の布', v.at(-3, 4), {
    text: '「花の見える所まで来た。もう丘の軋みは聞こえない」と、布の内側に書いてある。',
    reach: 2,
  })
  v = verge(s, 'field-flower', 0.76)
  v.put('ribbonPole', 0, 3.6)
  v.put('flowersPale', 2, 4.4)
  v = verge(s, 'mine-flower', 0.115)
  v.put('graveMound', 0, -4)
  v.put('graveMound', 2.6, -4.4, 0.2)
  v.put('flowersWhite', 0.2, -4)
  v.put('flowersPale', 2.8, -4.6)
  v.put('graveMark', 1.2, -5.8)
  v.put('spade', 4.6, -3.6, 0.4)
  s.post('bloom', 'sign', '花の咲く墓', v.at(1.2, -3.4), {
    text: '埋めたばかりの土から、花が人の形に並んで咲いている。根は土ではなく、埋まった者の髪を伝っている。',
    reach: 2.2,
  })
  v = verge(s, 'field-flower', 0.12)
  v.put('ribBroken', 0, -8, 0.2)
  v.put('ribBroken', 7, -8.6, 0.26)
  v.put('vertebra', -6, -7, 0.5)
  v.put('tallGrass', 3, -5)
  s.post('ribs', 'sign', '並んだ岩', v.at(1, -4.6), {
    text: '折れた白い岩の柱が、同じ間隔で丘から突き出している。手を置いて待つと、岩の間の土が、ゆっくり上がって、下がった。',
    reach: 2.6,
  })
  v = verge(s, 'field-flower', 0.32)
  v.put('beehive', 0, 4, 0.1)
  v.put('beehive', 2.2, 4.4, -0.2)
  v.put('bench', -2.8, 4.2, 0.2)
  v.put('appleTree', 5, 7)
  s.seat('hive', 'flies', v.at(2.2, 4.4))
  s.store('hive', '巣箱', v.at(0, 3.6), { fixed: ['tallow*2', 'apple*3'], reach: 2 })
  s.post('hive', 'sign', '巣箱の札', v.at(-2.8, 3.6), {
    text: '「蜂が戻らなくなった。代わりに住み着いたものへ、同じように声をかけている」',
    reach: 2,
  })
  v = verge(s, 'mine-flower', 0.62)
  s.post('ribbons', 'sign', '布を結んだ柱', v.at(0, -3), {
    text: '布の一枚ずつに、巡礼が置いていったものの名が書いてある。「右の膝」「夜の咳」「娘の声」',
    reach: 2.6,
  })
  v = verge(s, 'mine-flower', 0.76)
  v.put('bench', 0, 3.6)
  for (let i = 0; i < 7; i++) v.put('boots', -3.6 + i * 0.42, 3.1 + (i % 2) * 0.08, Math.PI)
  v.put('basket', 1.8, 4.2, 0.4)
  v.put('cloak', 0.4, 3.4, 0.2)
  s.store('pilgrims', '巡礼の荷', v.at(1.8, 3.8), {
    fixed: ['bread', 'candle*2', 'cloth'],
    reach: 2,
  })
  s.post('pilgrims', 'sign', '揃えた靴', v.at(-2.4, 3.2), {
    text: '靴が七足、来た道の方を向けて揃えてある。ここから先の足跡は、どれも裸足だ。',
    reach: 2.2,
  })
  s.seat('barefoot', 'walker', { ...v.at(8, 2), turn: v.turn }, { routine: 'pray' })
  v = verge(s, 'mine-flower', 0.9)
  v.put('standingStone', 0, -3.6, 0.2)
  v.put('candles', 1.2, -3, 0, { lit: true })
  v.put('flowersPale', -1.4, -3.8)
  s.post('palms', 'sign', '掌の石', v.at(0, -2.8), {
    text: '石の面に、掌の跡がいくつもある。押し当てた跡ではない。どれも、石の中からこちらへ膨らんでいる。',
    reach: 2.2,
  })
  v = verge(s, 'field-flower', 0.75)
  v.put('handcart', -2, -3.4, 0.5)
  v.put('flowersWhite', -2, -3.2)
  v.put('flowersPale', -0.6, -4)
  s.seat('bearer', 'walker', { ...v.at(0.6, -2.6), turn: v.turn }, { routine: 'stand' })
  s.store('flowers', '花を積んだ車', v.at(-2, -3), { fixed: ['herb*2', 'ring'], reach: 2.2 })
  s.post('flowers', 'sign', '花の下', v.at(-3.4, -3), {
    text: '花をどけると、眠っているような顔が出た。頬は冷たいのに、髪だけが伸び続けている。',
    reach: 1.8,
  })
  v = verge(s, 'field-flower', 0.88)
  v.put('cairn', 0, 3.4)
  v.put('candles', 1.2, 3.2, 0, { lit: true })
  v.put('mossMound', -2, 4.6)
  s.post('cairn', 'sign', '巡礼の石積み', v.at(0, 2.8), {
    text: '下の石は雨で冷えている。一番上の石だけが、握っていたように温かい。',
    reach: 2,
  })
}
// エルゼが夜に休む所。道から外れて去る先に、木や水のない所を選んである。
function rests(s: Site) {
  for (const [id, u, side] of [
    ['village-field', 0.63, 1],
    ['village-city', 0.3, 1],
    ['field-marsh', 0.35, 1],
    ['marsh-mine', 0.25, 1],
    ['mine-forest', 0.6, 1],
    ['city-fortress', 0.47, -1],
    ['fortress-forest', 0.57, -1],
    ['mine-flower', 0.58, 1],
    ['field-flower', 0.46, -1],
  ] as const) {
    const v = verge(s, id, u),
      b = 3.6 * side,
      p = v.at(0, b)
    s.post(id, 'elsa', '', p, { turn: v.turn + q * side, data: { at: id } })
    s.during(`elsa/${id}`, () => {
      v.put('candles', 0, b, 0, { lit: true })
      // 遠くの灯りと人影が、画面に入る広さで見せる。
      s.zone(`elsa/${id}`, p.x, p.y, 24, { wide: true, when: 'elsaHere' })
      const sign = (k: string, when: string, text: string) =>
        s.post(`elsa/${id}/${k}`, 'sign', '蝋燭', p, { when, text, reach: 2 })
      const mark = 'そばの土に、刃の先を突いた深い跡がある。'
      sign(
        'warm',
        `elsaWarm&!elsaKept/${id}`,
        `芯がまだ赤く、細い煙が立っている。消したのは、たった今だ。${mark}`,
      )
      sign(
        'cold',
        `!elsaWarm&!elsaHere&!elsaKept/${id}`,
        `蝋は冷えて固まっている。芯は、短く摘んである。${mark}`,
      )
      sign(
        'kept',
        `elsaKept/${id}`,
        `蝋燭はまだ長い。ここにいた人は、消さずに置いていった。${mark}`,
      )
    })
  }
}
