import { layoutVersion, marshVersion, woodpileVersion } from '../world/version'
import { ceiling } from './gable'
import { canvas } from './marsh'
import { alehouse } from './tavern'
import { raceway } from './millrace'
import type { House } from '../game/model'
import { forward } from '../world/frontage'
import { type Paint, beam, cream, dark, iron, oak, rock, white, wood, tone } from './paint'
import { mat, noise } from './palette'
import { battlement, pennant, rafters } from './battlement'
import { firewood, linen, ruts, threshold } from './yard'
import { finish, pitch } from './roofing'

const signs = [-1, 1]
function flagstones(p: Paint, h: House, front: number) {
  const { x, y, w, h: d, name } = h
  if (name === '農家' || name === '猟師宅' || name === '粉屋' || name === '製材所') {
    for (let i = 0; i < 13; i++) {
      const a = noise(i, x),
        b = noise(y, i)
      const flour = name === '粉屋'
      const v = y + front * (d / 2 + (a - 0.5) * 2.03)
      const u = x + (b - 0.5) * 3.36
      p.ground(
        u,
        v,
        0.081,
        0.29 + 0.44 * a,
        0.36 + b * 0.53,
        flour ? 0xe9d8b4 : name === '製材所' ? 0xc89656 : 0x735537,
        mat.leaf,
        i,
      )
    }
    if (name === '粉屋') {
      for (let j = 0; j < 4; j++)
        p.ground(
          x - w * 0.28 + (j % 2) * 0.71,
          y - 0.78 + Math.floor(j / 2) * 0.71,
          0.084,
          0.62,
          0.59,
          0x87653e,
          mat.ring,
          0.21,
        )
    }
  }
}

// 店先の日除け。雨で色の抜けた一枚布が、支えの折れた側へ垂れている。
function canopy(p: Paint, x: number, y: number, z: number, s: number, color: number) {
  const sag = noise(x, y) > 0.5 ? 1 : -1
  for (let i = 0; i < 9; i++) {
    const u = x + (i - 4) * 0.56
    const torn = noise(i + x, y)
    if (torn < 0.14) continue
    const drop = 0.58 + Math.max(0, sag * (i - 4)) * 0.17
    const reach = 1.39 - (torn > 0.72 ? 0.4 : 0)
    const c = tone(color, 0.82 + torn * 0.3)
    p.quad(u - 0.28, y, z, 0.56, 0, -sag * 0.02, 0, reach * s, -drop, c, mat.plaster, 0.074, 0.19)
    if (torn > 0.3)
      p.quad(
        u - 0.28,
        y + reach * s,
        z - drop,
        0.56,
        0,
        0,
        0,
        0.03 * s,
        -0.14 - torn * 0.26,
        tone(c, 0.8),
        mat.plaster,
        0.07,
        0.05,
      )
  }
  for (const t of signs) {
    const low = t === sag ? 0.6 : 0
    p.rod(x + 2.38 * t, y, z - 1.09, 0, 1.31 * s, 0.41 - low, 0.12, beam)
  }
}
export function spouts(p: Paint, x: number, y: number, z: number) {
  for (const s of signs) {
    const u = x + 2.84 * s
    p.box(u, y, z, 0.51, 1.08, 0.33, rock, mat.stone)
    p.box(u, y + 0.34, z + 0.31, 0.49, 0.49, 0.44, 0xbebaaa)
    for (const t of signs) {
      p.rod(u, y, z + 0.34, t * 0.56, -0.41, 0.78, 0.17, 0x807d71)
      p.box(u + t * 0.23, y - 0.12, z + 0.24, 0.25, 0.23, 0.55, rock)
      p.box(u + t * 0.135, y + 0.59, z + 0.54, 0.104, 0.086, 0.09, iron)
    }
    p.box(u, y + 0.64, z + 0.34, 0.35, 0.33, 0.14, rock)
  }
}

export function homestead(p: Paint, h: House, cut: boolean, version: number, trim = false) {
  const { x, y, w, h: d, name } = h
  const front = forward(h)
  const yard = version >= layoutVersion && name === '農家' ? -front : front
  flagstones(p, h, yard)
  if (h.id === 'A-h0' && h.name === '製材所') raceway(p, h)
  ruts(p, h, front)
  if (name === '農家') {
    threshold(p, h, front, cut)
    firewood(p, h, yard, cut, version >= woodpileVersion)
  }
  if (version < 4 && (h.id === 'E-h1' || h.id === 'E-h2')) {
    // 西門と荷揚げ場。軒柱に載せた梁を飛来する二体の止まり場と同じ高さで結ぶ。
    p.box(x, y + 5, 3.19, 6.45, 0.39, 0.31, beam)
    for (const s of signs) {
      p.box(x + s * 2, y + 4.21, 3.16, 0.24, 1.84, 0.25, oak)
      p.box(x + s * 2, y + 3.62, 0.17, 0.29, 0.24, 3.19, beam)
      p.rod(x + s * 2, y + 3.62, 2.18, 0, 1.14, 1.03, 0.184, oak)
    }
    spouts(p, x, y + 5, 3.5)
  }
  if (cut && h.id === 'B-h1') rafters(p, h)
  if (cut) return
  const v = y + front * (d / 2 + 0.21)
  // 襲撃された棟には割れた板と斜めに垂れた庇の留め具。
  if (h.history === 'raid') {
    for (let j = 0; j < 4; j++) {
      const u = x - 1.87 + noise(x, j) * 0.66
      p.box(
        u,
        v + front * (0.23 + noise(y, j) * 0.49),
        0.06 + j * 0.018,
        1.08,
        0.15,
        0.062,
        j % 2 ? wood : beam,
        mat.wood,
        j * 0.36,
      )
    }
    p.rod(x + 1.14, v, 2.41, 1.33, 0, -0.63, 0.18, dark)
  }
  if (name === '門楼' || name === '塔') battlement(p, h, trim)
  else if (trim) ceiling(p, h, finish(h)[0])
  else {
    const peak = pitch(p, h)
    if (name === '詰所' || name === '渡守小屋' || name === '兵舎') {
      pennant(p, x, y, peak, name === '渡守小屋' ? 0x46524c : 0x5a2f28)
    }
  }
  switch (name) {
    case '店':
      if (h.tavern) alehouse(p, h)
      else canopy(p, x, v, 3.08, front, noise(x, y) > 0.49 ? 0x6e4338 : 0x4a524c)
      break
    case '農家':
    case '漁師宅': {
      const fish = name === '漁師宅'
      const line = y + yard * (d / 2 + 0.21)
      const u = x + w * 0.26
      p.rod(u - 1.07, line + yard * 0.31, 1.99, 2.18, 0, 0.11, 0.067, cream)
      for (const s of signs) p.rod(u + s * 1.07, line, 2.06, 0, yard * 0.39, 0, 0.14, beam)
      if (h.history === 'moved') break
      if (fish) {
        for (let j = 0; j < 6; j++) {
          const a = u - 0.82 + j * 0.31
          p.box(a, line + yard * 0.32, 1.38, 0.17, 0.19, 0.65, j % 2 ? 0x81a696 : 0xd6c394)
          p.box(a, line + yard * 0.32, 1.33, 0.27, 0.15, 0.12, 0x548188)
        }
      } else linen(p, h, u, line + yard * 0.315, yard)
      break
    }
    case '猟師宅':
      for (const s of signs) {
        p.rod(x, v, 3.02, s * 0.91, 0, 0.62, 0.14, cream)
        for (let i = 0; i < 3; i++)
          p.rod(x + s * (0.41 + i * 0.23), v, 3.28 + i * 0.16, s * 0.04, 0, 0.39, 0.095, cream)
      }
      p.box(x, v, 2.92, 0.35, 0.3, 0.53, cream)
      break
    case '舟小屋':
    case '渡守小屋':
      if (version >= marshVersion) {
        canvas(p, h)
        break
      }
      for (const s of signs) {
        p.rod(x - 2.36 + s * 0.78, v, 0.26, -s * 1.56, 0, 1.94, 0.12, oak)
        p.rod(x - 2.36 + s * 0.78, v, 0.26, -s * 0.36, 0, 0.45, 0.29, 0x428b80)
      }
      break
    case '炉屋':
    case '工房':
      for (const s of name === '炉屋' ? signs : [1]) {
        const u = x + s * w * 0.237
        const high = name === '炉屋' ? 7.89 + 0.39 * s : 5.71
        for (let j = 0; j < 6; j++) {
          const size = 1.55 - j * 0.141
          p.box(
            u,
            y,
            2.49 + (j * (high - 2.49)) / 6,
            size,
            size,
            (high - 2.49) / 6 + 0.06,
            tone(0xa2593e, 1 - j * 0.072),
            mat.stone,
          )
        }
        p.box(u, y, high, 1.06, 1.03, 0.34, iron)
        p.ground(u, y, high + 0.35, 0.63, 0.63, dark)
      }
      break
    case '製材所':
    case '倉庫':
    case '粉屋': {
      const u = x - w * 0.26,
        z = name === '製材所' || trim ? 2.42 : 3.91
      p.box(u, v + front * 0.62, z, 0.26, 1.78, 0.26, beam)
      p.rod(u, v, z - 0.81, 0, front * 0.91, 0.87, 0.14, oak)
      p.box(u, v + front * 1.34, z - 0.22, 0.35, 0.31, 0.36, iron)
      p.box(u, v + front * 1.34, 0.88, 0.081, 0.081, z - 1.09, cream)
      p.rod(u, v + front * 1.34, 0.76, 0.18, 0, 0.187, 0.1, iron)
      if (name === '製材所')
        for (let j = 0; j < 5; j++)
          p.box(
            x + w * 0.248,
            v + front * 0.21,
            0.08 + j * 0.144,
            1.82 + noise(x, j) * 0.43,
            0.67,
            0.13,
            j % 2 ? wood : oak,
            mat.wood,
          )
      break
    }
    case '詰所':
    case '兵舎':
      for (const t of signs) {
        const u = x + t * 2.11
        p.box(u, v, 1.11, 0.83, 0.18, 1.34, 0x993923)
        p.box(u, v, 1.11, 0.156, 0.19, 1.34, white)
        p.box(u, v, 1.76, 0.83, 0.2, 0.132, white)
      }
  }
}
