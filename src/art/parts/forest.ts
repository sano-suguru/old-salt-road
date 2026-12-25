import type { Parts } from '../part.ts'
import {
  effigy,
  hairCurtain,
  hairGate,
  hairKnot,
  hairTunnel,
  mouthCluster,
} from '../forms/forest-hair.ts'
import { hangA, hangB, hangC, hangD } from '../forms/forest-hang.ts'
import { hangBridge, hangLift, hangPlatform, hangStair } from '../forms/forest-links.ts'
import { chapelTree, kiln, lodge, rootStair } from '../forms/forest-wild.ts'

export const forest: Parts = {
  hangA: hangA(),
  hangB: hangB(),
  hangC: hangC(),
  hangD: hangD(),
  hangBridge: hangBridge(),
  hangStair: hangStair(),
  hangPlatform: hangPlatform(),
  hangLift: hangLift(),
  lodge: lodge(),
  kiln: kiln(),
  hairGate: hairGate(),
  hairKnot: hairKnot(),
  hairCurtain: hairCurtain(),
  hairTunnel: hairTunnel(),
  mouthCluster: mouthCluster(),
  effigy: effigy(),
  rootStair: rootStair(),
  chapelTree: chapelTree(),
}
