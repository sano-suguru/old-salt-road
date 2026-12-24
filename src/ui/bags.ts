import type { Game, Prop, Slot, Stack } from '../game/model'
import {
  capacity,
  equip,
  registerQuick,
  quickItem,
  mealPlan,
  label,
  mass,
  recipes,
  slots,
  transfer,
  use,
  work,
} from '../game/items'
import { liftGrams } from '../game/machinery'
import { cargoError, outfit, transferPlan } from '../game/inventory'
import { bagPlace, cargoLimits, crateSlots, defaultQuick, description } from '../game/catalog'
import { ailments, burden, condition, effort, freshness, heft, space } from '../game/wording'
import { lore } from '../game/lore'
import { knows } from '../game/folk'
import { letters } from '../world/notes'
import { button, element, panel, row } from './dom'
import { keyName } from './settings'
import { supplyNote } from './supplies'
import { itemIcon } from './itemIcon'
import { torchState } from './torch'
import './bags.css'

const where: Record<Slot, string> = {
  hand: '右手',
  off: '左手',
  back: '背',
  head: '頭',
  body: '肌着',
  armor: '胴',
  feet: '足',
  bag: '袋',
}
const order: Slot[] = ['hand', 'off', 'back', 'head', 'body', 'armor', 'feet', 'bag']
function title(s: Stack) {
  return label(s.item) + (s.count > 1 ? ' ×' + s.count : '')
}
const uses: Record<string, string> = {
  clean: '傷に当てて血を止める',
  bandage: '血を止め、傷をふさぐ',
  salve: '膿んだ傷に塗る',
  splint: '折れた骨に当てる',
  key: '錠の合う戸で使える',
  whetstone: '刃を研ぐ',
  linen: '裂けば布になる',
  torch: '一度消すと、もうつかない',
}
function facts(g: Game, s: Stack) {
  const data = description(s.item)
  return [
    heft(mass([s])),
    data.both ? '両手で持つ' : '',
    torchState(s, g.time) ?? '',
    condition(s),
    s.loaded ? '矢をつがえてある' : '',
    s.water === undefined ? '' : supplyNote(g, s),
    freshness(s, g.time),
    protection(s),
    uses[s.item] ?? '',
  ]
    .filter(Boolean)
    .join('　')
}
function protection(s: Stack) {
  const { armor, guard } = description(s.item)
  if (!s.wear) return ''
  if (guard) return guard.arc > 100 ? '正面を広く守る' : '正面を守る'
  if (!armor) return ''
  const extra: Record<string, string> = {
    coat: '　冷えにくい',
    mail: '　歩くと鳴る',
    leather: '　濡れにくい',
  }
  return (armor > 5 ? '刃を通しにくい' : '打たれても少し和らぐ') + (extra[s.item] ?? '')
}
function destination(s: Stack) {
  if (!s.slot) return '袋'
  return s.slot === 'hand' && description(s.item).both ? '両手' : where[s.slot]
}
// 「装備」「外す」で動く品を試着結果から拾う。選んだ装備自身の重さは変わらない。
function changes(g: Game, s: Stack, after: Stack[]) {
  const target = after.find((i) => i.id === s.id)!
  const moved = after.filter(
    (i) => i !== target && i.slot !== g.player.items.find((old) => old.id === i.id)?.slot,
  )
  const note = [
    s.slot === description(s.item).slot
      ? '外すと' + destination(target) + 'へ'
      : destination(target) + 'に装備',
  ]
  for (const i of moved)
    note.push(
      i.litUntil ? label(i.item) + 'の火が消える' : label(i.item) + 'は' + destination(i) + 'へ',
    )
  return element('small', note.join('　'), moved.some((i) => i.litUntil) ? 'red' : 'bag-plan')
}
function group(head: string, note: string) {
  const section = element('section')
  const heading = element('h3', head)
  heading.append(element('small', note))
  const list = element('div', '', 'bag-list')
  section.append(heading, list)
  return { section, list }
}

export function bags(g: Game, box: Prop | null, close: () => void) {
  const p = g.player
  const d = panel('持ち物', close, 'bags')
  const top = d.querySelector<HTMLElement>('.top')!
  const tabs = row()
  const pages = ['持ち物', '作る', '書き置き'] as const
  let page: (typeof pages)[number] = '持ち物'
  const pageTitle = top.querySelector('h2')!
  const pageTabs = pages.map((name) =>
    button(
      name,
      () => {
        page = name
        pageTitle.textContent = name
        refresh()
      },
      'bag-tab',
    ),
  )
  tabs.append(pageTitle, ...pageTabs)
  const weight = element('span', '', 'bag-load')
  top.prepend(tabs, weight)
  const stats = element('div', '', 'bag-stats')
  const lists = element('div', '', 'bag-lists')
  const details = element('div', '', 'bag-details')
  const tools = element('div', '', 'bag-tools')
  d.append(stats, lists, details, tools)
  let selected = '',
    amount = 1
  let previous = ''
  let freshOnly = false,
    minute = 0
  const dates: (() => void)[] = []
  const shortcuts: (() => void)[] = []
  let updateFacts: (() => void) | undefined
  const controls = element('div', '', 'bag-controls')
  const info = element('div', '', 'bag-info')
  const quick = element('div', '', 'bag-quick')
  details.append(info, controls, quick)
  function summary() {
    const next = ailments(p).join('　') || '痛むところはない'
    if (stats.textContent !== next) stats.textContent = next
  }
  function choose(s: Stack) {
    selected = s.id
    freshOnly = false
    amount = s.count
    lists.querySelector('.chosen')?.classList.remove('chosen')
    for (const node of lists.querySelectorAll<HTMLButtonElement>('button'))
      if (node.dataset.id === s.id) node.classList.add('chosen')
    show()
  }
  function move(s: Stack, to: Prop | null, count?: number, slot?: Slot, fresh = false) {
    // Shift移動では装備を決めない。確認後に作業完了などで置き先が変わった場合も選び直す。
    const plan = transferPlan(g, s.id, to, count, fresh)
    if ((count === undefined && plan.error) || plan.slot !== slot) {
      choose(s)
      return
    }
    transfer(g, s.id, to, count, fresh)
    selected = ''
    refresh()
  }
  function torchNote(b: HTMLButtonElement, s: Stack, shortcut = false) {
    const state = torchState(s, g.time)
    if (!state) return
    const note = element('small', state, state === '燃えさし' ? 'red' : 'fresh')
    b.append(note)
    b.ariaDescription = state
    if (!s.litUntil) return
    const sync = () => {
      const text = torchState(s, g.time) ?? ''
      if (note.textContent === text) return
      note.textContent = b.ariaDescription = text
    }
    if (shortcut) shortcuts.push(sync)
    else dates.push(sync)
  }
  function pack(s: Stack) {
    const b = button(
      title(s),
      (e) => {
        // 一度しまうと再点火できない松明は、預ける前に消灯の案内を出す。
        if (e.shiftKey && box && !s.litUntil) move(s, box)
        else choose(s)
      },
      s.id === selected ? 'chosen' : '',
    )
    b.dataset.id = s.id
    b.replaceChildren(itemIcon(s, g.time), element('span', label(s.item)))
    torchNote(b, s)
    if (s.slot) b.prepend(element('small', where[s.slot], 'bag-slot'))
    if (s.expires) {
      const note = element('small')
      b.append(note)
      const sync = () => {
        const state = freshness(s, g.time)
        note.className = state ? 'red' : 'fresh'
        note.textContent = b.ariaDescription = state
      }
      sync()
      dates.push(sync)
    }
    const note =
      s.count > 1 ? '×' + s.count : s.water !== undefined || s.wear >= 0 ? supplyNote(g, s) : ''
    if (note) b.append(element('small', note, s.wear >= 0 && s.wear <= 5 ? 'red' : ''))
    if (s.wear >= 0) b.ariaDescription = condition(s)
    return b
  }
  function show() {
    const carried = p.items.find((s) => s.id === selected)
    const s = carried ?? box?.items.find((i) => i.id === selected)
    lists.querySelector('.meal-source')?.remove()
    controls.replaceChildren()
    info.replaceChildren()
    updateFacts = undefined
    quick.replaceChildren()
    shortcuts.length = 0
    if (!s) {
      info.append(
        element(
          'p',
          box
            ? 'Shift＋クリックでひと束移す　／　装備する品は選んで確認'
            : '品を選んで使う、装備する、地面に置く',
        ),
      )
    } else {
      const stale = s.expires?.filter((t) => t <= g.time).length ?? 0
      const limit = freshOnly ? s.count - stale : s.count
      amount = Math.min(amount, limit)
      const heading = element('strong', title(s))
      const name = row(heading)
      if (freshOnly || (stale && stale < s.count)) {
        const keep = element('label', '傷みを残す', 'bag-fresh')
        const input = element('input')
        input.type = 'checkbox'
        input.checked = freshOnly
        input.addEventListener('change', () => {
          freshOnly = input.checked
          amount = freshOnly ? s.count - stale : s.count
          show()
        })
        keep.prepend(input)
        name.append(keep)
      }
      const descriptionLine = element('small', facts(g, s))
      const data = description(s.item)
      info.append(name, element('span', lore(s.item), 'lore'), descriptionLine)
      const flame = torchState(s, g.time)
      if (s.expires || s.litUntil)
        updateFacts = () => {
          descriptionLine.textContent = facts(g, s)
        }
      const plan = transferPlan(g, s.id, box, amount, freshOnly)
      if (!carried && (data.armor || data.guard)) {
        const old = p.items.find((i) => i.slot === data.slot)
        if (old?.slot)
          info.append(
            element(
              'small',
              where[old.slot] +
                '　' +
                label(old.item) +
                '　' +
                (torchState(old, g.time) ?? protection(old)),
              'bag-plan',
            ),
          )
      }
      if (carried) {
        const next = data.slot && data.slot !== 'bag' && !data.bulky ? outfit(g, s.id) : undefined
        const meal = mealPlan(g, s)
        let eat = meal ? '食べる' : '傷んでいる'
        if (meal && meal.source !== s) {
          const place = bagPlace(p.items.filter((i) => !i.slot).indexOf(meal.source) + 1)
          eat = place + 'から食べる'
          for (const node of lists.querySelectorAll<HTMLButtonElement>('button'))
            if (node.dataset.id === meal.source.id)
              node.prepend(element('small', place, 'meal-source'))
        }
        const verb = data.food
          ? eat
          : s.item === 'flask'
            ? '飲む'
            : s.item === 'clean' || s.item === 'bandage'
              ? '手当て'
              : (s.litUntil ?? 0) > g.time
                ? '消す'
                : flame === '乾いている'
                  ? '点火'
                  : ''
        if (verb) {
          const action = button(
            verb,
            () => {
              use(g, s.id, meal)
              close()
            },
            box ? '' : 'gold',
          )
          action.disabled =
            (!!data.food && !meal) || (flame === '乾いている' && s.slot !== 'off' && !!next?.error)
          controls.append(action)
        }
        if (next) {
          const action = button(data.slot === s.slot ? '外す' : '装備', () => {
            equip(g, s.id)
            refresh()
          })
          action.disabled = !!next.error
          if (!next.error && next.items) info.append(changes(g, s, next.items))
          else if (next.error && next.error !== plan.error)
            info.append(element('small', next.error, 'red'))
          controls.append(action)
        }
      }
      const count = element('span', amount + '個')
      if (s.count > 1) {
        const adjust = (change: number) => {
          amount += change
          show()
        }
        const less = button('−', () => adjust(-1)),
          more = button('＋', () => adjust(1))
        less.ariaLabel = '一つ減らす'
        more.ariaLabel = '一つ増やす'
        less.disabled = amount <= 1
        more.disabled = amount >= limit
        const stepper = row(less, count, more)
        stepper.classList.add('quantity')
        controls.append(stepper)
      }
      let verb = box ? (carried ? '預ける' : '取る') : '置く'
      if (plan.slot === 'bag' && plan.carrying) {
        const old = p.items.find((i) => i.slot === 'bag')
        verb = old ? '背負い替える' : '背負う'
        const exchange = old ? label(old.item) + 'をここに預ける　' : ''
        info.append(
          element(
            'small',
            exchange +
              (capacity(plan.carrying) > capacity(p.items) ? 'もっと入る' : '入る量が減る'),
          ),
        )
      } else if (plan.slot === 'back') verb = '背に掛ける'
      else if (plan.slot === 'hand') verb = data.both ? '両手で持つ' : '右手に持つ'
      else if (plan.slot === 'off') verb = '左手に持つ'
      const action = button(
        verb,
        () => move(s, box, amount, plan.slot, freshOnly),
        box ? 'gold' : '',
      )
      action.disabled = !!plan.error
      controls.append(action)
      const ground = box && carried ? transferPlan(g, s.id, null, amount, freshOnly) : undefined
      if (ground) {
        const drop = button('置く', () => move(s, null, amount, undefined, freshOnly))
        drop.disabled = !!ground.error
        controls.append(drop)
      }
      if (plan.error) {
        controls.append(element('small', plan.error, 'red'))
      } else if (plan.carrying) {
        const load = burden(plan.carrying)
        const when = !carried
          ? '取ると'
          : !ground
            ? '置くと'
            : ground.error
              ? '預けると'
              : '手放すと'
        if (load) controls.append(element('small', when + '　' + load))
      }
    }
    const canRegister =
      carried &&
      torchState(carried, g.time) !== '燃えさし' &&
      ((description(carried.item).food && !carried.expires?.every((t) => t <= g.time)) ||
        (description(carried.item).slot &&
          !description(carried.item).bulky &&
          description(carried.item).slot !== 'bag') ||
        ['clean', 'bandage', 'flask'].includes(carried.item))
    quick.append(element('small', canRegister ? 'ショートカットへ' : 'ショートカット'))
    for (let i = 0; i < defaultQuick.length; i++) {
      const item = g.quick[i]
      const name = item ? label(item) : '空き'
      const key = keyName('Digit' + (i + 1))
      const shortcut = button(
        key + ' ' + name,
        () => {
          if (!canRegister) return
          registerQuick(g, i, carried.id)
          show()
        },
        'minor',
      )
      shortcut.disabled = !canRegister
      shortcut.replaceChildren(element('kbd', key))
      if (!item) {
        shortcut.append(element('span', name))
        quick.append(shortcut)
        continue
      }
      const ref = g.quickRefs?.[i]
      const held = quickItem(g, i)
      shortcut.classList.toggle(
        'registered',
        ref
          ? carried?.id === ref
          : item === 'torch'
            ? !!held && carried === held
            : carried?.item === item,
      )
      shortcut.append(itemIcon(held ?? item, g.time), element('span', name))
      if (!held) shortcut.querySelector('svg')?.setAttribute('opacity', '0.4')
      if (held?.item === 'torch') torchNote(shortcut, held, true)
      else {
        const note = supplyNote(g, held)
        shortcut.classList.toggle(
          'empty',
          !held || /^(傷んでいる|濁り水|空$|壊れている|破れている)/.test(note),
        )
        if (note) {
          shortcut.append(element('small', note))
          shortcut.ariaDescription = note
        }
      }
      quick.append(shortcut)
    }
  }
  function handwork() {
    const tasks = recipes(g).map((r) => Object.assign(r, r.inspect()))
    tasks.sort((a, b) => Number(!!a.error) - Number(!!b.error))
    const heading = element('p', '手元と足元の材料を使う　／　作れるものを先に表示')
    const entries = element('div', '', 'craft-list')
    for (const task of tasks) {
      const b = button(task.name, () => {
        task.start()
        if (work(g)) close()
        else refresh()
      })
      const line = element('div')
      const output = element('strong', task.title)
      output.append(element('small', effort(task.seconds)))
      const parts = element('div', '', 'materials')
      const target = task.target
      if (target) {
        // 袋の通し番号は持ち物一覧の上から数える。補修は移し替えても同じ現物を追う。
        const place = target.slot
          ? where[target.slot]
          : bagPlace(p.items.filter((s) => !s.slot).findIndex((s) => s.id === target.id) + 1)
        const note = place + (target.state && '　' + target.state)
        parts.append(element('small', note, target.state ? 'red' : ''))
        b.ariaLabel = task.name + '　' + note
      }
      for (const m of task.materials) {
        const part = element('small', m.name + '×' + m.amount)
        if (m.lack) part.append(element('span', '（' + m.lack + 'つ足りない）', 'red'))
        parts.append(part)
      }
      if (task.tool) parts.append(element('small', task.tool))
      line.append(output, parts)
      if (task.error && !task.materials.some((m) => m.lack))
        line.append(element('small', task.error, 'red'))
      b.replaceChildren(itemIcon(task.icon ?? ''), line)
      b.disabled = !!task.error
      entries.append(b)
    }
    tools.replaceChildren(heading, entries)
  }
  function correspondence() {
    const read = Object.entries(letters).filter(([id]) => knows(g, id))
    const entries = read.map(([, [kind, text]]) => {
      const sheet = element('article')
      sheet.append(element('small', kind), element('p', text))
      return sheet
    })
    const list = element('div', '', 'letters')
    list.append(...(entries.length ? entries : [element('p', 'まだ何も拾っていない')]))
    tools.replaceChildren(list)
  }
  function signature() {
    const making = page === '作る'
    // 移動しながら作る画面を開いた場合は、足元の材料も調べ直す。
    return JSON.stringify([
      p.items,
      // 持ち物を開いたまま傷んだ分は、残りの数と食べられる束も変える。
      [...p.items, ...(box?.items ?? [])].map((s) => [
        freshness(s, g.time),
        s.expires?.filter((t) => t <= g.time).length,
      ]),
      box?.items,
      box?.ready,
      // 収納を開いたまま離岸したり、車輪が壊れて手が空いたりしても再判定する。
      p.ride,
      box && cargoError(g, box),
      !!work(g),
      !!p.rest,
      making ? Math.floor(g.time / 60) : g.happened?.length,
      making ? p.x : null,
      making ? p.y : null,
    ])
  }
  function refresh() {
    summary()
    previous = signature()
    weight.textContent = burden(p.items)
    const carrying = page === '持ち物'
    for (const tab of pageTabs) tab.hidden = tab.textContent === page
    stats.hidden = tools.hidden = false
    if (carrying) tools.hidden = true
    else stats.hidden = true
    lists.hidden = details.hidden = !carrying
    const scroll = Array.from(
      d.querySelectorAll('.bag-list,.craft-list,.letters'),
      (e) => e.scrollTop,
    )
    minute = Math.floor(g.time / 60)
    dates.length = 0
    if (page === '作る') handwork()
    else if (page === '書き置き') correspondence()
    else {
      const gear = group('装備', p.job)
      for (const slot of order) {
        const s = p.items.find((i) => i.slot === slot)
        if (s) gear.list.append(pack(s))
        else {
          const vacant = element('span', '', 'vacant')
          vacant.append(
            element('small', where[slot], 'bag-slot'),
            element(
              'small',
              slot === 'off' && p.items.some((i) => i.slot === 'hand' && description(i.item).both)
                ? '両手持ち'
                : '—',
            ),
          )
          gear.list.append(vacant)
        }
      }
      const carried = group(
        label(p.items.find((i) => i.slot === 'bag')?.item ?? '荷物'),
        space(p.items),
      )
      carried.list.append(...p.items.filter((s) => !s.slot).map(pack))
      if (!slots(p.items)) carried.list.append(element('p', '空'))
      lists.replaceChildren(gear.section, carried.section)
      if (box) {
        const limit = box.kind === 'cart' || box.kind === 'boat' ? cargoLimits[box.kind] : undefined
        const full = limit
          ? Math.max(box.items.length / limit.slots, mass(box.items) / limit.grams)
          : box.kind === 'crate'
            ? box.items.length / crateSlots
            : box.kind === 'facility' && box.name === '巻き上げ場'
              ? mass(box.items) / liftGrams
              : 0
        const storage = group(
          box.name,
          full > 1 ? '重すぎる' : full >= 0.95 ? 'いっぱい' : full > 0.6 ? 'まだ少し入る' : '',
        )
        storage.list.append(...box.items.map(pack))
        if (!box.items.length) storage.list.append(element('p', '空'))
        lists.append(storage.section)
      }
      show()
    }
    d.querySelectorAll('.bag-list,.craft-list,.letters').forEach((e, i) => {
      e.scrollTop = scroll[i] ?? 0
    })
  }
  refresh()
  return () => {
    summary()
    if (previous !== signature()) refresh()
    // 分が変わるたびに全ボタンを作り直すと、押している途中の品が消える。
    else if (minute !== Math.floor(g.time / 60)) {
      minute = Math.floor(g.time / 60)
      for (const update of [...dates, ...shortcuts]) update()
      updateFacts?.()
    }
  }
}
