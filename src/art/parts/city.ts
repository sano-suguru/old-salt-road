import { hungAt, ribFallen, ribStump, ribTop } from '../forms/city-rib.ts'
import { hungBridge, hungHouse, hungLines, hungLoad, ribVein } from '../forms/city-hung.ts'
import {
  chain,
  gibbet,
  heap,
  pikes,
  railing,
  rampart,
  ribcage,
  saint,
  wheel,
} from '../forms/town.ts'
import { tavernSign, tuns } from '../forms/taproom.ts'
import { bells } from '../forms/citybell.ts'
import { vaults } from '../forms/citycrypt.ts'
import { halls } from '../forms/cityhall.ts'
import { homes } from '../forms/cityhouse.ts'
import { lodges } from '../forms/citylodge.ts'
import { sanctum } from '../forms/citynave.ts'
import { square } from '../forms/citysquare.ts'
import { stairs } from '../forms/citystep.ts'
import { street } from '../forms/citystreet.ts'
import { walls } from '../forms/citywall.ts'
import { works } from '../forms/citywork.ts'
import { home } from '../house.ts'
import { small, wrap, type Parts } from '../part.ts'

const post = (w: number, tall: number) =>
  [{ x: 0, y: 0, w, d: w, z0: 0, z1: tall, look: false, stuff: 'wood' }] as const
export const city: Parts = {
  physic: home({
    long: 3.8,
    deep: 2.9,
    floors: 2,
    tall: 2.75,
    jetty: 0.45,
    pitch: 1.06,
    sag: 0.35,
    seed: 1.3,
    chimney: true,
    dormer: -1.2,
    hearth: { side: 3, u: -0.4 },
    plan: [
      { cut: 'x', at: -0.6, door: 1, a: '店', b: '台所' },
      { cut: 'x', at: -0.9, door: 0.8, a: '寝室', b: '薬の部屋' },
    ],
    flights: [{ floor: 0, x: 2.4, y: -2.15, turn: 2, run: 2.4 }],
    openings: [
      { side: 0, u: 0.6, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: -1.9, z: 1, w: 1.1, h: 0.95, fit: 'open' },
      { side: 0, u: -2.1, z: 3.65, w: 0.95, h: 1.1, fit: 'open' },
      { side: 0, u: 1.6, z: 3.65, w: 0.95, h: 1.1, fit: 'open' },
      { side: 1, u: 0, z: 3.6, w: 0.9, h: 1.1, fit: 'open' },
      { side: 2, u: -1.8, z: 0.1, w: 1, h: 2, fit: 'open' },
    ],
    growth: { ivy: 0.17, moss: 0.5, seed: 1 },
  }),
  rib0: {
    lo: [-3.2, -22.4, -0.2],
    hi: [3.9, 3.7, 14.2],
    form: wrap(ribcage(20.1, 12.5, 1.1, 0.42, 1).form),
    growth: { ivy: 0.11, moss: 0.35, seed: 6 },
    slack: 0.3,
    // 根元だけが地面に触れ、その先は通りの上へ反る。
    solids: [{ x: 0.3, y: 0, w: 2.1, d: 2.2, z0: 0, z1: 5 }],
  },
  ribVein,
  ribStump,
  ribTop,
  ribFallen,
  hungE: hungHouse({
    drop: hungAt.top - 6.3,
    round: hungAt.round,
    w: 1.5,
    d: 1.2,
    tall: 1.75,
    seed: 5,
    roof: 'shingle',
  }),
  hungA: hungHouse({
    drop: 7.32,
    round: 0.95,
    w: 1.6,
    d: 1.2,
    tall: 2.3,
    seed: 3,
    roof: 'shingle',
  }),
  hungB: hungHouse({ drop: 6.14, round: 1, w: 1.35, d: 1.1, tall: 2.1, seed: 6, roof: 'hide' }),
  hungC: hungHouse({ drop: 6.77, round: 1.26, w: 1.6, d: 1.2, tall: 1.9, seed: 4 }),
  hungD: hungHouse({ drop: 7.2, round: 1.3, w: 1.4, d: 1.1, tall: 2.4, seed: 9, roof: 'plank' }),
  hungLoad: hungLoad(8.05, 1),
  hungLines: hungLines(7.6, 1),
  hungBridgeA: hungBridge(8.2, 2),
  hungBridgeB: hungBridge(9.1, 5),
  chainA: {
    lo: [-3.9, -2.6, -0.2],
    hi: [0.5, 0.5, 5.6],
    form: wrap(chain([-3.4, -2.2, 5.2], 0.7)),
    slack: 0.12,
    solids: [{ x: 0, y: 0, w: 0.4, d: 0.4, z0: 0, z1: 1.2, look: false, stuff: 'metal' }],
  },
  tuns: small(2.1, 3.3, tuns, {
    growth: { moss: 0.12 },
    solids: [
      { x: 0, y: 0, w: 3.9, d: 1.9, z0: 0, z1: 2.1, look: false, stuff: 'wood' },
      { x: 0, y: 0.1, w: 1.2, d: 1.4, z0: 0, z1: 3.1, look: false, stuff: 'wood' },
    ],
  }),
  tavernSign: {
    lo: [-0.5, -0.4, -0.1],
    hi: [2.4, 0.4, 4.4],
    form: wrap(tavernSign),
    slack: 0.08,
    growth: { moss: 0.12 },
    glows: [{ x: 1.93, y: 0.3, z: 3.5, kind: 'fire', power: 1, reach: 7, flame: 0 }],
    solids: post(0.3, 4),
  },
  wheel: small(1.3, 3.6, wheel, { growth: { moss: 0.1 }, solids: post(0.36, 3.2) }),
  pikes: small(1.5, 3.2, pikes, {
    growth: { moss: 0.1 },
    solids: [
      { x: 0, y: 0, w: 2.2, d: 0.4, z0: 0, z1: 1.8, look: false, open: true, stuff: 'wood' },
    ],
  }),
  railing: {
    lo: [-2.6, -0.3, -0.1],
    hi: [2.6, 0.3, 2.2],
    form: wrap(railing),
    growth: { ivy: 0.12, moss: 0.4 },
    slack: 0.1,
    solids: [
      { x: 0, y: 0, w: 5.1, d: 0.16, z0: 0, z1: 1.7, look: false, open: true, stuff: 'metal' },
    ],
  },
  heap: small(1.5, 1.3, heap, {
    growth: { moss: 0 },
    solids: [{ x: 0, y: 0, w: 1.9, d: 2, z0: 0, z1: 0.9, look: false, stuff: 'flesh' }],
  }),
  wallA: {
    lo: [-2.6, -0.6, -0.1],
    hi: [2.6, 0.6, 2.9],
    form: wrap(rampart(2.4, 1)),
    growth: { ivy: 0.21, moss: 0.6, seed: 9 },
    solids: [{ x: 0, y: 0, w: 5, d: 0.6, z0: 0, z1: 2.4 }],
  },
  saint: small(1, 3.3, saint, {
    growth: { ivy: 0.07, moss: 0.4 },
    solids: [{ x: 0, y: 0, w: 1.4, d: 1.4, z0: 0, z1: 2.6 }],
  }),
  gibbet: {
    lo: [-0.5, -2, -0.1],
    hi: [0.5, 0.8, 5.2],
    form: wrap(gibbet),
    growth: { moss: 0.3 },
    slack: 0.08,
    solids: post(0.3, 4.6),
  },
  ...homes,
  ...lodges,
  ...halls,
  ...works,
  ...walls,
  ...stairs,
  ...street,
  ...square,
  ...sanctum,
  ...vaults,
  ...bells,
}
