import { ribShard } from '../forms/debris.ts'
import { cage, greatVein, heartMass } from '../forms/heart-core.ts'
import { membrane, valve } from '../forms/heart-doors.ts'
import { gate, hold, mourners, rill } from '../forms/heart-gate.ts'
import { heartMainNew, heartMainOld, heartSac } from '../forms/heart-mains.ts'
import { altar, kneelers, paving } from '../forms/heart-prayer.ts'
import { arcade, boneWall, camp, stakeRoot, veinArch, sextonSeat } from '../forms/heart.ts'
import type { Parts } from '../part.ts'

export const heart: Parts = {
  veinArch: veinArch(),
  boneArcade: arcade(),
  membraneTorn: membrane(true),
  heartMassA: heartMass(-1, -1),
  heartMassB: heartMass(1, -1),
  heartMassC: heartMass(-1, 1),
  heartMassD: heartMass(1, 1),
  heartRibs: cage(false),
  heartRibsOpen: cage(true),
  ribShard: ribShard(),
  heartGate: gate(),
  heartRill: rill(false),
  heartRillLit: rill(true),
  heartHoldA: hold(0),
  heartHoldB: hold(1),
  heartHoldC: hold(2),
  heartMourners: mourners(),
  prayerFloorA: paving(433),
  prayerFloorB: paving(439),
  prayerAltar: altar(false),
  prayerAltarLit: altar(true),
  kneelers: kneelers(),
  heartMainOld,
  heartMainNew,
  heartSacOld: heartSac(true),
  heartSacNew: heartSac(false),
  heartVein: greatVein(),
  valve: valve(false),
  valveOpen: valve(true),
  sextonSeat: sextonSeat(),
  elseCamp: camp(),
  stakeRoot: stakeRoot(),
  stakeRootDriven: stakeRoot(true),
  ossuaryWall: boneWall(),
}
