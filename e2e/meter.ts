import type { Prop } from '../src/game/model'
import type { Paint } from '../src/view/paint'

// 個体の不透明面、半透明面と、近景・遠景の人型のいずれかを実際に積んだか。
export function geometry(p: Paint) {
  return p.count + (p.air?.count ?? 0) + p.people.count + p.distant.count + (p.planes?.count ?? 0)
}

// 計測モードからのみ参照。実機測定時も個体の選択・攻撃・描画を通常版と共有する。
export const meter = {
  start: 0,
  cpu: 0,
  afterTick: () => {},
  begin: () => {},
  advance: () => {},
  done: (_now: number, _level: number) => {},
  fight: [] as number[],
  ticks: [] as number[],
  prepare: [] as number[],
  seen: new Set<string>(),
  props: new Set<Prop>(),
  // 門の板は背景の再構築時だけ送る。背景を再利用する間はその開閉状態を保持。
  gate: undefined as boolean | undefined,
  rain: 0,
}
