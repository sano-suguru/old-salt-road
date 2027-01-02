import type { Action } from '../app/settings.ts'
import type { Game } from '../sim/game.ts'
import { itemOf } from '../sim/data/items.ts'
import { count, twoHands } from '../sim/bag.ts'
import { pressed } from '../sim/body.ts'
import { bleeding } from '../sim/hurt.ts'
import { canThrow } from '../sim/gear.ts'
import { isDead } from '../sim/data/foes.ts'
import { inReach } from '../sim/smash.ts'
import { isNight } from '../sim/state.ts'
import { armOf, unaware } from '../sim/strike.ts'
import { clinging } from '../sim/foes/small.ts'
import { dist } from '../core/math.ts'

// 初めての時だけ出す案内。一度に1件とし、済んだ操作は二度と出さない。
// {run} のように書いた所は、今のキーの名に置き換える。
export type Hint = {
  id: string
  text: string
  // 出す場面。省くと、計算側が知らせた時だけ出す。
  when?: (g: Game) => boolean
  // 済んだと見なす操作。
  by?: readonly (Action | 'attack' | 'shoot' | 'guard' | 'move' | 'choose')[]
  long?: number
  // 敵が迫っている間は出さない。
  quiet?: boolean
  // いつ読んでもよい操作の説明。今の状況に合う案内があれば、そちらを先に出す。
  lesson?: boolean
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
export function canShoot(g: Game) {
  const shot = armOf(g.state.hero).shot
  return !!shot && count(g.state.hero.bag, shot.ammo) > 0
}
export function canTend(g: Game) {
  const { hero } = g.state
  if (hero.quick[1] !== 'bandage') return false
  const flow = bleeding(hero)
  return flow > pressed || (flow > 0 && count(hero.bag, 'bandage') > 0)
}
export const hints: readonly Hint[] = [
  {
    id: 'breath',
    text: '泳ぐと息が減る。岸か浅い所へ上がる',
    long: 8,
  },
  {
    id: 'flies',
    text: '{shove} で肉蝿を払う',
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
    id: 'bleed',
    text: '{quick2} で手当てをする。動くと手が離れる',
    by: ['quick2'],
    long: 9,
  },
  {
    id: 'press',
    text: '包帯がなくても、足を止めて {quick2} で傷を押さえれば、血の勢いを弱められる',
    quiet: true,
    // by は書かない。最後の包帯を巻いた {quick2} で、出す前に済んだことになる。
    when: ({ state: { hero } }) =>
      bleeding(hero) > pressed &&
      !hero.task &&
      hero.quick[1] === 'bandage' &&
      !count(hero.bag, 'bandage'),
    long: 10,
  },
  {
    id: 'choose',
    text: 'ホイールで行動を選び、{use} で決める',
    by: ['choose'],
    quiet: true,
    lesson: true,
    long: 8,
  },
  {
    id: 'mend',
    text: '体力は、寝床で眠るか、薬草を食べると戻る',
    quiet: true,
    when: (g) => g.state.hero.hp < 60 && bleeding(g.state.hero) < 0.1 && !foeNear(g, 20),
    long: 10,
  },
  {
    id: 'heart',
    text: '楔は4本とも打った。鼓動はまだ聞こえる',
    quiet: true,
    when: (g) => !!g.state.flags['heartOpen'] && !g.state.flags['been/heart'],
    by: ['map'],
    long: 12,
  },
  {
    id: 'break',
    text: '骨が折れた。板か薪と布で、添え木を作る',
    by: ['bag', 'make'],
    long: 8,
  },
  {
    id: 'vein',
    text: '神の血は傷を塞ぐ。飲むほど体が変わる',
    long: 8,
  },
  {
    id: 'watched',
    text: '死者がこちらを見ている。離れれば仕事に戻る',
    quiet: true,
    when: (g) =>
      g.active.some((f) => f.mind === 'watch' && isDead(f.kind) && dist(f, g.state.hero) < 11),
    long: 8,
  },
  {
    id: 'sneak',
    text: '{crouch} でしゃがみ、死者の真後ろから打つと、一撃で倒せる',
    quiet: true,
    when: (g) => g.active.some((f) => isDead(f.kind) && unaware(g, f) && dist(f, g.state.hero) < 5),
    long: 9,
  },
  {
    id: 'smash',
    text: '樽や木箱は、打てば壊れる',
    quiet: true,
    lesson: true,
    when: (g) => {
      const h = g.state.hero
      return !!h.right && !foeNear(g, 20) && !!inReach(g, h, h.facing, 1.3, 0.7)
    },
    long: 9,
  },
  {
    id: 'shore',
    text: '桟橋の脇の小舟で、訪れた土地へ行ける',
    quiet: true,
    when: (g) =>
      g.state.region === 'ferry' &&
      g.site.passages.some((p) => p.id.includes('/shore/') && g.site.shown(p)),
    long: 9,
  },
  { id: 'brink', text: '深い水には入れない', long: 6 },
  {
    id: 'ledge',
    text: '{run} を押しながら進むと、高い縁から飛び下りる',
    long: 6,
  },
  { id: 'deep', text: '深い所では、重い物を持っていると沈む', long: 6 },
  {
    id: 'arms',
    text: '{use} で武器を拾う',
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
    lesson: true,
    when: (g) => g.tick > 60,
    by: ['move'],
    long: 12,
  },
  {
    id: 'attack',
    text: '左クリックで攻撃。長く押すと、重い一撃',
    when: (g) => foeNear(g, 9) && !armOf(g.state.hero).shot,
    by: ['attack'],
    long: 9,
  },
  {
    id: 'shoot',
    text: '左ボタンを押している間、弓を引く。離すと放つ',
    when: (g) => canShoot(g) && foeNear(g, 14),
    by: ['shoot'],
    long: 9,
  },
  {
    id: 'aim',
    text: '頭、腕、脚は、狙って打てる',
    quiet: true,
    lesson: true,
    when: (g) => g.state.used.kills > 0,
    long: 9,
  },
  {
    id: 'turned',
    text: '構えた盾は、{shove} で崩せる',
    long: 7,
  },
  {
    id: 'hard',
    text: '刃や矢を通さない体には、槌や石が効く',
    long: 8,
  },
  {
    id: 'leech',
    text: '血吸い虫は、松明の火に寄ってこない',
    when: clinging,
    long: 9,
  },
  {
    id: 'behind',
    text: '背を向けた側の敵は、影と音で分かる',
    when: (g) => behind(g, 7),
    long: 10,
  },
  {
    id: 'guard',
    text: '右クリックで防ぐ。{dodge} で避け、{shove} で押し返す',
    when: (g) => foeNear(g, 8) && !armOf(g.state.hero).shot,
    by: ['guard', 'dodge', 'shove'],
    long: 9,
  },
  {
    id: 'quell',
    text: '{quell} で地面に手を当て、鼓動を打つ。近くの死者が少しの間止まる',
    when: (g) =>
      g.state.hero.act === undefined &&
      g.active.some(
        (f) =>
          f.dead === undefined &&
          isDead(f.kind) &&
          f.mind === 'chase' &&
          f.layer === g.state.hero.layer &&
          dist(f, g.state.hero) < 9,
      ),
    by: ['quell'],
    long: 10,
  },
  {
    id: 'sack',
    text: '袋は、倒れた所に残っている。地図に印がある',
    quiet: true,
    when: (g) => g.state.sacks.length > 0 && !g.state.hero.act,
    long: 10,
  },
  {
    id: 'light',
    text: '{light} で灯りをつける。敵にも見つかりやすい',
    quiet: true,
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
    text: '石や壺は、{quick1}〜{quick4} に入れると投げられる',
    quiet: true,
    lesson: true,
    when: (g) =>
      g.state.hero.bag.some((s) => s.id !== 'torch' && canThrow(s.id)) && !foeNear(g, 20),
    by: ['quick1', 'quick2', 'quick3', 'quick4'],
    long: 10,
  },
  {
    id: 'crouch',
    text: '{crouch} でしゃがむ。足音が小さくなる',
    quiet: true,
    lesson: true,
    when: (g) => g.state.hero.layer === 0 && g.tick > 900 && !foeNear(g, 20),
    by: ['crouch'],
    long: 8,
  },
  {
    id: 'run',
    text: '{run} を押している間は走る。足音が響く',
    quiet: true,
    lesson: true,
    when: (g) => g.tick > 300 && !foeNear(g, 20),
    by: ['run'],
    long: 7,
  },
  {
    id: 'map',
    text: '{map} で地図を開く',
    quiet: true,
    lesson: true,
    when: (g) => g.tick > 1400 && !foeNear(g, 20),
    by: ['map'],
    long: 7,
  },
  {
    id: 'bag',
    text: '{bag} で持ち物を開く',
    quiet: true,
    lesson: true,
    when: (g) => g.tick > 1900 && !foeNear(g, 20),
    by: ['bag'],
    long: 7,
  },
  {
    id: 'turn',
    text: '{turnLeft} {turnRight} で画面を回す',
    quiet: true,
    lesson: true,
    when: (g) => (g.tick > 2400 || g.state.hero.layer > 0) && !foeNear(g, 20),
    by: ['turnLeft', 'turnRight'],
    long: 7,
  },
  {
    id: 'build',
    text: '{build} で壁や戸を建てる',
    quiet: true,
    lesson: true,
    when: (g) => count(g.state.hero.bag, 'plank') > 3 && !foeNear(g, 20),
    by: ['build'],
    long: 8,
  },
]

export const urgent = (h: Hint | undefined) => !!h && !h.lesson
// 次に出す案内。asked は計算側と画面が知らせた案内、rested は前の案内から間を置いたか。
export function nextHint(
  g: Game,
  calm: boolean,
  asked: readonly string[],
  rested = true,
): Hint | undefined {
  // 起き上がるまでは操作できず、読んでも試せない。
  if (g.state.hero.act?.name === 'rise') return undefined
  const open = hints.filter((h) => !g.state.hints.includes(h.id) && (calm || !h.quiet)),
    told = asked.flatMap((id) => {
      if (id === 'bleed' && !canTend(g)) return []
      return open.find((h) => h.id === id) ?? []
    }),
    fits = (h: Hint) => rested && !!h.when?.(g)
  return (
    told.find(urgent) ??
    open.find((h) => urgent(h) && fits(h)) ??
    told[0] ??
    open.find((h) => !!h.lesson && fits(h))
  )
}
