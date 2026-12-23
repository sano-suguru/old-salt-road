import { apart } from './frames'
// 配置を変えずに姿勢を比較するため、同じ個体を繰り返し描画する。
import ecology from '../data/ecology.json' with { type: 'json' }
import { generate } from '../src/world/land'
import { start } from '../tests/journey'
import { shallows } from '../src/game/shore'
import { strike, wound } from '../src/game/strikes'
import { stack, validLoadout } from '../src/game/catalog'
import { kit } from '../tests/journey'
import type { Actor, Game, Job, Player } from '../src/game/model'
import { pipeline } from '../src/view/pipeline'
import { Paint } from '../src/view/paint'
import { figure } from '../src/view/figures'
import { projection } from '../src/view/projection'
import { W, H } from '../src/view/pixels'
import { still } from './still'

type Cell = { name: string; pose: string; subject: Player | Actor }
type Sheet = { id: string; rows: Cell[][] }

function equipment(g: Game, job: Job) {
  const p = { ...g.player, job, items: kit(job) }
  const row: Cell[] = []
  function add(pose: string, subject: Player) {
    if (!validLoadout(subject.items)) throw Error(job + ' ' + pose)
    row.push({ name: job, pose, subject: structuredClone(subject) })
  }
  add('待機', p)
  add('歩行', { ...p, moving: true })
  // 構えと打撃は武器の絵だけ手で動かさず、実際の入力処理を通す。
  const game = { ...g, player: structuredClone(p), actors: [], props: [], shots: [], noises: [] }
  const aim = { x: p.x + 5, y: p.y, floor: p.floor }
  const input = (guard: boolean, attack: boolean) =>
    strike(game, { aim, guard, attack, push: false })
  const bow = job === '弓兵'
  input(true, false)
  add(bow ? '引き始め' : '防御', game.player)
  if (bow) for (let t = 1; t < 17; t++) input(true, false)
  else {
    input(false, true)
    while (game.player.windup) input(false, false)
  }
  add(bow ? '引き絞り' : '打撃', game.player)
  add('被弾', { ...p, hit: 6 })
  add('死亡', { ...p, hp: 0, items: [] })
  for (const armor of ['leather', 'mail']) {
    const items = p.items.filter((s) => s.slot !== 'armor')
    items.push({ ...stack('armor', armor), slot: 'armor' })
    if (armor === 'mail') items.push({ ...stack('helmet', 'helmet'), slot: 'head' })
    add(armor === 'mail' ? '鎖帷子と鉄兜' : '革の胴着', { ...p, items })
  }
  return row
}

function sheets(g: Game) {
  function take(name: string, pose: string, change: Partial<Actor> = {}): Cell {
    const found = g.actors.find((a) => a.name === name)
    if (!found) throw Error(name)
    const subject = { ...found, combat: {}, moving: false, ...change }
    if (pose === '死亡' || pose === '被弾') wound(g, subject, pose === '死亡' ? subject.hp : 8)
    return { name, pose, subject }
  }
  function row(name: string, hostile = true) {
    const combat = name === '人狼' ? { beast: true } : {}
    const list = [take(name, '待機', { combat }), take(name, '移動', { moving: true, combat })]
    if (hostile) list.push(take(name, '攻撃予備', { windup: 9, combat }))
    return [...list, take(name, '被弾', { combat }), take(name, '死亡', { combat })]
  }
  const reveal = (name: string) => [
    take(name, '伏せ', { combat: { prone: true } }),
    take(name, '起き上がり', { combat: { prone: true, rising: 15 } }),
  ]
  const ford = { x: 561, y: 1540, floor: 0 }
  if (!shallows(g, ford)) throw Error('撮影用の浅瀬を要確認')
  const jobs: Job[] = ['従士', '弓兵', '工兵', '修道騎士']
  const giant = row('納骨堂の巨人')
  const fallen = giant.pop()!
  const result: Sheet[] = [
    { id: 'jobs', rows: jobs.map((job) => equipment(g, job)) },
    {
      id: 'village',
      rows: ['ヨースト', 'ベルタ', 'マティス', '兎'].map((name) => row(name, false)),
    },
    { id: 'dead', rows: ['歩く死者', '走る死者', '這う死者', '元衛兵'].map((name) => row(name)) },
    { id: 'night', rows: ['食屍鬼', '溺死者', '人狼', '死んだ猟犬'].map((name) => row(name)) },
    { id: 'gate', rows: [row('トロール'), row('黒騎士')] },
    {
      id: 'ford',
      rows: [
        row('水馬'),
        row('バジリスク'),
        [take('水馬', '潜伏', ford), take('溺死者', '潜伏', ford)],
      ],
    },
    {
      id: 'crypt',
      rows: [
        giant,
        [...reveal('歩く死者'), ...reveal('元衛兵')],
        [
          take('人狼', '猟師'),
          take('人狼', '変身', { windup: 45, combat: { special: 'shift' } }),
          take('人狼', '扉', { windup: 10, combat: { beast: true, special: 'open' } }),
          take('人狼', '死亡'),
          fallen,
        ],
      ],
    },
    {
      id: 'quay',
      rows: [
        [
          take('マティスの馬', '待機'),
          take('マティスの馬', '向き替え', { angle: Math.PI / 4 }),
          take('鬼火', '発光', { moving: true }),
        ],
        row('首のない軍馬', false),
        [
          take('トロール', '牽制', { windup: 10, combat: { special: 'warn' } }),
          take('走る死者', '息継ぎ', { windup: 9, combat: { special: 'sprint' } }),
          take('納骨堂の巨人', '格子の前', { combat: { returnUntil: 90 }, search: 12 }),
        ],
      ],
    },
    {
      id: 'rush',
      rows: [
        [
          take('首のない軍馬', '突進予備', { windup: 15, combat: { special: 'charge', dash: 10 } }),
          take('首のない軍馬', '突進', { moving: true, combat: { dash: 6 } }),
        ],
        [
          take('食屍鬼', '跳躍予備', { windup: 10, combat: { special: 'leap', dash: 4 } }),
          take('食屍鬼', '跳躍', { moving: true, combat: { dash: 2 } }),
        ],
      ],
    },
    {
      id: 'eyes',
      rows: [
        [take('バジリスク', '視線予備', { windup: 9, combat: { special: 'gaze' } })],
        [take('バジリスク', '視線', { combat: { stare: 37 } })],
      ],
    },
  ]
  const wings = ['ワイバーン', 'ガーゴイル']
  for (const pose of ['止まり', '巡航', '降下予備', '降下', '着地', '被弾', '死亡']) {
    const pair = wings.map((name) => {
      const z = name === 'ワイバーン' ? 6 : 3.5
      switch (pose) {
        case '止まり':
          return take(name, pose, { z })
        case '巡航':
          return take(name, pose, { z, moving: true })
        case '降下予備':
          return take(name, pose, {
            z,
            windup: z === 6 ? 24 : 14,
            combat: { special: 'dive', dash: 5 },
          })
        case '降下':
          return take(name, pose, { z: z / 2, moving: true, combat: { dash: 2.5 } })
        case '着地':
          return take(name, pose, { z: 0, cooldown: 45 })
        default:
          return take(name, pose, { z: 0 })
      }
    })
    result.push({ id: 'wing-' + pose, rows: [pair] })
  }
  result.push({
    id: 'claws',
    rows: [
      [
        take('ガーゴイル', '地上歩行', { z: 0, moving: true }),
        take('ガーゴイル', '爪', { z: 0, windup: 9 }),
        take('ガーゴイル', '登攀', { z: 1.75, windup: 30, combat: { special: 'climb' } }),
      ],
    ],
  })
  const names = new Set(result.flatMap((s) => s.rows.flat().map((c) => c.name)))
  for (const { name } of ecology.species) if (!names.has(name)) throw Error(name + 'の姿勢がない')
  return result
}

// 試験専用ページ。描画先を作るのは一度だけ。出力と内部画面を共に左上原点へ揃える。
function darkened(pixel: number, floor: number) {
  const parts = [0, 8, 16].map((n) => ((pixel >> n) & 255) / Math.max(1, (floor >> n) & 255))
  return Math.max(...parts) < 1 && Math.max(...parts) - Math.min(...parts) < 0.16
}
export function studio(only?: string) {
  const g = start(generate(518), 518, '従士')
  g.tick = 21
  const list = sheets(g).filter((s) => !only || s.id === only)
  if (!list.length) throw Error('未知の台紙 ' + only)
  const canvas = document.createElement('canvas')
  canvas.width = W * 2
  canvas.height = H * 2
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const render = pipeline(gl)
  let source: WebGLFramebuffer | null = null
  const transfer = gl.blitFramebuffer.bind(gl)
  gl.blitFramebuffer = (...args) => {
    if (!gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING))
      source = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    transfer(...args)
  }
  const saveCanvas = document.createElement('canvas')
  const ctx = saveCanvas.getContext('2d')!
  function capture(scale: number) {
    const w = W * scale,
      h = H * scale
    const pixels = new Uint8Array(w * h * 4)
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    saveCanvas.width = w
    saveCanvas.height = h
    const image = ctx.createImageData(w, h)
    for (let y = 0; y < h; y++)
      image.data.set(pixels.subarray(4 * w * y, 4 * w * (y + 1)), 4 * w * (h - y - 1))
    ctx.putImageData(image, 0, 0)
    return {
      png: saveCanvas.toDataURL().split(',')[1]!,
      pixels: new Uint32Array(image.data.buffer),
    }
  }
  const bg = new Paint(),
    p = new Paint()
  const vacant = new Paint()
  let floor = new Uint32Array(0)
  return (angle: number, k: number) => {
    const c = { x: 0, y: 0, k, angle, low: false, alpha: 0 }
    const lens = projection(angle, k)
    bg.start(c, g.tick / 30)
    vacant.start(c, g.tick / 30)
    bg.ground(0, 0, -0.08, 180, 180, 0x847968)
    return list.map(({ id, rows }, i) => {
      p.start(c, g.tick / 30)
      const cells = rows.flatMap((row, r) =>
        row.map(({ name, pose, subject }, j) => {
          const left = Math.floor((j * W) / row.length),
            right = Math.floor(((j + 1) * W) / row.length)
          const top = (r * H) / rows.length,
            bottom = ((r + 1) * H) / rows.length
          // 長い突進線や扇形の視線は先端と足元の中点を撮る。
          const d =
            id === 'eyes' ? 7 : id === 'rush' && 'combat' in subject ? subject.combat.dash! : 0
          const center = lens.project(d / 2, 0, 0)
          const x = Math.round((left + right) / 2 - center.x),
            y = Math.round(
              top + (bottom - top) * (d ? 0.59 : id === 'crypt' ? 0.74 : 0.66) - center.y,
            )
          const at = lens.unproject(x - W / 2, y - H / 2, 0)
          // 撮影台で全員を同じ近距離・同じ方角にする。攻撃予告も足元に追従する。
          const a = {
            ...subject,
            ...(pose === '潜伏' ? {} : at),
            angle: pose === '向き替え' ? Math.PI / 4 : 0,
          }
          Object.assign(g.player, at)
          figure(p, g, a, true, at)
          return { name, pose, left, right, top, bottom }
        }),
      )
      const shoot = (paint: Paint, back?: Paint) => {
        source = null
        // 松明の光は床の色も変える。姿の輪郭を比べるため、ここでは灯さない。
        render({ ...still(paint, c, back), lampCount: 0 })
        if (!source) throw Error('内部画面の転送なし')
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
        return capture(1)
      }
      // 画面には周辺の暗さとざらつきがある。誰もいない床との差を姿とみなす。
      const none = i === 0 ? shoot(vacant, bg).pixels : floor
      floor = none
      const inner = shoot(p)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
      const outer = capture(2)
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGLの描画に失敗 ' + id)
      for (let y = 0; y < H * 2; y++)
        for (let x = 0; x < W * 2; x++)
          if (outer.pixels[y * W * 2 + x] !== inner.pixels[(y >> 1) * W + (x >> 1)])
            throw Error('転送中に混色 ' + id + ' ' + x + ',' + y)
      const inventory = cells.map(({ name, pose, left, right, top, bottom }) => {
        let count = 0
        const colors = new Set<number>()
        for (let y = top; y < bottom; y++)
          for (let x = left; x < right; x++) {
            const pixel = inner.pixels[x + y * W]!
            if (apart(pixel, none[x + y * W]!) > 7) {
              // 落ちた影は隣の枠へ伸びてよい。床より明るいか、色の違う画素だけを体とみなす。
              if (
                (x === left || x === right - 1 || y === top || y === bottom - 1) &&
                !darkened(pixel, none[x + y * W]!)
              )
                throw Error(
                  '枠外にはみ出し ' +
                    [name, pose, k, angle, x, y, pixel.toString(16), none[x + y * W]!.toString(16)],
                )
              count++
              colors.add(pixel)
            }
          }
        if (!count) throw Error('画面に姿がない ' + [name, pose, k, angle])
        return { name, pose, left, right, top, bottom, count, colors: colors.size }
      })
      if (id === 'village' || id === 'dead' || id === 'jobs') {
        // 各列の同じ大きさの枠で比較する。倒れた後も衣装や体勢を区別する。
        function distinct(group: typeof inventory) {
          for (const [index, a] of group.entries())
            for (const b of group.slice(index + 1)) {
              let different = 0
              const offset = b.left - a.left + (b.top - a.top) * W
              for (let y = a.top; y < a.bottom; y++)
                for (let x = a.left; x < a.right; x++) {
                  const q = x + y * W
                  const here = inner.pixels[q] !== none[q]
                  if (here !== (inner.pixels[q + offset] !== none[q + offset])) different++
                }
              if (different < 6) throw Error('同じ絵 ' + [a.name, a.pose, b.name, b.pose, k, angle])
            }
        }
        distinct(inventory.filter((cell) => cell.pose === '死亡'))
        distinct(inventory.filter((cell) => cell.name !== '兎' && cell.pose === '待機'))
        distinct(inventory.filter((cell) => cell.name === '兎' && cell.pose !== '移動'))
      }
      return { id, inventory, inner: inner.png, outer: outer.png }
    })
  }
}
