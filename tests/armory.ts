import assert from 'node:assert/strict'
import design from '../data/design.json' with { type: 'json' }
import { transferPlan } from '../src/game/inventory'
import { region, pos, type Land, type Pos, type Prop } from '../src/game/model'
import { start } from './journey'
import { reach } from '../src/ui/interact'
import { move } from '../src/world/space'

// 地域だけの一致や、人型が持っている武器は数えない。
const sources: Record<string, string> = {
  knife: 'D　農家の台所',
  sword: 'D　詰所',
  axe: 'A　製材所',
  staff: 'D　納屋',
  mace: 'D　教会の武具棚',
  spear: 'F　渡守小屋',
  poleaxe: 'B　兵舎',
  bill: 'E　門楼',
  club: 'A　小屋',
  hammer: 'C　工房',
  greatsword: 'B　塔',
  bow: 'A　猟師宅',
  longbow: 'B　門楼',
  crossbow: 'E　倉庫',
  sling: 'F　漁師宅',
  javelin: 'C　坑夫宅',
}
const armor: Record<string, string> = {
  shield: 'D　詰所',
  buckler: 'E　門楼', // 市壁の詰所は門楼内。
  leather: 'A　猟師宅',
  mail: 'B　兵舎',
  helmet: 'E　門楼',
}

export function checkArmory(land: Land, seed: number) {
  assert.equal(design.weapons.length, 16)
  assert.deepEqual(Object.fromEntries(design.weapons.map((w) => [w.id, w.source])), sources)
  const g = start(land, seed, '修道騎士')
  const stores = g.props.filter(
    (b) => b.floor === 0 && b.house && (b.kind === 'shelf' || b.kind === 'crate'),
  )
  const houses = new Map(g.houses.map((h) => [h.id, h]))
  const result = new Map<string, { shelf: Prop; position: Pos }>()
  for (const [id, source] of Object.entries({ ...sources, ...armor })) {
    const room = source.slice(2).split('の')[0]
    const found = stores.some((b) => {
      if (region(b) !== source[0]) return false
      const home = houses.get(b.house!)
      if (!home || home.name !== room || region(home) !== source[0]) return false
      const s = b.items.find((i) => i.item === id && i.wear > 0)
      if (!s) return false
      if ((id === 'knife' && b.name !== '食器棚') || (id === 'mace' && b.name !== '武器架'))
        return false
      // checkPassagesで小路から各戸中央までを確認済み。続きは実際の移動衝突、
      // UIの操作対象と持ち出し判定を通す。生成した収納は書き換えない。
      const p = g.player
      Object.assign(p, pos(home))
      move(g, p, 0, b.y - home.y)
      move(g, p, b.x - home.x - Math.sign(b.x - home.x) * 1.5, 0)
      if (!reach(g).includes(b) || transferPlan(g, s.id, b).error) return false
      result.set(id, { shelf: b, position: pos(p) })
      return true
    })
    assert(found, source + ' から持ち出せない ' + id)
  }
  return result
}
