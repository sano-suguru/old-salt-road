import type { Actor, Land, Pos } from '../game/model'
import { worldRoll } from './random'
import { substituteVersion } from './version'

// 配置検査の失敗だけを扱う。プログラム自体の例外を別案で隠さない。
export class InvalidLayout extends Error {}

// 生成版ごとに通行・装備・導入を検査している固定案。採用前にも同じ検査を通す。
const reserve = 518
const maxAttempts = 4
export function chooseLayout<T>(seed: number, create: (candidate: number) => T) {
  const rejected: string[] = []
  for (let i = 0; i < maxAttempts; i++) {
    const candidate =
      i === 0
        ? seed
        : Math.floor(
            worldRoll(seed, {
              version: substituteVersion,
              regionId: 'D',
              placeId: 'valley',
              purpose: 'substitute',
              index: i,
            }) * 4294967296,
          )
    try {
      return { result: create(candidate), candidate, rejected }
    } catch (error) {
      if (!(error instanceof InvalidLayout)) throw error
      rejected.push('案' + (i + 1) + '　' + error.message)
    }
  }
  return { result: create(reserve), candidate: reserve, rejected }
}

// 16・23。保存用の履歴は旧版と同じ文字列の配列。検査では棄却と採用を修復数に含めない。
export function surveyLayout<T extends { land: Land }>(
  seed: number,
  create: (candidate: number) => T,
) {
  const { result, candidate, rejected } = chooseLayout(seed, create)
  const repairs = result.land.repairs ?? []
  const fallback = rejected.length === maxAttempts
  if (rejected.length) {
    result.land.repairs = [...rejected, fallback ? '固定案を採用' : '代替案を採用', ...repairs]
    result.land.layoutSeed = candidate
  }
  return { ...result, history: { repairs, rejected, fallback } }
}

// 確定地図では後から群れへ加わる場合もある。補正した段階の両地点を残す。
function spot(p: Pos) {
  return `(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.floor})`
}
export function recordMove(g: Land, reason: '足場' | '道端', a: Actor, to: Pos) {
  g.repairs?.push(`${reason}を補正 ${a.id} ${spot(a)}→${spot(to)}`)
}
