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
}
