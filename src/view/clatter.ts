// アニメーションと効果音の再生タイミングを揃える。ダメージとAIへの音通知は死亡時の1回だけにする。
export const breastplate = 12 / 30
export const bounces = [17 / 30, 27 / 30, 32 / 30] as const

// 外れた兜の高さ、後ろへ転がる距離、傾き。音と同じ時刻に床へ当たる。
export function tumble(t: number) {
  const [hit, second, third] = bounces
  const flight = Math.min(1, t / hit)
  const slide = Math.max(0, Math.min(1, (t - hit) / 0.88))
  const run = 0.733 * slide * (2 - slide)
  const pitch = -1.021 * flight ** 2 - run / 0.327
  // 接地中は端が接点になる。跳ね返りでは二度目の滞空時間を半分に。
  const edge = 0.31 * (Math.abs(Math.cos(pitch)) + Math.abs(Math.sin(pitch)))
  const bounce = (from: number, to: number) => Math.max(0, (t - from) * (to - t) * 4.9)
  const z = 0.075 + edge + 1.69 * (1 - flight ** 2) + bounce(hit, second) + bounce(second, third)
  return { z, pitch, back: flight * 1.076 + run, side: 0.118 * flight + run * 0.152 }
}
