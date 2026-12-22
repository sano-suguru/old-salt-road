import { worldRoll } from './random'
import { substituteVersion } from './version'

// 配置検査の失敗だけを扱う。プログラム自体の例外を別案で隠さない。
export class InvalidLayout extends Error {}

// 生成版ごとに通行・装備・導入を検査している固定案。採用前にも同じ検査を通す。
const reserve = 518
export function chooseLayout<T>(seed: number, create: (candidate: number) => T) {
  const rejected: string[] = []
  for (let i = 0; i < 4; i++) {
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
