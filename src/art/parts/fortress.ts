import { gatehouse, keepHall, keepLord, keepOld } from '../forms/fortress-keep.ts'
import { boneChapel, fortStable, garrison } from '../forms/fortress-quarters.ts'
import { eyeDrip, eyeLamp, eyePull, eyeTower } from '../forms/fortress-lamp.ts'
import { eyeDoor, socketLedge, socketStair, socketWall } from '../forms/fortress-sockets.ts'
import {
  ballista,
  boneArch,
  bonePillar,
  boneWell,
  bridgeDown,
  bridgeUp,
  cresset,
  mirror,
  portcullis,
  shaft,
} from '../forms/fortress-works.ts'
import { breach, corner, curtain, roundTower, squareTower, wallStair } from '../forms/fortress.ts'
import type { Parts } from '../part.ts'

export const fortress: Parts = {
  curtainWall: curtain(),
  curtainWallBroken: breach(),
  curtainCorner: corner(),
  curtainStair: wallStair(),
  towerRound: roundTower(),
  towerSquare: squareTower(),
  gatehouse: gatehouse(),
  keepA: keepHall(),
  keepB: keepLord(),
  keepC: keepOld(),
  garrison: garrison(),
  chapelBone: boneChapel(),
  stableFort: fortStable(),
  drawbridge: bridgeDown(),
  drawbridgeUp: bridgeUp(),
  portcullis: portcullis(),
  boneArch: boneArch(),
  bonePillar: bonePillar(),
  mirrorStand: mirror(),
  brazierIron: cresset(),
  ballista: ballista(),
  wellFort: boneWell(),
  prisonShaft: shaft(),
  eyeTower,
  eyeLamp0: eyeLamp(0.15),
  eyeLamp1: eyeLamp(0.55),
  eyeLamp2: eyeLamp(1),
  eyeLampOut: eyeLamp(0, false),
  eyeDrip,
  eyePull0: eyePull(0),
  eyePull1: eyePull(0.5),
  eyePull2: eyePull(1),
  eyeDoor: eyeDoor(),
  socketWall: socketWall(1),
  socketWallB: socketWall(2),
  socketLedge: socketLedge(),
  socketStair: socketStair(),
}
