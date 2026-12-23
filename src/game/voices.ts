import { alive, folk, husbandId, knows, learn, motherId, type Folk, type Resident } from './folk'
import { nightOf } from './hours'
import { tonight } from './perils'
import type { Actor, Game } from './model'

type Line = readonly [id: string, text: string, when?: (g: Game, a: Actor) => boolean]
const nights = (g: Game) => nightOf(g.time) + 1
const after = (n: number) => (g: Game) => nights(g) >= n
const until = (n: number) => (g: Game) => nights(g) < n
const has = (id: string) => (g: Game) => knows(g, id)
const kin = (g: Game, id: string) => g.actors.find((a) => a.id === id)
const wandering = (g: Game, id: string) => (kin(g, id)?.hp ?? 0) > 0
export const drowned = (g: Game) =>
  g.actors.filter((a) => a.name === '溺死者' && a.hp > 0 && a.id.startsWith('m')).length
const husbandChained = (g: Game) => wandering(g, husbandId)

// 一度だけ話すこと。上から順に、条件を満たした最初の一つを話す。
const stories: Record<Folk, Line[]> = {
  リーゼ: [
    [
      'first',
      '弔い人さん？　司祭さまなら、いないの。秋から、ずっと。鐘だけは、毎晩鳴るけれど。誰も引いていないのに',
    ],
    [
      'rule',
      '鐘が鳴る前に、弔いの灯を家に置いて。燃えているうちは、誰も入ってこない。一晩に二軒まで。三つ目は、なぜか立たないの',
    ],
    ['smoke', '煙？　……施療院の竈でしょう。もう誰も、火を足していないはずだけど'],
    [
      'boy',
      'あの子、歩き方が上手すぎたの。だから誰も、もう違うって気づかなかった',
      (g) => !alive(g, 'ティル'),
    ],
    ['furnace', '炉を見たのね。……温かかったでしょう。冷えたことがないの。一度も', has('furnace')],
    [
      'silent',
      '煙の匂いがしない朝なんて、何年ぶりかしら。もう、番号を数えなくていいのね',
      has('end-furnace'),
    ],
    ['self', 'あなた、まぶたに蝋の跡がある。……いいえ。きれいよ。よく眠れた顔', has('end-self')],
  ],
  ティル: [
    ['first', 'しっ。走らないで。歩いてるものは、みんな仲間だと思ってるから'],
    [
      'mother',
      '母さんが納屋にいる。夕べ、息が止まった。……それ、本物の蜜蝋？　明日の鐘までに、灯をあげたいんだ',
      (g) => {
        const m = kin(g, motherId)
        return !!m && m.hp <= 0 && !m.laid && !m.risen
      },
    ],
    [
      'laid',
      '母さん、まだ寝てる。朝になっても、ずっと寝てた。……ありがとう',
      (g) => !!kin(g, motherId)?.laid,
    ],
    [
      'risen',
      '夜、母さんが僕を呼んだ。名前じゃなくて、あの声で。だから納屋には、もう帰らない',
      (g) => !!kin(g, motherId)?.risen,
    ],
    [
      'nurse',
      'リーゼの家の前に、リーゼが立ってた。手当ての順番を待ってる人みたいに',
      (g) => !alive(g, 'リーゼ'),
    ],
    ['cloth', '番号の布なら、母さんもしてた。外したら、手首に数字が残ってた', has('cloth')],
    ['silent', '空、少しだけ高くなったね。……あいつらも、上を見てたよ', has('end-furnace')],
  ],
  ヨースト: [
    ['first', '弔い人か。蝋燭なら、ここにはもう何もない。あるのは炭だけだ'],
    ['mill', '山の火なら、朝に水車が回ると出るよ。鉱山の炉は、朝から、日が傾くまでさ'],
    [
      'ask',
      'この炭は、施療院へ納めてた。頼まれる量が減ったことは、一度もない。……まだ燃えてるのか、あんた、見てきてくれ',
      (g) => !knows(g, 'furnace'),
    ],
    [
      'truth',
      'そうか。温かかったか。……人を焼くだけなら、あんなに炭は要らん。脂を採るなら、要る',
      has('furnace'),
    ],
    ['silent', '煙が止まったな。……俺は、あの煙で方角を見てたんだ。何十年も', has('end-furnace')],
  ],
  ベルタ: [
    [
      'first',
      '車輪なら直せるよ。奥は開けないで。……亭主が寝てるから',
      (g) => wandering(g, husbandId),
    ],
    ['slope', 'あの坂は、空の車でも二人で押した。市場から南へ、車道を行きゃ荷揚げ場だ'],
    [
      'chain',
      'うるさかった？　寝返りが激しいのさ。鎖は、寝台から落ちないように',
      (g) => husbandChained(g),
    ],
    [
      'look',
      '今朝は、こっちを見たんだよ。匙を近づけた時だけ。ちゃんと、見た',
      (g) => nights(g) >= 2 && husbandChained(g),
    ],
    [
      'swell',
      '食べないんだ。三月も、何も。なのに、腹だけは膨れてくる',
      (g) => nights(g) >= 5 && husbandChained(g),
    ],
    [
      'laid',
      '静かになった。……静かで、かえって眠れやしない。ありがとうよ',
      (g) => !!kin(g, husbandId)?.laid,
    ],
    [
      'killed',
      'あんたが、やったの。……灯は。灯は、あげたんだろうね',
      (g) => {
        const h = kin(g, husbandId)
        return !!h && h.hp <= 0 && !h.laid
      },
    ],
    ['silent', '煙がないと、町の骨組みがよく見える。直せないものばかりだね', has('end-furnace')],
  ],
  マティス: [
    ['first', '三百十二。……ああ、生きてる人か。今のは数に入れてないよ'],
    ['shoal', '舟を出す前に、水を叩いてみな。浅瀬の縄が張ったら、岸へ戻れ'],
    [
      'ask',
      '三人、上がってきた。入り江にいる。あれがいると、いつまでも数が合わないんだ',
      (g) => drowned(g) > 0,
    ],
    ['settled', '三百十二。合った。……今夜は、数えなくても眠れるかもしれない', (g) => !drowned(g)],
    [
      'silent',
      '水に映る空が、白くなった。底の顔まで見えるよ。……見えなくて、よかったのに',
      has('end-furnace'),
    ],
  ],
}
// 繰り返し話すこと。日が経つと、話す内容が入れ替わる。
const murmurs: Record<Folk, Line[]> = {
  リーゼ: [
    ['window', '夜は、窓のそばで話して。あの人たち、一度開いた戸を覚えているから'],
    ['wound', '傷は見せて。洗わずに置くと、膿む前に心が折れるの'],
    ['bed', '施療院の寝台を拭いてきたの。使う人は、もういないのにね', after(3)],
    ['call', '眠ると、番号で呼ぶ声がするの。……呼んでいるのは、私の声', after(5)],
    ['key', '薬棚の鍵は、返したはずなの。……誰に、返したのかしら', after(7)],
    ['burn', '最近、爪の間から蝋が出るの。洗っても、洗っても', after(10)],
  ],
  ティル: [
    ['queue', 'あの人の後ろに並んでみなよ。前が動いたら、動く。それだけ', until(6)],
    ['drag', '右足を引きずるんだ。肩は落として。息は、口でしない', until(8)],
    ['belly', '腹が鳴ると、ばれる。昨日は危なかった'],
    ['habit', '考えごとをしてると、足が勝手に引きずるんだ。直そうとすると、転ぶ', after(5)],
    ['warm', '僕、まだ温かい？　……触らなくていい。言ってくれるだけで', after(9)],
  ],
  ヨースト: [
    ['smoke', '夜は煙を上げん。煙を見て寄ってくる。あいつらにも、懐かしいんだろう'],
    ['bees', '木の洞を見ろ。蜂の巣だった穴だ。伐ったのは俺たちだよ', until(8)],
    ['cold', '窯に火を入れるのは、やめた。匂いが同じなんだ', has('furnace')],
    ['rope', '縄を外して回ってる。外しても、朝にはまた結んである', after(4)],
    ['hands', '手が黒いだろう。炭だけの色じゃない', after(8)],
  ],
  ベルタ: [
    [
      'road',
      '南の荷揚げ場なら、あの坂は二人で押すんだ。一人なら、途中で車輪に石を噛ませな',
      until(6),
    ],
    [
      'spoon',
      '粥を作りすぎた。二人分の量しか、手が覚えてなくてね',
      (g) => husbandChained(g) || knows(g, 'say-ベルタ-laid'),
    ],
    ['wedge', '大聖堂の車輪も、私が作ったのさ。証文を運ぶ車だと知ってたら、楔を抜いておいた'],
    ['nail', '釘を打つと、壁の向こうから同じ数だけ叩き返してくる', after(4)],
    ['ring', '指輪は外せなかった。指が太くなっちまってね。……私の指だよ', (g) => nights(g) >= 8],
  ],
  マティス: [
    ['weight', '重しは足に結ぶ。首に結ぶと、顔が上を向くからね'],
    ['count', '毎晩、数え直してる。減ることはない。増えるんだ', (g) => drowned(g) > 0],
    ['rest', '霧の晩は休みだ。数えなくても、向こうから来る', (g) => !drowned(g)],
    ['face', '昨日は三百十三だった。沈めた覚えのない顔が、一つ', after(5)],
    ['fare', '渡し賃の代わりに、名前を聞いてた。今は、番号しか思い出せない', after(8)],
  ],
}
const dread: Record<Folk, string> = {
  リーゼ: '戸の下から、指が入ってきたの。昨夜より、長い指が。今夜は……灯が、欲しい',
  ティル: '列の一人が、僕を見た。仲間じゃないって気づいた顔だった。今夜、来ると思う',
  ヨースト: '吊るし木の下に立ってるやつが、一人増えた。昨日から、こっちを向いてる',
  ベルタ: '鎖の環が一つ、伸びてた。直せるよ。直してる間、近づかなきゃならないだけで',
  マティス: '水の底から、順に番号を言う声がする。次が、私の番だ',
}
// ほかの家の様子。今夜危ない家と、もう誰もいない家のことを話す。
const signs: Record<Folk, string> = {
  リーゼ: 'リーゼの戸、下の方に引っかいた跡があった。今夜は、灯がないと持たないよ',
  ティル: '道の列、昨日から一人分、間が空いてる。ティルの後ろだけ。……今夜は、灯がいる',
  ヨースト: '森の方で、戸を打つ音が一晩続いてた。ヨーストの小屋だ。今夜も、続くだろうね',
  ベルタ: '町の方で、鎖を引く音が一晩やまなかった。ベルタの店だ。今夜は、切れるかもしれない',
  マティス: '沼の霧が、岸の小屋まで上がってきてる。マティスは、今夜も数えに出るのかね',
}
const losses: Record<Folk, string> = {
  リーゼ: 'リーゼの家の窓が、朝から開いたままだ。……薬の匂いも、しなくなった',
  ティル: '子どもの足音が、しなくなったね。隠れるのが、うまかったのに',
  ヨースト: '林の窯が静かだ。斧の音も、しない。ヨーストなら、休む日は言いに来る',
  ベルタ: '町の荷車が、直しかけのまま雨に濡れてる。ベルタは、そういうことをしない',
  マティス: '渡し場で、誰も数を数えてない。……静かなのは、合ったからじゃないよ',
}

function rumour(g: Game, self: string) {
  for (const name of folk) {
    if (name === self) continue
    const id = 'lost-' + name + '-' + self
    if (!alive(g, name) && !knows(g, id)) {
      learn(g, id)
      return losses[name]
    }
  }
  return undefined
}
function warning(g: Game, self: string) {
  const other = tonight(g).find((a) => a.name !== self)
  return other && signs[other.name]
}

// 話すたびに一つ。確かめたことや身に起きたことが先で、なければ暮らしの話を順に繰り返す。
export function speak(g: Game, a: Resident): string {
  const { name } = a
  const told = (a.told = (a.told ?? 0) + 1)
  const story = stories[name].find(
    ([id, , when]) => !knows(g, 'say-' + name + '-' + id) && (!when || when(g, a)),
  )
  // 今夜危ない住民は、初対面の挨拶を除いて、そのことを先に話す。
  if (told > 1 && tonight(g).includes(a) && told % 2 === 0) return dread[name]
  if (story) {
    learn(g, 'say-' + name + '-' + story[0])
    return story[1]
  }
  const news = rumour(g, name) ?? (told % 2 ? warning(g, name) : undefined)
  if (news) return news
  const list = murmurs[name].filter(([, , when]) => !when || when(g, a))
  return list[told % list.length]![1]
}
