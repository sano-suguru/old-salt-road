// 人物と敵の連続した姿を、ゲームと同じ投影で PNG に並べる。
import path from 'node:path'
import { Cast, register, type Body } from '../src/body/index.ts'
import { stride, Volumes } from '../src/body/core/volume.ts'
import type { Act, Mind, Subject } from '../src/body/subject.ts'
import { render, sheet, type Shape } from './preview.ts'
import { usage } from './usage.ts'

const grain = (x: number, y: number, z: number) => {
  const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
  return v - Math.floor(v)
}
const ease = (f: number) => f * f * (3 - 2 * f)
const smear = (x: number, y: number, z: number) => {
  const i = [Math.floor(x), Math.floor(y), Math.floor(z)] as const,
    u = ease(x - i[0]),
    v = ease(y - i[1]),
    w = ease(z - i[2])
  let sum = 0
  for (const a of [0, 1])
    for (const b of [0, 1])
      for (const c of [0, 1])
        sum +=
          grain(i[0] + a, i[1] + b, i[2] + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w)
  return sum
}
// 1体1部位28値を、確認用の描画器の形へ直す。染料と返り血はシェーダと同じ式で混ぜる。
// x0, y0 は、画面の中央に置く地面の位置。
export function shapes(v: Volumes, x0 = 0, y0 = 0): Shape[] {
  return Array.from({ length: v.count }, (_, n) => {
    const a = v.data.slice(n * stride, (n + 1) * stride),
      model = v.models[n]!
    const { colors, normals, w, d, h } = model
    const m = [a[0]!, a[4]!, a[8]!, a[1]!, a[5]!, a[9]!, a[2]!, a[6]!, a[10]!, a[3]!, a[7]!, a[11]!]
    const [gore, wet, flash, seed] = [a[24]!, a[25]!, a[26]!, a[27]!]
    return {
      w,
      d,
      h,
      m: [
        a[0]!,
        a[1]!,
        a[2]!,
        a[4]!,
        a[5]!,
        a[6]!,
        a[8]!,
        a[9]!,
        a[10]!,
        m[9]! - x0,
        m[10]! - y0,
        m[11]!,
      ],
      read: (i, out) => {
        const kind = colors[i * 4 + 3]!
        if (!kind) return false
        const rgb = [colors[i * 4]!, colors[i * 4 + 1]!, colors[i * 4 + 2]!]
        if (kind < 5) {
          const dye = a[19 + kind]!
          rgb[0]! *= (1.6 * ((dye >> 16) & 255)) / 255
          rgb[1]! *= (1.6 * ((dye >> 8) & 255)) / 255
          rgb[2]! *= (1.6 * (dye & 255)) / 255
        }
        out[6] = kind === 5 ? 1 : 0
        for (let j = 0; j < 3; j++) out[3 + j] = (normals[i * 4 + j]! - 128) / 127
        if (kind !== 5) {
          const x = i % w,
            y = Math.floor(i / w) % d,
            z = Math.floor(i / (w * d))
          const o = seed * 17,
            pool = smear((x + o) * 0.13, (y + o) * 0.13, (z + o) * 0.1),
            drip = smear((x + o) * 0.42, (y + o) * 0.42, (z + o) * 0.045),
            dry = 0.2 + 0.42 * Math.min(1, gore * 1.7) - (pool * 0.72 + drip * 0.28),
            t = Math.min(1, dry / 0.12),
            k = ease(t),
            blood = [51 - 20.4 * k, 7.65 - 4.1 * k, 6.4 - 2.8 * k],
            hit = [204, 184, 153]
          for (let j = 0; j < 3; j++) {
            if (gore > 0 && dry > 0) rgb[j]! += (blood[j]! - rgb[j]!) * 0.86
            rgb[j]! *= 1 - 0.38 * wet
            rgb[j]! += (hit[j]! - rgb[j]!) * 0.4 * flash
          }
        }
        out.set(rgb.map((c) => Math.min(255, c)))
        return true
      },
    }
  })
}
const minds: readonly Mind[] = [
  'idle',
  'work',
  'wander',
  'wary',
  'notice',
  'chase',
  'rest',
  'eat',
  'flee',
]
const asMind = (n: string) => minds.find((m) => m === n) ?? 'idle'
// 動作ごとの、ふつうの長さ（秒）。
const spans: Record<string, readonly [number, number, number]> = {
  slash: [0.23, 0.13, 0.33],
  heavy: [0.55, 0.15, 0.7],
  thrust: [0.28, 0.1, 0.42],
  stab: [0.17, 0.1, 0.3],
  blunt: [0.3, 0.1, 0.5],
  drive: [1.7, 0.16, 1.14],
  reload: [0, 0, 1.7],
  loose: [0, 0.05, 0.2],
  draw: [0.8, 0, 0],
  shove: [0.17, 0.1, 0.27],
  dodge: [0.05, 0.25, 0.15],
  throw: [0.35, 0.07, 0.35],
  cast: [0.4, 0.2, 0.6],
  drink: [0.4, 0.8, 0.4],
}
if (import.meta.main) {
  usage(`node tools/lineup.ts <種類…> [--act=slash] [--frames=8] [--k=48] [--night] [--dirs=4] [--seeds=6] [--mask]
  ほかに --right=sword --left=shield --back=bow --speed=1.6 --run --crouch --guard --power=0.4 --vein=3
  --slope=1.8 --routine=pray --mind=chase --lost=armL --form=risen:1,seat:0.4 --time=1.2 --out=名前
行は種類か個体か向き、列は時刻。--act があれば動作の初めから終わりまでを等間隔に並べる。`)
  const args = process.argv.slice(2)
  const has = (n: string) => args.includes(`--${n}`)
  const option = (n: string, d: string) =>
    args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
  const kinds = args.filter((a) => !a.startsWith('--'))
  // --with=people のように、まだ index.ts につないでいない登録表を読み込む。
  const extra = option('with', '').split(',').filter(Boolean)
  const tables: Record<string, Record<string, Body>>[] = await Promise.all(
    extra.map((name) => import(`../src/body/foe/${name}.ts`)),
  )
  for (const more of tables) for (const table of Object.values(more)) register(table)
  const name = option('act', ''),
    frames = Number(option('frames', name || has('walk') ? '8' : '1')),
    k = Number(option('k', '48')),
    dirs = Number(option('dirs', '1')),
    seeds = Number(option('seeds', '1')),
    speed = Number(option('speed', '0')),
    mask = has('mask'),
    night = has('night')
  const [wind = 0, hit = 0, rest = 0] = option('span', '')
    ? option('span', '').split(',').map(Number)
    : (spans[name] ?? [0.6, 0.8, 0.6])
  const whole = wind + hit + rest
  const form = Object.fromEntries(
    option('form', '')
      .split(',')
      .filter(Boolean)
      .map((p) => [p.split(':')[0]!, Number(p.split(':')[1])]),
  )
  const held = (n: string) => {
    const [item, ...flags] = option(n, '').split('+')
    return item
      ? {
          item,
          lit: !flags.includes('out'),
          nocked: !flags.includes('empty'),
          dull: flags.includes('dull'),
          broken: flags.includes('broken'),
        }
      : undefined
  }
  const wide = Number(option('wide', '2.3')),
    tall = Number(option('tall', '2.5'))
  const w = Math.round(wide * k),
    h = Math.round(tall * k)
  const tiles: Uint8Array[] = []
  for (const kind of kinds)
    for (let seed = 0; seed < seeds; seed++)
      for (let dir = 0; dir < dirs; dir++) {
        const cast = new Cast()
        // 動きの続きを作るため、描く前から時間を進めておく。
        const lead = Number(option('lead', '1.2')),
          from = Number(option('time', '0'))
        const step = 1 / 30
        const long = name ? whole : Number(option('long', speed ? '0.7' : '2'))
        const dead = option('dead', ''),
          rise = has('rise')
        const facing = (Number(option('face', '35')) * Math.PI) / 180
        let next = 0
        for (let t = -lead; next < frames; t += step) {
          const at = from + (next * long) / Math.max(1, frames - (name ? 1 : 0))
          const shot = t + 1e-6 >= at
          const now = shot ? at : t
          const act: Act | undefined =
            name && now >= 0
              ? {
                  name,
                  t: now,
                  wind,
                  hit,
                  rest,
                  pitch: Number(option('pitch', '0')),
                  power: option('power', '')
                    ? Number(option('power', ''))
                    : name === 'draw'
                      ? Math.min(1, now / whole)
                      : 0,
                }
              : undefined
          const s: Subject = {
            id: 'a',
            kind,
            seed: 7 + seed * 131 + Number(option('seed', '0')),
            x: Math.cos(facing) * speed * now,
            y: Math.sin(facing) * speed * now,
            z: 0,
            facing,
            crouch: has('crouch'),
            guard: has('guard') || ['draw', 'loose', 'reload'].includes(name),
            running: has('run'),
            pitch: Number(option('slope', '0')),
            act,
            right: held('right'),
            left: held('left'),
            back: held('back'),
            vein: Number(option('vein', '0')),
            gore: Number(option('gore', '0')),
            breath: Number(option('breath', '0')),
            form,
            ...(option('mind', '') && { mind: asMind(option('mind', '')) }),
            ...(option('routine', '') && { routine: option('routine', '') }),
            ...(option('lost', '') && { lost: option('lost', '').split(',') }),
            ...(option('beat', '') && { beat: Number(option('beat', '')) }),
            ...(has('hurt') && now >= 0 && { hurt: now }),
            ...(dead && now >= 0 && { dead: now + Number(dead) }),
            ...(option('fell', '') && { fell: facing + Number(option('fell', '')) }),
            ...(rise && { rise: Math.max(0, Math.min(1, now / long)) }),
            ...(option('stagger', '') && { stagger: Number(option('stagger', '')) }),
          }
          const out = new Volumes()
          cast.draw(out, s, lead + now + 10)
          if (!shot) continue
          next++
          const list = shapes(out, s.x, s.y)
          const tile = render(list, w, h, k, ((30 + dir * 90) * Math.PI) / 180, {
            night,
            ground: !mask,
          })
          if (mask)
            for (let i = 0; i < tile.length; i += 3) {
              const void0 =
                tile[i] === (night ? 0x14 : 0x55) && tile[i + 1] === (night ? 0x15 : 0x56)
              tile.fill(void0 ? 0xc8 : 0x10, i, i + 3)
            }
          tiles.push(tile)
        }
      }
  const file = path.resolve(
    'coverage/lineup',
    `${option('out', [...kinds, name].filter(Boolean).join('-'))}.png`,
  )
  const cols = Number(
    option(
      'cols',
      String(frames > 1 ? frames : seeds > 1 ? seeds : dirs > 1 ? dirs : tiles.length),
    ),
  )
  sheet(file, tiles, w, h, cols, Number(option('scale', '1')))
  console.log(file, `${w * cols}×${h * Math.ceil(tiles.length / cols)}`)
}
