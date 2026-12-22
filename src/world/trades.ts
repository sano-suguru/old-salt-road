import type { Land, Prop } from '../game/model'

// 03・14。通りでは物の名前だけが見え、調べると同じ仕事場でも店や倉の被害が読み取れる。
export const scenes = {
  drill: {
    name: '稽古場の的板',
    want: '元衛兵',
    intact: '的板の刃傷は左肩に集中している。何人もここで稽古したようだ',
    moved: '的板を下げる革紐がほどいてある。武具を運ぶのに使ったのか',
    raid: '革紐が断ち切られている。的板の裏にまで刃の跡がある',
  },
  ore: {
    name: '選鉱場の浅箱',
    want: '這う死者',
    intact: '箱の隅に砕いた石が寄せてある。銅の粒が土の中で光る',
    moved: '箱を空けた跡がある。こぼれた銅の粒が通りへ続く',
    raid: '箱の中に靴底の跡。銅の粒が砕いた石に混じっている',
  },
  grain: {
    name: '脱穀場の莚',
    want: '歩く死者',
    intact: '莚の縁に籾殻が積もっている。折れた竿には継ぎ目がある',
    moved: '莚の上に重い袋を引きずった跡。残っているのは籾殻だけだ',
    raid: '泥の付いた足跡が莚を踏み荒らし、竿が真ん中から折れている',
  },
  nets: {
    name: '網干し場の網',
    want: '歩く死者',
    intact: '破れたところだけ糸の色が違う。浮きが一つほどけている',
    moved: '浮きは外しかけだ。網の縁に舟を引き上げた跡がある',
    raid: '網が横一文字に裂けている。絡まった浮きに黒い染み',
  },
  cargo: {
    name: '荷捌き場の木枠',
    want: '歩く死者',
    intact: '荷札にはまだ封蝋が付いている。切れた縄が二本残る',
    moved: '縄を外して木枠を畳んだ跡。荷札の行き先は塗り潰されている',
    raid: '木枠はこじ開けられ、荷札の封蝋が割れている',
  },
  cloth: {
    name: '市の染物',
    want: '歩く死者',
    intact: '染物の端は金糸で縁取られている。泥の下は染めたての色だ',
    moved: '染物を通りへ引きずった跡。売り台を片付ける暇もなかったようだ',
    raid: '染物の端がずたずたに裂け、靴底の泥が縞になっている',
  },
} as const

export function inspectYard(g: Land, mark: Prop) {
  const job = Object.values(scenes).find((v) => v.name === mark.name)
  const history = g.houses.find((h) => h.id === mark.house)?.history
  return job?.[history ?? 'intact'] ?? mark.name
}
