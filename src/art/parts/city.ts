import {
  cathedral,
  chain,
  gibbet,
  heap,
  nave,
  pennant,
  pikes,
  railing,
  rampart,
  ribcage,
  saint,
  wheel,
} from '../forms/town.ts'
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
  cathedral: {
    lo: [-6, -1.4, -0.1],
    hi: [6, 2.4, 11.2],
    form: wrap(cathedral),
    growth: { ivy: 0.1, moss: 0.34, seed: 8 },
  },
  nave: {
    lo: [-5.6, -9.4, -0.1],
    hi: [5.6, -1.1, 8.2],
    form: wrap(nave),
    growth: { ivy: 0.2, moss: 0.42, seed: 12 },
  },
  rib0: {
    lo: [-1.8, -22.4, -0.2],
    hi: [3.2, 1.6, 14.2],
    form: wrap(ribcage(20.1, 12.5, 1.1, 0.42, 1).form),
    growth: { ivy: 0.11, moss: 0.35, seed: 6 },
    slack: 0.3,
  },
  chainA: {
    lo: [-3.9, -2.6, -0.2],
    hi: [0.5, 0.5, 5.6],
    form: wrap(chain([-3.4, -2.2, 5.2], 0.7)),
    slack: 0.12,
  },
  wheel: small(1.3, 3.6, wheel, { growth: { moss: 0.1 } }),
  pikes: small(1.5, 3.2, pikes, { growth: { moss: 0.1 } }),
  railing: {
    lo: [-2.6, -0.3, -0.1],
    hi: [2.6, 0.3, 2.2],
    form: wrap(railing),
    growth: { ivy: 0.12, moss: 0.4 },
    slack: 0.1,
  },
  heap: small(1.5, 1.3, heap, { growth: { moss: 0 } }),
  wallA: {
    lo: [-2.6, -0.6, -0.1],
    hi: [2.6, 0.6, 2.9],
    form: wrap(rampart(2.4, 1)),
    growth: { ivy: 0.21, moss: 0.6, seed: 9 },
  },
  saint: small(1, 3.3, saint, { growth: { ivy: 0.07, moss: 0.4 } }),
  gibbet: {
    lo: [-0.5, -2, -0.1],
    hi: [0.5, 0.8, 5.2],
    form: wrap(gibbet),
    growth: { moss: 0.3 },
    slack: 0.08,
  },
  pennant: {
    lo: [-0.7, -0.4, -3],
    hi: [0.7, 0.4, 0.2],
    form: wrap(pennant),
    growth: { moss: 0 },
    slack: 0.08,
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
}
