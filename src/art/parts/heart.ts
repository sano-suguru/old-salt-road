import { cage, greatVein, heartMass } from '../forms/heart-core.ts'
import { membrane, valve } from '../forms/heart-doors.ts'
import { heartMainNew, heartMainOld, heartSac } from '../forms/heart-mains.ts'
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
