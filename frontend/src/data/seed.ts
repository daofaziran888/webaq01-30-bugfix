import type { EntryRow } from './types'

// 示例数据：首次打开时播种，之后浏览器里的改动优先，重置才会回到这份。
// 各模块每行只有编号与序号不同，用字段清单 + 序号展开，避免把同一串文本抄三遍。
type Kind = 'code' | 'sample' | 'date'
type Spec = { code: string; reg?: string; sample: string; fields: [string, Kind][] }

const SPECS: Record<string, Spec> = {
  station: { code: 'STAT-000', sample: '监测站点样例', fields: [['站点编号', 'code'], ['所属流域', 'sample'], ['监测类型', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  water: { code: 'WATE-000', sample: '水质记录样例', fields: [['采样点位', 'sample'], ['溶解氧值', 'sample'], ['浊度读数', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  noise: { code: 'NOIS-000', sample: '噪声监测样例', fields: [['监测点位', 'sample'], ['分贝读数', 'sample'], ['监测时段', 'date'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  air: { code: 'AIR-000', sample: '气体分析样例', fields: [['监测点位', 'sample'], ['二氧化硫', 'sample'], ['氮氧化物', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  soil: { code: 'SOIL-000', sample: '土壤检测样例', fields: [['采样编号', 'code'], ['有机质', 'sample'], ['重金属', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  patrol: { code: 'PATR-000', sample: '巡查路径样例', fields: [['起点编号', 'code'], ['终点编号', 'code'], ['路径长度', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  device: { code: 'DEVI-000', sample: '监测设备样例', fields: [['设备编号', 'code'], ['校准日期', 'date'], ['下次维护', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  lab: { code: 'LAB-000', sample: '分析报告样例', fields: [['样本编号', 'code'], ['检测指标', 'sample'], ['分析方法', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  photo: { code: 'PHOT-000', sample: '现场照片样例', fields: [['拍摄对象', 'sample'], ['拍摄时段', 'date'], ['照片序号', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  flow: { code: 'FLOW-000', sample: '流量测定样例', fields: [['断面编号', 'code'], ['流速读数', 'sample'], ['过流面积', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  plankton: { code: 'PLAN-000', sample: '浮游生物样例', fields: [['采样编号', 'code'], ['优势种群', 'sample'], ['密度计数', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  sediment: { code: 'SEDI-000', sample: '底泥记录样例', fields: [['断面编号', 'code'], ['泥层厚度', 'sample'], ['有机质值', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  alert: { code: 'ALER-000', sample: '超标报警样例', fields: [['监测项目', 'sample'], ['超标倍数', 'sample'], ['通知对象', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  transfer: { code: 'SAMPLE-000', reg: 'TRAN-000', sample: '样品流转样例', fields: [['样品编号', 'code'], ['接收单位', 'sample'], ['送样日期', 'date'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  calibration: { code: 'CALI-000', sample: '标样核查样例', fields: [['标样编号', 'code'], ['标样浓度', 'sample'], ['核查结果', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  monthly: { code: 'MONT-000', sample: '监测月报样例', fields: [['统计月份', 'sample'], ['流域名称', 'sample'], ['达标率', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  handover: { code: 'HAND-000', sample: '班次交班样例', fields: [['交班人员', 'sample'], ['接班人员', 'sample'], ['待办事项', 'sample'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
  audit: { code: 'AUDI-000', sample: '数据审核样例', fields: [['审核编号', 'code'], ['审核结论', 'sample'], ['审核日期', 'date'], ['登记编号', 'code'], ['负责人', 'sample'], ['生效版本', 'sample'], ['附注', 'sample']] },
}

const STATUS = ['草稿', '待确认', '已确认']

function valueOf(spec: Spec, kind: Kind, n: number): string {
  if (kind === 'date') return `2026-09-0${n}`
  if (kind === 'code') return n === 1 ? `${spec.reg || spec.code}1` : `${spec.reg || spec.code}${n}`
  return `${spec.sample}${n}`
}

function rowOf(key: string, n: number, extra: Record<string, string> = {}): EntryRow {
  const spec = SPECS[key]
  const status = STATUS[(n - 1) % 3]
  const entry: EntryRow = { id: n, status, pending: status !== '已确认', abnormal: status === '待确认' }
  for (const [field, kind] of spec.fields) entry[field] = valueOf(spec, kind, n)
  return { ...entry, ...extra }
}

function module(key: string, extras: EntryRow[] = [], count = 3): EntryRow[] {
  return Array.from({ length: count }, (_, i) => rowOf(key, i + 1)).concat(extras)
}

const handoverFacts = JSON.stringify({
  confirmed: true, confirmedBy: '接班人员乙', acceptedBy: '接班人员乙', inspecting: true,
  evidence: 'PZ-T81-001', completed: false, completedBy: '', withdrawn: false, withdrawReason: '',
})

const deviceExtras: EntryRow[] = [
  rowOf('device', 4, { 设备编号: 'MT-81', 校准日期: '2026-08-20', 下次维护: '2026-03-01', 登记编号: 'DEVI-0081', 负责人: '交班人员甲', 生效版本: 'v1', 附注: '北岭泵站机组，关联交班 HAND-T81', 交班登记编号: 'HAND-T81', 维护归属: '接班人员乙' }),
  rowOf('device', 5, { 设备编号: 'MT-82', 校准日期: '2026-08-21', 下次维护: '2026-06-01', 登记编号: 'DEVI-0082', 负责人: '交班人员甲', 生效版本: 'v1', 附注: '东谷水位计，关联交班 HAND-T82', 交班登记编号: 'HAND-T82', 维护归属: '接班人员丙' }),
]

const handoverExtras: EntryRow[] = [
  { ...rowOf('handover', 4, { 交班人员: '交班人员甲', 接班人员: '接班人员乙', 待办事项: '泵站机组维护：先巡检 MT-81，再核对校准记录', 登记编号: 'HAND-T81', 负责人: '值班班长', 生效版本: 'v1', 附注: 'MT-81', 交班状态: '已接班', 维护归属: '接班人员乙', 交班记录: handoverFacts }), status: '待确认', pending: true, abnormal: false },
  { ...rowOf('handover', 5, { 交班人员: '早班', 接班人员: '中班', 待办事项: '旧登记号的交接确认（历史数据）', 登记编号: 'MT-81', 负责人: '值班班长', 生效版本: 'v0.9', 附注: '历史登记号，旧确认与撤回理由需兼容', 交班状态: '已撤回', 维护归属: '中班', 撤回理由: '中班交接时班长临时调岗', 确认历史: '历史登记号 MT-81 原确认：中班' }), status: '已撤回', pending: false, abnormal: true },
]

export const SEED_ROWS: Record<string, EntryRow[]> = {
  station: module('station'),
  water: module('water'),
  noise: module('noise'),
  air: module('air'),
  soil: module('soil'),
  patrol: module('patrol'),
  device: module('device', deviceExtras, 3),
  lab: module('lab'),
  photo: module('photo'),
  flow: module('flow'),
  plankton: module('plankton'),
  sediment: module('sediment'),
  alert: module('alert'),
  transfer: module('transfer'),
  calibration: module('calibration'),
  monthly: module('monthly'),
  handover: module('handover', handoverExtras, 3),
  audit: module('audit'),
}
