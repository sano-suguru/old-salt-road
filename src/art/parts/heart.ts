import { cage, greatVein, heartMass } from '../forms/heart-core.ts'
import { boneDoor, membrane, valve } from '../forms/heart-doors.ts'
import {
  arcade,
  boneStairs,
  boneWall,
  camp,
  ribBridge,
  stakeRoot,
  veinArch,
  wardenSeat,
} from '../forms/heart.ts'
import type { Parts } from '../part.ts'

export const heart: Parts = {
  veinArch: veinArch(),
  boneArcade: arcade(),
  boneBridge: ribBridge(),
  boneStairs: boneStairs(),
  boneDoor: boneDoor(false),
  boneDoorOpen: boneDoor(true),
  membrane: membrane(false),
  membraneTorn: membrane(true),
  heartMassA: heartMass(-1, -1),
  heartMassB: heartMass(1, -1),
  heartMassC: heartMass(-1, 1),
  heartMassD: heartMass(1, 1),
  heartRibs: cage(false),
  heartRibsOpen: cage(true),
  heartVein: greatVein(),
  valve: valve(false),
  valveOpen: valve(true),
  wardenSeat: wardenSeat(),
  elseCamp: camp(),
  stakeRoot: stakeRoot(),
  ossuaryWall: boneWall(),
}
