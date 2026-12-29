import type { Site } from './site.ts'

// 誰もいないまま、鼓動に合わせて動き続ける施設の部品。画面の側が毎コマ置き直す。
export type Pulse = {
  // 鼓動の弱い時から並べた形。一つなら、形は変えずに動かす。
  parts: readonly string[]
  // 地下に置く物の、洞窟の名。省くと地上。
  cave?: string
  x: number
  y: number
  // 高さ。省くと、base の下の地面に置く。
  z?: number
  // そこからの持ち上がり。
  up?: number
  base?: { readonly x: number; readonly y: number }
  turn: number
  // 鼓動の頂で変わる大きさ、傾き、高さ。
  swell?: number
  size?: number
  tilt?: number
  roll?: number
  lift?: number
  // 鼓動で縦の軸のまわりへ回る角度。
  twist?: number
  // 鼓動の何秒後に光るか。並べた物へ順に付けると、光が流れて見える。
  wait?: number
  // 鼓動と逆に動く。
  late?: boolean
  // 風と重みで揺れる角度。
  sway?: readonly [tilt: number, roll: number]
  // 吊った物の、下端から吊り元までの長さ。x、y、z は吊り元で測り、揺れてもそこは動かない。
  hang?: number
  // 出す条件。印の名か、! を付けて印のない時。
  when?: string
  // これより近い時だけ置く。
  near?: number
}
// 置く層。0が地上。
export const layerOf = (site: Site, p: Pulse) =>
  p.cave ? site.survey.caves.findIndex((c) => c.plan.id === p.cave) + 1 : 0
