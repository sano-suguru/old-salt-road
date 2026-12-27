import { foes } from '../../src/sim/data/foes.ts'
import { session } from './photo.ts'
import { readPhotos, type Photo } from './photos.ts'
import presets from './photos.json'

const form = document.querySelector('form')!
const fields = document.querySelector('fieldset')!
const status = document.querySelector('output')!
const image = document.querySelector('img')!
const compare = document.querySelector<HTMLButtonElement>('#compare')!
const png = document.querySelector<HTMLAnchorElement>('#png')!
const download = document.querySelector<HTMLAnchorElement>('#export')!
const preset = document.querySelector<HTMLSelectElement>('#preset')!
const editor = document.querySelector('textarea')!
const torch = form.querySelector<HTMLInputElement>('[name="torch"]')!
const input = (name: string) =>
  form.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)!
const storage = 'herzgrab/director/photos'
const choices = readPhotos(JSON.stringify(presets))
const builtIn = choices.length
const report = (e: unknown) => {
  status.textContent = e instanceof Error ? e.message : String(e)
}
try {
  const raw = localStorage.getItem(storage)
  if (raw) choices.push(...readPhotos(raw))
} catch (e) {
  report(e)
}
const subject = document.querySelector<HTMLSelectElement>('[name="subject"]')!
for (const [kind, foe] of Object.entries(foes)) subject.add(new Option(foe.name, kind))
const add = (p: Photo, i: number) =>
  preset.add(new Option((i >= builtIn ? '★ ' : '') + (p.label ?? p.id), String(i)))
choices.forEach(add)
let current: Photo
function edit(p: Photo) {
  current = p
  for (const [name, value] of Object.entries({
    hour: p.hour,
    weather: p.weather ?? 'clear',
    hero: p.hero ?? 'knight',
    dir: p.dir ?? 0,
    bright: p.bright ?? 1,
    frame: p.frame ?? 0,
    point: [p.x, p.y, p.layer ?? 0],
    camera: p.camera ?? '',
    subject: p.subject ?? '',
  })) {
    input(name).value = String(value)
  }
  torch.checked = !!p.torch
  sync()
}
function numbers(name: string, n: number) {
  const parts = input(name).value.split(',')
  if (parts.length !== n || parts.some((v) => !v.trim() || !Number.isFinite(Number(v))))
    throw Error(`数値をカンマで区切って${n}つ入力してください`)
  return parts.map(Number)
}
function settings() {
  const [x, y, layer] = numbers('point', 3)
  const data = {
    ...current,
    x,
    y,
    layer,
    weather: input('weather').value,
    hero: input('hero').value,
    torch: torch.checked,
    subject: subject.value || undefined,
    camera: input('camera').value.trim() ? numbers('camera', 4) : undefined,
  }
  for (const key of ['hour', 'dir', 'bright', 'frame'] as const)
    data[key] = input(key).value === '' ? NaN : Number(input(key).value)
  return readPhotos(JSON.stringify([data]))[0]!
}
function sync() {
  download.removeAttribute('href')
  try {
    const p = settings()
    editor.value = JSON.stringify([p], null, 2)
    download.download = p.id + '.json'
    download.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(editor.value)
    status.textContent = ''
  } catch (e) {
    report(e)
  }
}
preset.onchange = () => edit(choices[preset.selectedIndex]!)
form.oninput = (e) => {
  if (e.target !== editor && e.target !== preset) sync()
}
document.querySelector<HTMLButtonElement>('#apply')!.onclick = () => {
  try {
    const photos = readPhotos(editor.value)
    if (photos.length !== 1) throw Error('一度に読み込める場面は一つです')
    preset.selectedIndex = -1
    edit(photos[0]!)
    status.textContent = '設定を読み込みました。'
  } catch (e) {
    report(e)
  }
}
document.querySelector<HTMLButtonElement>('#save')!.onclick = () => {
  try {
    const p = settings()
    const label = prompt('お気に入りの名前', p.label ?? p.id)?.trim()
    if (!label) return
    const favorite = { ...p, id: 'photo-' + crypto.randomUUID(), label }
    localStorage.setItem(storage, JSON.stringify([...choices.slice(builtIn), favorite]))
    add(favorite, choices.length)
    choices.push(favorite)
    preset.selectedIndex = choices.length - 1
    edit(favorite)
    status.textContent = 'このブラウザに保存しました。'
  } catch (e) {
    report(e)
  }
}
let previous = '',
  latest = '',
  showingPrevious = false
function show(old: boolean) {
  showingPrevious = old
  image.src = old ? previous : latest
  image.hidden = false
  png.hidden = old
  compare.hidden = !previous
  compare.textContent = old ? '今回の画像を表示' : '前の画像を表示'
}
compare.onclick = () => show(!showingPrevious)
form.onsubmit = async (e) => {
  e.preventDefault()
  try {
    const p = settings()
    fields.disabled = true
    status.textContent = '撮影しています。初回は地形を読み込むため時間がかかります。'
    await new Promise((resolve) => setTimeout(resolve, 30))
    const data = await session(p)(p.frame ?? 0)
    previous = latest
    latest = data
    png.download = p.id + '-' + (p.frame ?? 0) + '.png'
    png.href = data
    show(false)
    status.textContent = `${p.label ?? p.id} を撮影しました。`
  } catch (error) {
    report(error)
  } finally {
    fields.disabled = false
  }
}
edit(choices[0]!)
