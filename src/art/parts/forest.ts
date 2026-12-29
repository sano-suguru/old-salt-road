import { ropeFoot, ropeRack, ropeSpan, ropeStone } from '../forms/forest-rope.ts'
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
import { greatTrunk, hairCrown, hairThicket, leafy } from '../forms/forest-crown.ts'
import { chapelTree, kiln, lodge, rootStair } from '../forms/forest-wild.ts'
import { tone } from '../tones.ts'

export const forest: Parts = {
  ropeRack,
  ropeFoot,
  ropeStone,
  ropeSpan0: ropeSpan(0),
  ropeSpan1: ropeSpan(0.5),
  ropeSpan2: ropeSpan(1),
  hangA: leafy(
    hangA(),
    [
      [-3.3, 0, 8.4],
      [3.3, 0, 8.4],
    ],
    2,
  ),
  hangB: leafy(
    hangB(),
    [
      [-2.5, -2.68, 9.2],
      [2.5, -2.68, 9.2],
      [-2.5, 2.68, 9.2],
      [2.5, 2.68, 9.2],
    ],
    4,
  ),
  hangC: leafy(hangC(), [[0.7, -2.75, 8.7]], 6),
  hangD: leafy(
    hangD(),
    [
      [-2.2, 1.65, 8.1],
      [-2.2, -1.5, 8.1],
      [2, 1.7, 8.1],
      [2.3, -2.1, 8.1],
    ],
    9,
  ),
  hangBridge: hangBridge(),
  hangStair: hangStair(),
  hangPlatform: leafy(hangPlatform(), [[0, 0, 7]], 11),
  hangLift: leafy(hangLift(), [[0, 0, 5]], 13),
  lodge: lodge(),
  kiln: kiln(),
  hairGate: hairGate(),
  hairKnot: hairKnot(),
  hairCurtain: { ...hairCurtain(), limber: { from: 3.5, low: 0, give: 0.07 } },
  hairTunnel: hairTunnel(),
  mouthCluster: mouthCluster(),
  effigy: effigy(),
  rootStair: rootStair(),
  chapelTree: chapelTree(),
  greatTrunk: greatTrunk(),
  // 深い緑を主にし、紅葉は一部の木だけに寄せる。
  crownA: hairCrown({
    seed: 3,
    reach: 3.3,
    tones: [tone.ivy, tone.ivy, tone.ivy, tone.moss],
    hung: 8,
  }),
  crownB: hairCrown({ seed: 8, reach: 2.7, tones: [tone.ivy, tone.ivy, tone.moss], hung: 6 }),
  hairThicketA: hairThicket(5, [tone.ivy, tone.ivy, tone.moss]),
  hairThicketB: hairThicket(12, [tone.ivy, tone.russet, tone.ivy]),
  crownRed: hairCrown({ seed: 14, reach: 2.8, tones: [tone.russet], hung: 7 }),
  // 下の広場を隠さない、小さな樹冠。
  crownS: hairCrown({ seed: 21, reach: 0.95, tones: [tone.ivy, tone.ivy, tone.moss], hung: 5 }),
}
