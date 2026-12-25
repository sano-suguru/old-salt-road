import type { Parts } from '../part.ts'
import { barracks, shedA, shedB, sortHouse } from '../forms/mine.ts'
import { bloodPump, bloodTank, bloodTrough, headframe, liftCage } from '../forms/mine-gear.ts'
import { minePortal, powderHouse } from '../forms/mine-stone.ts'
import {
  chuteWood,
  ladderShaft,
  mineCart,
  mineCartTipped,
  propFallen,
  propFrame,
  propFrameWide,
  propPost,
  rail,
  railBend,
  scaffoldA,
  scaffoldB,
  scaffoldBridge,
  tagBoard,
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
  rail: rail(),
  railBend: railBend(),
  mineCart: mineCart(),
  mineCartTipped: mineCartTipped(),
  bloodTank: bloodTank(),
  bloodPump: bloodPump(),
  bloodTrough: bloodTrough(),
  chuteWood: chuteWood(),
  tagBoard: tagBoard(),
  ladderShaft: ladderShaft(),
}
