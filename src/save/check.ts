import { reachMetres } from '../world/footpath'
import { isPatch, patchStrength } from '../world/masonry'
import { generatorVersion as latestGenerator } from '../world/version'
import design from '../../data/design.json' with { type: 'json' }
import {
  mapSymbols,
  distance,
  restHours,
  type Fighter,
  type Game,
  type House,
  type Kind,
  type Pos,
  type Stack,
} from '../game/model'
import { ticksPerHour } from '../game/sky'
import { stainLimit } from '../game/blood'
import { dashMetres, specialMoves } from '../game/ecology'
import {
  cargoLimits,
  crateSlots,
  defaultQuick,
  integrity,
  validLoadout,
  validStack,
  mass,
  quickBinding,
} from '../game/catalog'

const kinds = new Set<Kind>([
  'door',
  'wall',
  'window',
  'stone',
  'well',
  'shelf',
  'bed',
  'hearth',
  'torch',
  'tree',
  'apple',
  'grain',
  'branch',
  'rock',
  'straw',
  'fish',
  'field',
  'log',
  'scrap',
  'stairs',
  'bell',
  'bag',
  'cart',
  'boat',
  'facility',
  'loom',
  'grave',
  'post',
  'floor',
  'roof',
  'crate',
  'sign',
  'candle',
  'alarm',
  'mark',
])
const habits = new Set(['queue', 'till', 'pray', 'sweep', 'watch', 'haul', 'weave', 'tend'])

export class Unsupported extends Error {
  constructor() {
    super('この版では読み込めない世界です。世界を作った時と同じ版の旧塩街道で開いてください。')
  }
}
// 地図は保存済みのものをそのまま使い、生成関数を再実行しない。
// 公開前の版では地図の作りを変えるたびに、古い記録を読まずに断る。
export function checkVersion(g: Pick<Game, 'schemaVersion' | 'generatorVersion'>) {
  if (g.schemaVersion > 1 || (g.generatorVersion ?? latestGenerator) !== latestGenerator)
    throw new Unsupported()
  requireField(g.schemaVersion === 1 && Number.isInteger(g.generatorVersion), '版番号')
}

const bounded = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isFinite(n) && n >= min && n <= max
const natural = (n: number) => Number.isSafeInteger(n) && n >= 0
// 毎tick 1ずつ引いてゼロで止める値は、端数や負数を受け入れると解除できない。
const counter = (n?: number) => n === undefined || natural(n)
const canDash = (name: string): name is keyof typeof dashMetres => Object.hasOwn(dashMetres, name)
const optional = (n?: number) => n === undefined || Number.isFinite(n)
const flag = (value?: boolean) => value === undefined || typeof value === 'boolean'
const text = (s: string) => typeof s === 'string' && s.length <= 512 && !/[<>"'&]/.test(s)
const location = (p: Pos) =>
  bounded(p.x, 0, design.widthM) &&
  p.x < design.widthM &&
  bounded(p.y, 0, design.heightM) &&
  p.y < design.heightM &&
  (p.floor === 0 || p.floor === -1)
const rect = (p: House) =>
  location(p) && text(p.name) && bounded(p.w, 0.01, 128) && bounded(p.h, 0.01, 128)

function requireField(condition: boolean, field: string) {
  if (!condition) throw new Error('保存データの' + field + 'が不正です。')
}

const validSerial = (id: string, serial: number) =>
  !/^new-\d+$/.test(id) || Number(id.slice(4)) <= serial

function checkQuick({ quick, quickRefs, serial }: Game) {
  // 品目だけを登録した欄もそのまま読む。
  requireField(
    Array.isArray(quick) &&
      quick.length === defaultQuick.length &&
      (quickRefs === undefined || (Array.isArray(quickRefs) && quickRefs.length === quick.length)),
    'ショートカット',
  )
  const refs = quickRefs && new Map<string, string>()
  for (const [i, item] of quick.entries()) {
    requireField(text(item), 'ショートカット')
    const binding = quickBinding(item)
    requireField(item === '' || binding !== undefined, 'ショートカット')
    if (!quickRefs || !refs) continue
    const id = quickRefs[i]!
    if (id === null) continue
    requireField(
      binding === 'id' &&
        text(id) &&
        id.length > 0 &&
        validSerial(id, serial) &&
        (!refs.has(id) || refs.get(id) === item),
      'ショートカットの参照',
    )
    refs.set(id, item)
  }
  return refs
}

// 同じ束が棚と人物の双方に残る場合も、次の通番で衝突する場合も拒む。
export function checkWorld(g: Game) {
  const ids = new Set<string>()
  const keys = new Set<string>()
  const locks: string[] = []
  function register(id: string, item?: string) {
    requireField(text(id) && id.length > 0 && !ids.has(id) && validSerial(id, g.serial), '識別子')
    // 手放した一本は収納中・飛翔中・消費済みでもよい。同じIDの別物は認めない。
    if (refs?.has(id)) requireField(refs.get(id) === item, 'ショートカットの参照')
    ids.add(id)
  }
  function items(list: Stack[], equipment = false) {
    requireField(Array.isArray(list), '持ち物')
    for (const s of list) {
      register(s.id, s.item)
      if (s.item === 'key') keys.add(s.id)
      requireField(
        text(s.item) &&
          validStack(s) &&
          (s.frame === undefined || (s.item === 'panel' && text(s.frame))) &&
          (equipment || s.slot === undefined),
        '品目、数量または所有先',
      )
    }
  }
  function fighter(p: Fighter, name = '') {
    register(p.id)
    if (p.combat !== undefined) {
      const c = p.combat
      // 飛行経路を保存する前の降下にも、突進や跳躍と同じく残り距離がある。
      if (c.dash !== undefined)
        requireField(
          canDash(name) && bounded(c.dash, 0, dashMetres[name]),
          c.flight ? '飛行経路' : '戦闘記録',
        )
      const f = c.flight
      if (f !== undefined) {
        const active = f.phase === 'warn' || f.phase === 'dive' || f.phase === 'glide'
        requireField(
          (name === 'ワイバーン' || name === 'ガーゴイル') &&
            ['perch', 'cruise', 'warn', 'dive', 'glide', 'land', 'climb', 'rise'].includes(
              f.phase,
            ) &&
            (f.phase !== 'glide' || name === 'ワイバーン') &&
            natural(f.route) &&
            f.route < (name === 'ワイバーン' ? 8 : 3) &&
            (f.turn === undefined ||
              (name === 'ワイバーン' && f.route > 0 && natural(f.turn) && f.turn <= 6)) &&
            bounded(f.progress) &&
            (f.attack === undefined || natural(f.attack)) &&
            (f.awakeUntil === undefined || natural(f.awakeUntil)) &&
            (f.roof === undefined || text(f.roof)) &&
            (f.hits === undefined ||
              (Array.isArray(f.hits) && f.hits.length <= 1 && f.hits.every(text))) &&
            (!active ||
              ('z' in p &&
                typeof p.z === 'number' &&
                bounded(p.z, 0, 6) &&
                c.dash !== undefined &&
                f.attack !== undefined &&
                f.hits !== undefined &&
                'target' in p &&
                !!p.target)) &&
            (!['warn', 'climb'].includes(f.phase) ||
              (p.windup !== undefined && natural(p.windup) && p.windup > 0 && p.windup <= 60)),
          '飛行経路',
        )
      }
      const swing = c.swing
      requireField(
        typeof c === 'object' &&
          !Array.isArray(c) &&
          (c.special === undefined || specialMoves.includes(c.special)) &&
          [c.draw, c.aggressor, c.quarry, c.victim, c.entry, c.mount, c.snack].every(
            (s) => s === undefined || text(s),
          ) &&
          (c.prone === undefined ||
            (flag(c.prone) &&
              'name' in p &&
              ['歩く死者', '走る死者', '元衛兵'].includes(String(p.name)))) &&
          (c.rising === undefined ||
            (c.prone === true && natural(c.rising) && c.rising >= 1 && c.rising <= 75)) &&
          (c.trail === undefined || (natural(c.trail) && c.trail < 8)) &&
          (c.waypoint === undefined || location(c.waypoint)) &&
          [c.countered, c.barked, c.warned, c.beast, c.eaten, c.prowl].every(flag) &&
          (c.breach === undefined || typeof c.breach === 'string' ? text(c.breach ?? '') : false) &&
          (c.death === undefined || bounded(c.death)) &&
          [
            c.lookAfter,
            c.lookSince,
            c.routeSince,
            c.stare,
            c.feast,
            c.aim,
            c.pullUntil,
            c.runUntil,
            c.waitUntil,
            c.outside,
            c.exposed,
            c.hidden,
            c.gazeUntil,
            c.retreat,
            c.ignoreFood,
            c.replan,
            c.returnUntil,
          ].every(counter) &&
          (swing === undefined ||
            (text(swing.id) &&
              natural(swing.elapsed) &&
              natural(swing.duration) &&
              swing.duration > 0 &&
              swing.elapsed <= swing.duration &&
              Array.isArray(swing.hits) &&
              swing.hits.length <= 2 &&
              swing.hits.every(text))),
        '戦闘記録',
      )
    }
    requireField(
      location(p) &&
        bounded(p.hp, 0, 1000) &&
        Number.isFinite(p.angle) &&
        flag(p.moving) &&
        [p.stun, p.windup, p.cooldown, p.hit].every(counter),
      '人物',
    )
  }
  checkVersion(g)
  requireField(g.template !== undefined && natural(g.template) && g.template < 3, '村の地形')
  requireField(
    natural(g.seed) &&
      (g.layoutSeed === undefined ||
        (Number.isInteger(g.layoutSeed) && g.layoutSeed >= 0 && g.layoutSeed < 4294967296)) &&
      (g.repairs === undefined || (Array.isArray(g.repairs) && g.repairs.every(text))) &&
      g.seed <= 0xffffffff &&
      natural(g.tick) &&
      natural(g.serial) &&
      bounded(g.time) &&
      ['晴れ', '雨', '霧'].includes(g.weather) &&
      location(g.spawn),
    '世界',
  )
  const refs = checkQuick(g)
  requireField(
    [g.actors, g.props, g.houses, g.roads, g.shots, g.noises, g.visited, g.marks].every(
      Array.isArray,
    ),
    '地図',
  )
  requireField(
    text(g.notice) &&
      Number.isFinite(g.until) &&
      g.visited.every(
        (v) =>
          location(v) &&
          (v.end === undefined || (location(v.end) && distance(v, v.end) <= reachMetres + 1e-9)),
      ) &&
      g.marks.every((m) => location(m) && (m.kind === undefined || mapSymbols.includes(m.kind))) &&
      optional(g.tolled) &&
      (g.arrivals === undefined || Number.isInteger(g.arrivals)) &&
      (g.hinges === undefined ||
        (Array.isArray(g.hinges) &&
          g.hinges.every(
            (h) => text(h.id) && natural(h.until) && natural(h.span) && h.span > 0 && h.span <= 60,
          ))) &&
      (g.blood === undefined ||
        (Array.isArray(g.blood) &&
          g.blood.length <= stainLimit &&
          g.blood.every(
            (s) =>
              location(s) &&
              Number.isInteger(s.tick) &&
              Number.isFinite(s.angle) &&
              flag(s.drop) &&
              (s.wall === undefined ||
                (text(s.wall.id) &&
                  [s.wall.u, s.wall.v, s.wall.side, s.wall.z, s.wall.travel].every(
                    Number.isFinite,
                  ))),
          ))) &&
      (g.happened === undefined || (Array.isArray(g.happened) && g.happened.every(text))) &&
      (g.ending === undefined ||
        (['furnace', 'person', 'self'].includes(g.ending.choice) &&
          (g.ending.name === undefined || text(g.ending.name)) &&
          flag(g.ending.seen))) &&
      (g.discoveries === undefined || (Array.isArray(g.discoveries) && g.discoveries.every(text))),
    '記録',
  )
  const p = g.player
  fighter(p)
  items(p.items, true)
  requireField(validLoadout(p.items), '装備')
  requireField(
    ['従士', '弓兵', '工兵', '修道騎士'].includes(p.job) &&
      p.hp <= 100 &&
      [p.running, p.guard, p.slow, p.restFire, p.torchOut, p.mimic, p.fester, p.sealed].every(
        flag,
      ) &&
      [p.exposure, p.drying, p.bleedTicks, p.snare, p.bite, p.leg, p.arm].every(counter) &&
      (p.bed === undefined || text(p.bed)) &&
      (p.restBed === undefined || text(p.restBed)) &&
      [p.stamina, p.water, p.food, p.wet].every((n) => bounded(n, 0, 100)) &&
      [p.tired, p.dread].every((n) => n === undefined || bounded(n, 0, 100)) &&
      (p.splint === undefined || p.splint === 'leg' || p.splint === 'arm') &&
      (p.peek === undefined || text(p.peek)) &&
      natural(p.regen) &&
      natural(p.rest) &&
      p.rest <= Math.max(...restHours) * ticksPerHour &&
      natural(p.cold) &&
      typeof p.bleeding === 'boolean' &&
      typeof p.crouch === 'boolean',
    '体調',
  )
  const houses = new Set<string>()
  for (const h of g.houses) {
    register(h.id)
    requireField(
      rect(h) &&
        flag(h.tavern) &&
        (!h.tavern || h.name === '店') &&
        (h.history === undefined || ['raid', 'moved', 'intact'].includes(h.history)),
      '建物',
    )
    houses.add(h.id)
  }
  for (const prop of g.props) {
    register(prop.id)
    requireField(
      kinds.has(prop.kind) &&
        rect(prop) &&
        bounded(prop.hp, 0, 100000) &&
        (!isPatch(prop) || (Number.isInteger(prop.hp) && prop.hp <= patchStrength)) &&
        (prop.house === undefined || houses.has(prop.house)) &&
        (prop.to === undefined || location(prop.to)) &&
        (prop.dock === undefined || location(prop.dock)) &&
        flag(prop.open) &&
        flag(prop.salvaged) &&
        flag(prop.reinforced) &&
        flag(prop.barred) &&
        optional(prop.ready) &&
        optional(prop.stage) &&
        optional(prop.fuel) &&
        optional(prop.falls) &&
        optional(prop.angle) &&
        (prop.shaft === undefined || (prop.kind === 'bag' && bounded(prop.shaft, 0, 5))) &&
        (prop.pin === undefined ||
          (prop.shaft !== undefined &&
            prop.angle !== undefined &&
            text(prop.pin.face) &&
            text(prop.pin.item) &&
            bounded(prop.pin.u, -6, 6) &&
            bounded(prop.pin.v, -6, 6) &&
            bounded(prop.pin.pitch, -Math.PI / 2, Math.PI / 2))) &&
        optional(prop.bump) &&
        (prop.supports === undefined ||
          (Array.isArray(prop.supports) && prop.supports.every(text))),
      '設備',
    )
    if (prop.keyId !== undefined) {
      requireField(prop.kind === 'door' && text(prop.keyId), '鍵の参照')
      if (prop.hp > 0 && !prop.open) locks.push(prop.keyId)
    }
    items(prop.items)
    if (prop.kind === 'crate') requireField(prop.items.length <= crateSlots, '木箱の枠数')
    if (prop.kind === 'cart' || prop.kind === 'boat') {
      const limit = cargoLimits[prop.kind]
      requireField(
        prop.hp <= integrity && prop.items.length <= limit.slots && mass(prop.items) <= limit.grams,
        '積載量または耐久',
      )
    }
  }
  requireField(
    p.ride === undefined ||
      g.props.some(
        (t) => t.id === p.ride && (t.kind === 'boat' || t.kind === 'cart') && t.floor === p.floor,
      ),
    '運搬具',
  )
  for (const a of g.actors) {
    fighter(a, a.name)
    requireField(
      text(a.name) &&
        location(a.home) &&
        (a.target === undefined || location(a.target)) &&
        (a.work === undefined || location(a.work)) &&
        counter(a.search) &&
        [
          a.wispNight,
          a.wispStep,
          a.diedAt,
          a.harvestedAt,
          a.traded,
          a.offended,
          a.refugeUntil,
          a.vigil,
          a.pyre,
          a.told,
          a.tended,
          a.strain,
          a.counted,
          a.doom,
          a.bound,
        ].every(optional) &&
        flag(a.risen) &&
        (a.was === undefined || text(a.was)) &&
        (a.habit === undefined || habits.has(a.habit)) &&
        (a.laid === undefined || a.laid === 'candle' || a.laid === 'ash') &&
        optional(a.z),
      '生物',
    )
    items(a.items)
  }
  requireField(
    locks.every((id) => keys.has(id)),
    '施錠した戸の鍵',
  )
  for (const r of g.roads)
    requireField(
      typeof r.cart === 'boolean' &&
        Array.isArray(r.points) &&
        r.points.length >= 2 &&
        r.points.every(location),
      '道路',
    )
  for (const h of g.plots ?? [])
    requireField(
      text(h.id) &&
        text(h.use) &&
        location(h) &&
        bounded(h.w) &&
        bounded(h.h) &&
        [0, 1, 2, 3].includes(h.face) &&
        natural(h.seed),
      '廃墟',
    )
  for (const s of g.shots) {
    const weapon = design.weapons.find((w) => w.kind === 'ranged' && w.id === s.item)
    requireField(
      !!weapon &&
        bounded(s.range, 0, weapon.rangeM) &&
        Math.abs(Math.hypot(s.dx, s.dy, s.dz ?? 0) - 1) < 1e-6 &&
        (weapon.id === 'javelin' ? s.cargo?.item === 'javelin' : s.cargo === undefined) &&
        location(s) &&
        text(s.item) &&
        Number.isFinite(s.dx) &&
        Number.isFinite(s.dy) &&
        Number.isFinite(s.range) &&
        optional(s.dz) &&
        optional(s.z),
      '飛翔物',
    )
    if (s.cargo !== undefined) items([s.cargo])
  }
  for (const n of g.noises)
    requireField(
      location(n) &&
        natural(n.tick) &&
        text(n.name) &&
        bounded(n.radius) &&
        flag(n.prior) &&
        flag(n.faint),
      '音',
    )
}

// 読込・取込・書込の検査を共通にする。作業中の予約は持ち越さない。
export function parse(source: string): Game {
  try {
    const g: Game = JSON.parse(source)
    checkWorld(g)
    return g
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw new Error('保存データの形式が不正です。', { cause: error })
    throw error
  }
}
