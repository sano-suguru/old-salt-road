// 地域と場面の曲。長さは一巡の秒数で、scripts/score.ts が同じ長さの録音を作る。
export const pieces = {
  title: 72,
  ferry: 60,
  village: 78,
  // 村の夜に、遠くで弾かれる節
  tune: 78,
  field: 64,
  marsh: 66,
  mine: 62,
  city: 70,
  forest: 64,
  fortress: 64,
  flower: 60,
  heart: 60,
  road: 60,
  chase: 24,
  stake: 24,
  endStop: 50,
  endWake: 48,
  endGuard: 60,
} as const satisfies Record<string, number>
export type Piece = keyof typeof pieces
const known = (region: string): region is Piece => region in pieces
export const pieceOf = (region: string): Piece => (known(region) ? region : 'road')
// 途中からではなく、いつも頭から鳴らす曲。
export const headed: ReadonlySet<Piece> = new Set<Piece>([
  'title',
  'tune',
  'chase',
  'stake',
  'endStop',
  'endWake',
  'endGuard',
])
