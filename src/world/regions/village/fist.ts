import { grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { tower } from './tower.ts'
import { rocks } from './yard.ts'

const palm = { x: 431, y: 235 }
const knuckles = 17
const inward = (x: number, y: number, k: number) => ({
  x: x + (palm.x - x) * k,
  y: y + (palm.y - y) * k,
})
// 五つの岩。4本目の楔を打つまでは立ち、打つと内側へ寄り、最後に村を握り込む。
export function fist(s: Site) {
  for (const [name, x, y, turn] of rocks) {
    s.put(name, x, y, { turn, up: -0.4, when: '!closing' })
    const near = inward(x, y, 0.2)
    s.put(name, near.x, near.y, { turn, up: -0.8, when: 'gripping' })
    s.during('gripping', () => {
      // 岩が通った跡。柵は折れ、土がめくれている。
      const track = inward(x, y, 0.03)
      s.put('graveOpen', track.x, track.y, { turn, size: 1.5 })
      s.put('scree', near.x + 4, near.y + 5, { turn })
      s.put('palisadeBroken', near.x - 4.5, near.y + 4, { turn: turn + 0.7 })
    })
  }
  s.during('closed', () => {
    // 指を隙間なく重ね、家々のあった所を塞ぐ。
    for (let i = 0; i < knuckles; i++) {
      const a = (i / knuckles) * Math.PI * 2,
        r = 21 + 1.6 * Math.sin(i * 2.4)
      const name = i % 3 === 1 ? 'fingerMid' : rocks[i % rocks.length]![0]
      s.put(name, palm.x + Math.cos(a) * r * 1.12, palm.y + Math.sin(a) * r * 0.92, {
        turn: a + (i % 2) * 0.5,
        up: -1.4 - (i % 4) * 0.7,
      })
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3
      s.put('fingerMid', palm.x + Math.cos(a) * 11.5, palm.y + Math.sin(a) * 10, {
        turn: a * 1.7,
        up: -0.4 + (i % 2),
      })
    }
    things(s, [
      ['fingerMid', palm.x, palm.y, 0.6, { up: 1 }],
      ['houseCrushed', 459, 240, 0.3],
      ['houseCrushed', 404, 261, 1.2],
      ['houseCrushed', 456, 262, 2.6],
      ['houseCrushed', 420, 205, 0.2],
      ['rubbleLane', 466, 226, 1.4],
      ['rubbleLane', 414, 272, 0.4],
      ['watchtower', 437, 204.5, 0.5],
      ['cartOverturned', 477, 239, 0.6],
      ['tomb0', 463.2, 228.4, 0.1],
      ['graveOpen', 469, 231, 0.05],
      ['signpost', 487, 231.5, 0.4],
    ])
    // 血を汲む塔は指の間で折れ、頂だけが外へ倒れている。
    s.put('towerStump', tower.x, tower.y, { turn: 0.24 })
    s.put('towerTop', 469.6, 233.2, { turn: 0.3 })
    s.put('towerBell', 484.2, 239.6, { up: 1.1, turn: 1.1 })
    grove(
      s,
      'debris',
      431,
      236,
      48,
      ['scree', 'rockC', 'rockB', 'joist', 'potShards', 'boulder1'],
      {
        n: 60,
        gap: 0.6,
        road: 0,
      },
    )
    s.zone('fist', palm.x, palm.y, 52, { wide: true })
    s.post('fist', 'sign', '握られた岩', s.at(482, 236), {
      text: '岩と岩の間に、隙間はない。奥から、釘を打つような音が一度だけした。',
      reach: 3,
    })
    s.post('leftSign', 'sign', '道しるべ', s.at(487, 231.5), {
      text: '「五つ岩の村」の字が、下を向いている。',
    })
  })
}
