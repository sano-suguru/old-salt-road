import type { Parts } from '../part.ts'
import { barracks, shedA, shedB, sortHouse } from '../forms/mine.ts'
import { bloodPump, bloodTank, bloodTrough, headframe, liftCage } from '../forms/mine-gear.ts'
import { minePortal, powderHouse } from '../forms/mine-stone.ts'
import { chuteWood, tagBoard } from '../forms/mine-carts.ts'
import { boneway, bonewayBend, sledge, sledgeTipped } from '../forms/boneway.ts'
import {
  ladderShaft,
  propFallen,
  propFrame,
  propFrameWide,
  propPost,
  scaffoldA,
  scaffoldB,
  scaffoldBridge,
} from '../forms/mine-works.ts'

export const mine: Parts = {
  headframe: headframe(),
  liftCage: liftCage(),
  shedA: shedA(),
  shedB: shedB(),
  barracks: barracks(),
  sortHouse: sortHouse(),
  powderHouse: powderHouse(),
  minePortal: minePortal(),
  propFrame: propFrame(),
  propFrameWide: propFrameWide(),
  propPost: propPost(),
  propFallen: propFallen(),
  scaffoldA: scaffoldA(),
  scaffoldB: scaffoldB(),
  scaffoldBridge: scaffoldBridge(),
  boneway: boneway(),
  bonewayBend: bonewayBend(),
  sledge: sledge(),
  sledgeTipped: sledgeTipped(),
  bloodTank: bloodTank(),
  bloodPump: bloodPump(),
  bloodTrough: bloodTrough(),
  chuteWood: chuteWood(),
  tagBoard: tagBoard(),
  ladderShaft: ladderShaft(),
}
