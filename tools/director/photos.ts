import { has, isRecord, oneOf } from '../../src/core/keys.ts'
import { bosses, foes, type FoeKind } from '../../src/sim/data/foes.ts'
import { readStory, ticks, type Location } from './story.ts'

export type Photo = Location & {
  id: string
  seconds: number
  label?: string
  subject?: FoeKind
  camera?: [number, number, number, number]
  frame?: number
}

export function readPhotos(text: string): Photo[] {
  const data: unknown = JSON.parse(text)
  if (!Array.isArray(data) || !data.length) throw Error('場面を配列で指定してください')
  const ids = new Set<string>()
  return data.map((v: unknown): Photo => {
    if (!isRecord(v)) throw Error('場面の設定を確認してください')
    const { label, subject, camera, frame, ...rest } = v
    const [cut] = readStory(JSON.stringify([{ seconds: 120, ...rest }]))
    if (!cut || !('x' in cut)) throw Error('場所が必要です')
    const id = cut.id.toLowerCase()
    if (ids.has(id)) throw Error(`id が重複しています: ${cut.id}`)
    ids.add(id)
    const photo: Photo = cut
    if (label !== undefined) {
      if (typeof label !== 'string' || !label.trim()) throw Error('場面名を確認してください')
      photo.label = label
    }
    if (subject !== undefined) {
      if (typeof subject !== 'string' || !has(foes, subject))
        throw Error('被写体の種類を確認してください')
      photo.subject = subject
    }
    if (camera !== undefined) {
      if (
        !Array.isArray(camera) ||
        camera.length !== 4 ||
        !camera.every(Number.isFinite) ||
        Math.abs(camera[0]) > 12 ||
        Math.abs(camera[1]) > 12 ||
        Math.abs(camera[2]) > 16 ||
        camera[3] < 14 ||
        camera[3] > 57
      )
        throw Error('カメラの位置と倍率を確認してください')
      photo.camera = [camera[0], camera[1], camera[2], camera[3]]
    }
    if (frame !== undefined) {
      if (typeof frame !== 'number' || !Number.isInteger(frame) || frame < 0 || frame >= ticks(cut))
        throw Error('撮影するコマを確認してください')
      photo.frame = frame
    }
    return photo
  })
}

export function select(photos: Photo[], scenes: string[], group?: string) {
  if (group !== undefined) {
    if (scenes.length || !['bosses', 'regions'].includes(group))
      throw Error('グループは bosses または regions のどちらかを指定してください')
    const list = photos.filter((p) => oneOf(bosses, p.id) === (group === 'bosses'))
    if (!list.length) throw Error('対象の場面がありません')
    return list
  }
  if (!scenes.length) return photos
  return scenes.map((id) => {
    const p = photos.find((q) => q.id === id || q.label === id)
    if (!p) throw Error(`場面がありません: ${id}`)
    return p
  })
}

export function frames(p: Photo, count: number, step: number) {
  const first = p.frame ?? 0
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 120 ||
    !Number.isSafeInteger(step) ||
    step < 1 ||
    first + (count - 1) * step >= ticks(p)
  )
    throw Error(`${p.id} の枚数とコマの間隔を確認してください`)
  return Array.from({ length: count }, (_, i) => first + i * step)
}
