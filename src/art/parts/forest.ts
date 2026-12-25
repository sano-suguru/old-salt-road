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
import { greatTrunk, hairCrown, hairThicket } from '../forms/forest-crown.ts'
import { chapelTree, kiln, lodge, rootStair } from '../forms/forest-wild.ts'
import { tone } from '../tones.ts'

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
  greatTrunk: greatTrunk(),
  // 深い緑を主にし、紅葉は一部の木だけに寄せる。
  crownA: hairCrown({ seed: 3, reach: 3.3, tones: [tone.ivy, tone.ivy, tone.moss], hung: 8 }),
  crownB: hairCrown({ seed: 8, reach: 2.7, tones: [tone.ivy, tone.moss, tone.ivy], hung: 6 }),
  hairThicketA: hairThicket(5, [tone.ivy, tone.ivy, tone.moss]),
  hairThicketB: hairThicket(12, [tone.ivy, tone.russet, tone.ivy]),
  crownRed: hairCrown({
    seed: 14,
    reach: 3,
    tones: [tone.russet, tone.russet, tone.clay],
    hung: 7,
  }),
}
