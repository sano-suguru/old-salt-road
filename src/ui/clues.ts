import { lines } from '../world/alarms'
import type { Land, Prop } from '../game/model'
import { roadPost } from '../view/direction'
import { inspectYard } from '../world/trades'
import { readings } from '../world/depths'
import { letters } from '../world/notes'

// 近くでは見える物の名前だけを示す。調べて分かることは既存の保存にも残っている。
const names = new Map([
  ['cellar-A-saw-trace', '鋸'],
  ['cellar-A-sled-trace', '床の擦れ'],
  ['cellar-B-cuffs-trace', '足枷'],
  ['cellar-B-days-trace', '傷のある敷石'],
  ['cellar-C-pick-trace', 'つるはし'],
  ['cellar-C-meal-trace', '木椀'],
  ['cellar-E-seal-trace', '封蝋'],
  ['cellar-E-spill-trace', '床の染み'],
  ['cellar-F-level-trace', '水路の壁'],
  ['cellar-F-boots-trace', '長靴'],
  ['hunt-chain-trace', '太い鎖'],
  ['hunt-claws-trace', '靴跡'],
  ['hunt-pack-trace', '犬の足跡'],
  ['hunt-trail-trace', '岸の足跡'],
  ['A-resident-note', 'ヨーストの立て札'],
  ['D-lane-note', '麦穂の立て札'],
  ['E-resident-note', 'ベルタの立て札'],
  ['F-resident-note', 'マティスの立て札'],
  ['D-resident-note', 'リーゼの立て札'],
  ['F-water-note', '浅瀬の警告札'],
])
export function signName(b: Prop) {
  if (roadPost(b)) return '石の道標'
  if (b.id.startsWith('hunt-bucket-')) return '割れた桶'
  return names.get(b.id) ?? b.name
}
export function signAction(b: Prop) {
  return b.id.endsWith('-trace') ||
    b.id.startsWith('roost-') ||
    b.id.startsWith('under-') ||
    b.name === '遺体'
    ? '調べる'
    : '読む'
}
export function signPrompt(b: Prop) {
  const name = signName(b)
  return b.name === '桟橋' || b.id.startsWith('yard-') ? name : name + 'を' + signAction(b)
}

// 分岐路の情報を先頭に置き、残りは起点からの道標順に並べる。逆方向でも各案内を単独で読めるようにする。
const roads: Record<string, string[]> = {
  DA: [
    '木屑に混じって毛が落ちている。轍はここまで届かない',
    '鋸屑が二手に分かれる。獣道の方には靴跡だけ',
    '鋸屑を踏み固めた四角い跡。重い荷を下ろしたらしい',
    '林から来た細い踏み跡が、板を運ぶ轍と合わさる',
    '水を吸って黒ずんだ鋸屑の下に、古い轍が二本',
    '松脂の塊が残る。割れた木片に斧の刃の跡が二つ',
    '板を挽いた跡の脇に、泥を拭った麻の切れ端',
    '木屑が灰に変わる。奥の方ほど炭の粉が濃い',
  ],
  AB: [
    '尾根を横切る爪跡。古い柵の隙間ほどの幅だ',
    '前足の跡に後ろ足がきれいに重なっている',
    '足跡が輪を描く。輪の中に錆びた鉄の環が一つ',
    '一頭の左足だけ、土に食い込む爪が浅い',
    '靴底の釘跡を、犬の細い爪がなぞっている',
    '尾根道へ駆け上がる足跡。車輪の跡は途切れる',
    '爪跡の間隔が開く。坂の途中から走ったようだ',
    '細い道から戻った犬が、ここで向きを変えている',
    '足跡の底に鎧の小札。革紐ごと噛み切られている',
  ],
  BC: [
    '崖の小径にまで骨が散る。荷を担いだ一人分の足場だ',
    '骨の間に大弩の矢羽根。羽軸だけが残っている',
    '革袋の縫い目に小さな歯が引っ掛かっている',
    'むき出しの骨の片側だけ、風で白く磨かれている',
    '頭をかばったのか、腕の骨に平たい鉄板が重なる',
    '骨に結んだ縄が擦り切れている。束ねた跡がある',
    '崖に沿う足跡は一列。白い骨片が小径へ続く',
    '髑髏のくぼみに細かな銅の粒が溜まっている',
    '坑口へ続く靴跡が、折れた肋骨を踏み砕いている',
  ],
  BE: [
    '厩の裏へ入ると、深かった蹄の跡が浅くなる',
    '馬蹄に打った釘の跡。門へ向かう列だけ二重だ',
    '道を外れた馬の跡。裏道の入口には藁が残る',
    '一頭が何度も同じ所で足踏みしたらしい',
    '裏道と軍道の合流点で、蹄の鉄が一つ外れている',
    '蹄の跡に左右から車輪が寄る。ここで馬を繋いだようだ',
    '同じ間隔の蹄の跡が、何列も並んでいる',
    '蹄鉄に丸い刻印。荷を運ぶ馬にも軍の印がある',
    '蹄の跡に車輪が重なる。町へ行く荷は重い',
  ],
  DE: [
    '外れた車輪の内側に、重い袋を背負った人の深い靴跡',
    '車軸に麻紐が絡んでいる。結び目に、名前を書いた札が挟まったまま',
    '壊れた車輪を台にして、荷を小分けした跡がある',
    '楔がまだ新しい。材を削ってここで直そうとしたようだ',
    '車輪の泥に蹄の跡が深く食い込んでいる',
    '轍の間で脂が固まっている。細道へ白い跡が続く',
    '車輪には小刀で数を刻んだ跡。一人につき一筋か',
    '木の輪に小さな手形。道の脇まで押して運んだらしい',
    '縁に鉈の跡が幾つもある。車輪を薪に割りかけている',
  ],
  EF: [
    '堤を外れると、舟を引いた跡が細い草の道に変わる',
    '舟底を擦った長い傷の脇から、細い道が堤を下る',
    '舟を転がす丸太の跡。軟らかい地面に深く沈んでいる',
    '堤に上がる足跡が、舟を引く二本の綱の間に合流する',
    'ぬかるみに舟板が刺さり、木目に白い脂が染みている',
    '舟を引いた綱の切れ端に、馬の長い毛が絡んでいる',
    '細い擦れ跡が何本も重なる。葦の葉が一緒に潰れている',
  ],
  CF: [
    '赤い石の間に靴跡。浅瀬を抜ける足場は狭い',
    '黒い鉱滓を割ると、内側に小さな銅の粒が見える',
    '運鉱車の轍は坂道へ、赤い泥の靴跡は浅瀬へ続く',
    '片方の轍にだけ、砕いた鉱滓が敷き詰めてある',
    '角のとれた赤い石。雨のたびに沢を転がったらしい',
    '鉱滓に葦の編み目が残る。焼け焦げた莚の切れ端だ',
    '赤い石の下から古い釘の束が覗く。錆びついて塊だ',
    '車輪が石を噛んだ跡が坂に深く残る',
    '赤い砂の中に舟釘の穴が開いた木片。縁に緑青が付く',
  ],
}

export function inspect(g: Land, b: Prop) {
  if (b.name === '遺体' && !readings[b.id]) {
    let n = 0
    for (const c of b.id) n = (n * 31 + c.charCodeAt(0)) % 9973
    return lines[n % lines.length]!
  }
  const reading = readings[b.id] ?? letters[b.id]
  if (reading) return reading[1]
  if (b.name === '桟橋') return '舟の乗り降りと荷の積み降ろしは桟橋で'
  if (b.id.startsWith('yard-')) return inspectYard(g, b)
  if (b.id.startsWith('road-') && b.id.endsWith('-trace')) {
    const [, road, n, kind] = b.id.split('-')
    if (road && Object.hasOwn(roads, road))
      return roads[road]![kind === 'cut' ? 0 : Number(n)] ?? b.name
  }
  if (b.id.startsWith('hunt-den')) return '穴の縁に丸い糞と、短い毛を混ぜた枯れ草がある'
  if (b.id === 'roost-B-plate')
    return '肩から下へ三筋の爪痕。崩れた塔の真下に兎の骨が幾重にも積もる'
  if (b.id === 'roost-B-threshold') return '踏み石に埋めた鉄帯が、門の幅いっぱいに延びている'
  if (b.id === 'roost-B-in') return '左右に三筋ずつ。門の内側にも空から降りた跡がある'
  if (b.id === 'roost-B-out') return '鉤爪が石を削った溝が、門の手前で深くなっている'
  if (b.id.startsWith('roost-E-')) {
    return b.id.endsWith('-0')
      ? '三本の爪跡。軒の真下に白い石粉が固まっている'
      : '大きな爪の溝の間を、鼠の細い足跡が横切っている'
  }
  return b.name
}
