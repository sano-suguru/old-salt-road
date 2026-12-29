import type { Action } from '../app/settings.ts'
import type { Game } from '../sim/game.ts'
import { itemOf } from '../sim/data/items.ts'
import { count, twoHands } from '../sim/bag.ts'
import { bleeding } from '../sim/hurt.ts'
import { canThrow } from '../sim/gear.ts'
import { isDead } from '../sim/data/foes.ts'
import { inReach } from '../sim/smash.ts'
import { isNight } from '../sim/state.ts'
import { unaware } from '../sim/strike.ts'
import { dist } from '../core/math.ts'

// 初めての時だけ出す案内。一度に1件とし、済んだ操作は二度と出さない。
// {run} のように書いた所は、今のキーの名に置き換える。
export type Hint = {
  id: string
  text: string
  // 出す場面。省くと、計算側が知らせた時だけ出す。
  when?: (g: Game) => boolean
  // 済んだと見なす操作。
  by?: readonly (Action | 'attack' | 'guard' | 'move' | 'aim' | 'choose')[]
  long?: number
  // 敵が迫っている間は出さない。
  quiet?: boolean
}
const foeNear = (g: Game, r: number) =>
  g.active.some(
    (f) =>
      f.dead === undefined &&
      !f.hidden &&
      (f.mind === 'chase' || f.mind === 'notice') &&
      Math.hypot(f.x - g.state.hero.x, f.y - g.state.hero.y) < r,
  )
const behind = (g: Game, r: number) => {
  const { x, y, facing, layer } = g.state.hero
  return g.active.some(
    (f) =>
      f.dead === undefined &&
      !f.hidden &&
      f.layer === layer &&
      f.mind === 'chase' &&
      Math.hypot(f.x - x, f.y - y) < r &&
      Math.cos(Math.atan2(f.y - y, f.x - x) - facing) < -0.3,
  )
}
const right = (g: Game) => g.state.hero.right && itemOf(g.state.hero.right.id).weapon
export const hints: readonly Hint[] = [
  { id: 'held', text: '掴まれた。{shove} を連打して振りほどく', by: ['shove'], long: 5 },
  {
    id: 'breath',
    text: '泳ぐと息が減る。尽きると水を飲み、傷つく。岸か浅い所へ上がる',
    long: 8,
  },
  {
    id: 'leech',
    text: '血吸い虫は、払い落とすまで血を吸い続ける。松明の火を嫌い、灯していれば離れる',
    long: 8,
  },
  {
    id: 'flies',
    text: '肉蝿がたかると、周りが見えなくなる。{shove} で払うか、火を持って追う',
    when: (g) =>
      g.active.some(
        (f) =>
          f.kind === 'flies' &&
          f.dead === undefined &&
          !f.form['settled'] &&
          f.layer === g.state.hero.layer &&
          dist(f, g.state.hero) < 2.5,
      ),
    by: ['shove'],
    long: 8,
  },
  {
    id: 'wisp',
    text: '鬼火は音に寄る。止まって音を立てずにいれば離れる。物を投げれば、落ちた所へ集まる',
    long: 9,
  },
  {
    id: 'wolfram',
    text: '騎士団長からは、物陰へ回り、姿と足音を消せば逃げ切れる。背後から忍び寄れば、背の傷から神の血を抜ける',
    long: 10,
  },
  {
    id: 'bleed',
    text: '血が出ている。{quick2} で包帯を巻く。包帯がなければ、同じキーで傷を手で押さえる。終わるまで動かない',
    by: ['quick2'],
    long: 9,
  },
  {
    id: 'choose',
    text: 'ホイールを回すと、{use} で何をするかを選べる',
    by: ['choose'],
    quiet: true,
    long: 8,
  },
  {
    id: 'mend',
    text: '減った体力は、寝床で眠ると戻る。薬草を食べても少し戻る。ひどく飢えたり渇いたりしていると戻らない',
    quiet: true,
    when: (g) => g.state.hero.hp < 60 && bleeding(g.state.hero) < 0.1 && !foeNear(g, 20),
    long: 10,
  },
  {
    id: 'heart',
    text: '楔は4本とも打った。鼓動はまだ聞こえる。次に向かう所は、{map} の地図の下に書いてある',
    quiet: true,
    when: (g) => !!g.state.flags['heartOpen'] && !g.state.flags['been/heart'],
    by: ['map'],
    long: 12,
  },
  {
    id: 'break',
    text: '骨が折れた。板か薪と、布で添え木を作って当てる',
    by: ['bag', 'make'],
    long: 8,
  },
  {
    id: 'vein',
    text: '神の血は傷をすぐに塞ぐ。飲むほど体が変わり、やがて元に戻らなくなる',
    long: 8,
  },
  {
    id: 'watched',
    text: '死者が手を止め、こちらを見ている。離れれば仕事に戻る。近づくと寄ってくる',
    when: (g) =>
      g.active.some((f) => f.mind === 'watch' && isDead(f.kind) && dist(f, g.state.hero) < 11),
    long: 8,
  },
  {
    id: 'sneak',
    text: '{crouch} でしゃがみ、気づいていない死者の真後ろから打つと、一撃で倒せる',
    when: (g) => g.active.some((f) => isDead(f.kind) && unaware(g, f) && dist(f, g.state.hero) < 5),
    long: 9,
  },
  {
    id: 'smash',
    text: '樽、木箱、家具、柵は、打てば壊れる。中の物は床へこぼれる。音は遠くまで届く',
    quiet: true,
    when: (g) => {
      const h = g.state.hero
      return !!h.right && !foeNear(g, 20) && !!inReach(g, h, h.facing, 1.3, 0.7)
    },
    long: 9,
  },
  {
    id: 'shore',
    text: '桟橋の脇の砂浜に小舟がある。これまでに訪れた土地へは、舟で回れる',
    quiet: true,
    when: (g) =>
      g.state.region === 'ferry' &&
      g.site.passages.some((p) => p.id.includes('/shore/') && g.site.shown(p)),
    long: 9,
  },
  { id: 'brink', text: '深い水には、自分からは入らない。舟か、水を引く方法を探す', long: 6 },
  {
    id: 'ledge',
    text: '{run} を押しながら進むと、高い縁から飛び下りる。落ちた分だけ傷つく',
    long: 6,
  },
  { id: 'deep', text: '深い所では、重い物を持っていると沈む', long: 6 },
  {
    id: 'arms',
    text: '足元へ武器が投げられた。近づいて {use} で拾う',
    when: (g) =>
      !g.state.hero.right &&
      g.state.drops.some((d) => dist(d, g.state.hero) < 4 && itemOf(d.stack.id).weapon),
    by: ['use'],
    long: 12,
  },
  {
    id: 'move',
    text: '{up} {left} {down} {right} で歩く。マウスの方を向く',
    quiet: true,
    when: (g) => g.tick > 60,
    by: ['move'],
    long: 12,
  },
  {
    id: 'attack',
    text: '左クリックで攻撃。長く押すと、重い一撃になる',
    when: (g) => foeNear(g, 9) && !right(g)?.shot,
    by: ['attack'],
    long: 9,
  },
  {
    id: 'shoot',
    text: '左ボタンを押している間、弓を引く。離すと放つ',
    when: (g) => foeNear(g, 14) && !!right(g)?.shot,
    by: ['attack'],
    long: 9,
  },
  {
    id: 'aim',
    text: '狙う所で効き方が変わる。頭には深い傷が入る。腕を落とされた敵は掴めなくなり、脚を落とされた敵は這う',
    quiet: true,
    when: (g) => g.state.used.kills > 0,
    long: 9,
  },
  {
    id: 'turned',
    text: '硬い音は、盾か甲で止められた音だ。脚か背後を狙うか、{shove} で崩す',
    long: 7,
  },
  {
    id: 'thatcher',
    text: '草の擦れる音が止んだら、見られている。屋根の下へ隠れ、天井から埃が落ちた所から離れる',
    long: 10,
  },
  {
    id: 'tailor',
    text: '放置した遺体を縫い合わせている。縫われた体は次の夜に起きる。遺体も縫い上がった体も、焼くか釘を打てば起きない',
    long: 10,
  },
  {
    id: 'louse',
    text: '目も耳もなく、熱に寄ってくる。火を置くと腹で押し消し、焼けて仰け反る。その間は腹が無防備になる',
    long: 10,
  },
  {
    id: 'bailer',
    text: '桶が空になると、血溜まりへ汲みに戻る。背の桶は、後ろから打ち続けると割れる',
    long: 10,
  },
  {
    id: 'lamplighter',
    text: '背の管が灯りにつながっている間は、傷がふさがる。管を斬るか、灯りの袋を切り取る',
    long: 10,
  },
  {
    id: 'lodger',
    text: '埃の落ちる真上に、何かがいる。腕をかわし、垂れた所を斬る',
    long: 9,
  },
  {
    id: 'behind',
    text: '背を向けた側の敵は見えない。近くにいれば足元の影で、離れていれば音の向きで分かる',
    when: (g) => behind(g, 7),
    long: 10,
  },
  {
    id: 'guard',
    text: '右クリックで攻撃を防ぐ。{dodge} で避け、{shove} で押し返す',
    when: (g) => foeNear(g, 8) && !right(g)?.shot,
    by: ['guard', 'dodge', 'shove'],
    long: 9,
  },
  {
    id: 'light',
    text: '{light} で灯りをつける。よく見えるが、遠くの敵にも見つかる',
    when: (g) =>
      isNight(g.state) &&
      !g.state.hero.left &&
      !twoHands(g.state.hero.right) &&
      count(g.state.hero.bag, 'torch') > 0,
    by: ['light'],
    long: 9,
  },
  {
    id: 'throw',
    text: '石や壺は、{bag} の画面でショートカットに入れると、{quick1}〜{quick4} で狙った所へ投げられる。音で敵を誘える',
    quiet: true,
    when: (g) =>
      g.state.hero.bag.some((s) => s.id !== 'torch' && canThrow(s.id)) && !foeNear(g, 20),
    by: ['quick1', 'quick2', 'quick3', 'quick4'],
    long: 10,
  },
  {
    id: 'crouch',
    text: '{crouch} でしゃがむ。足音が小さくなり、草に隠れられる',
    quiet: true,
    when: (g) => g.state.hero.layer === 0 && g.tick > 900 && !foeNear(g, 20),
    by: ['crouch'],
    long: 8,
  },
  {
    id: 'run',
    text: '{run} を押している間は走る。足音が響く',
    quiet: true,
    when: (g) => g.tick > 300 && !foeNear(g, 20),
    by: ['run'],
    long: 7,
  },
  {
    id: 'map',
    text: '{map} で地図を開く。歩いた所が描き足される',
    quiet: true,
    when: (g) => g.tick > 1400 && !foeNear(g, 20),
    by: ['map'],
    long: 7,
  },
  {
    id: 'bag',
    text: '{bag} で持ち物。体の具合もここで分かる',
    quiet: true,
    when: (g) => g.tick > 1900 && !foeNear(g, 20),
    by: ['bag'],
    long: 7,
  },
  {
    id: 'turn',
    text: '{turnLeft} {turnRight} で画面を回す',
    quiet: true,
    when: (g) => (g.tick > 2400 || g.state.hero.layer > 0) && !foeNear(g, 20),
    by: ['turnLeft', 'turnRight'],
    long: 7,
  },
  {
    id: 'build',
    text: '{build} で壁や戸を建てる。板と釘と金槌があれば、戸や窓を塞げる',
    quiet: true,
    when: (g) => count(g.state.hero.bag, 'plank') > 3 && !foeNear(g, 20),
    by: ['build'],
    long: 8,
  },
]
