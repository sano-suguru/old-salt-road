import { workStageBoat, workStageNets } from '../forms/marsh-stage.ts'
import type { Parts } from '../part.ts'
import { lines, valves } from '../forms/marsh-valve.ts'
import { chapelBreach, chapelGable, chapelSunken } from '../forms/marsh-chapel.ts'
import { bellBuoy, boatWreck, eelTrap, netRack, reedStack, stakeRow } from '../forms/marsh-gear.ts'
import { ferrymanHut, stiltE } from '../forms/marsh-huts.ts'
import { dyke, dykeStep, sluice, sluiceHouse, sluiceOpen } from '../forms/marsh-sluice.ts'
import {
  drownedA,
  drownedB,
  drownedC,
  drownedD,
  drownedE,
  drownedF,
  houseSunken,
} from '../forms/marsh-sunken.ts'
import {
  boardwalk,
  boardwalkEnd,
  boardwalkPatch,
  pier,
  pierBroken,
  pierCorner,
  pierLamp,
  pierStair,
} from '../forms/marsh-water.ts'
import { stiltA, stiltB, stiltC, stiltD } from '../forms/marsh.ts'

export const marsh: Parts = {
  stiltA: stiltA(),
  stiltB: stiltB(),
  stiltC: stiltC(),
  stiltD: stiltD(),
  stiltE: stiltE(),
  ferrymanHut: ferrymanHut(),
  drownedA: drownedA(),
  drownedB: drownedB(),
  drownedC: drownedC(),
  drownedD: drownedD(),
  drownedE: drownedE(),
  drownedF: drownedF(),
  houseSunken: houseSunken(),
  chapelSunken: chapelSunken(),
  chapelGable: chapelGable(),
  chapelBreach: chapelBreach(),
  pier: pier(),
  pierCorner: pierCorner(),
  pierBroken: pierBroken(),
  workStageNets: workStageNets(),
  workStageBoat: workStageBoat(),
  pierStair: pierStair(),
  pierLamp,
  boardwalk: boardwalk(),
  boardwalkEnd: boardwalkEnd(),
  boardwalkPatch: boardwalkPatch(),
  dyke: dyke(),
  dykeStep: dykeStep(),
  sluice: sluice(),
  sluiceOpen: sluiceOpen(),
  sluiceHouse: sluiceHouse(),
  ...valves,
  ...lines,
  eelTrap: eelTrap(),
  netRack: netRack(),
  boatWreck: boatWreck(),
  stakeRow: stakeRow(),
  reedStack: reedStack(),
  bellBuoy: bellBuoy(),
}
