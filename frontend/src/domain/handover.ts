import { listRows, saveRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

export const MODULE = 'handover'
export const ENTITY = '班次交班'
export const NAME = '班次交班'
export const OPERATION_TERM = "确认交班"
export const FIELDS = ["交班人员", "接班人员", "待办事项", "登记编号", "负责人", "生效版本", "附注", "交班状态", "维护归属", "原执行人", "改派原因", "撤回理由", "确认历史"]
export const REQUIRED_FIELDS = ["交班人员", "接班人员", "待办事项"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认交班": "已确认", "提交确认": "待确认", "撤回记录": "已撤回", "申请改派": "已确认"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

// === 交班办理事实 ===
// 一条交班有两条互不覆盖的事实轴：交接确认（谁接了班）与工作办理（体检/取证/完成）。
// 撤回只推进办理轴，绝不能改写交接确认轴，否则「已接班」的归属就丢失了。

export type HandoverFacts = {
  confirmed: boolean
  confirmedBy: string
  /** 已接受的实际执行人；改派后指向新接班人，原执行人单独留存。 */
  acceptedBy: string
  inspecting: boolean
  evidence: string
  completed: boolean
  completedBy: string
  withdrawn: boolean
  withdrawReason: string
}

export type Outcome = { ok: boolean; message: string; row?: EntryRow }

const FACTS = '交班记录'
const SEP = '；'
const HISTORY = '确认历史'

const emptyFacts = (): HandoverFacts => ({
  confirmed: false, confirmedBy: '', acceptedBy: '', inspecting: false, evidence: '',
  completed: false, completedBy: '', withdrawn: false, withdrawReason: '',
})

/** 从交班记录还原可回查的办理事实；兼容历史登记号里的旧确认与撤回理由。 */
export function readFacts(row?: EntryRow | null): HandoverFacts {
  const blank = emptyFacts()
  if (!row) return blank
  const raw = String(row[FACTS] || '')
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<HandoverFacts>
      return {
        ...blank,
        confirmed: Boolean(parsed.confirmed),
        completed: Boolean(parsed.completed),
        withdrawn: Boolean(parsed.withdrawn),
        inspecting: Boolean(parsed.inspecting),
        confirmedBy: String(parsed.confirmedBy || ''),
        acceptedBy: String(parsed.acceptedBy || ''),
        evidence: String(parsed.evidence || ''),
        completedBy: String(parsed.completedBy || ''),
        withdrawReason: String(parsed.withdrawReason || ''),
      }
    } catch {
      // 旧登记号可能只写了纯文本理由，下面按状态兜底，不能丢。
    }
  }
  const status = String(row.status || '')
  const receiver = String(row['接班人员'] || '')
  const legacy = status === '已确认' || status === '已撤回' || String(row['交班状态'] || '').includes('接班')
  return {
    ...blank,
    confirmed: legacy,
    confirmedBy: legacy ? receiver : '',
    acceptedBy: legacy ? receiver : '',
    withdrawn: status === '已撤回',
    withdrawReason: String(row['撤回理由'] || ''),
  }
}

function writeFacts(row: EntryRow, facts: HandoverFacts): EntryRow {
  return { ...row, [FACTS]: JSON.stringify(facts) }
}

function appendHistory(row: EntryRow, line: string): string {
  // 旧登记号可能还没有确认历史，首次写入时补一条接班确认，保证依据可回查。
  const old = String(row[HISTORY] || '')
  if (!old && readFacts(row).confirmed) {
    return `接班确认：${readFacts(row).confirmedBy || row['接班人员'] || ''}${SEP}${line}`
  }
  return old ? `${old}${SEP}${line}` : line
}

function locate(id: number): { rows: EntryRow[]; index: number } {
  const rows = listRows(MODULE)
  return { rows, index: rows.findIndex((r) => Number(r.id) === id) }
}

/** 按登记编号找交班；历史登记号（含 T81/MT-81 这类旧编号）原样匹配。 */
export function findHandover(code: string): { row: EntryRow; index: number } | null {
  const rows = listRows(MODULE)
  const index = rows.findIndex((r) => String(r['登记编号'] || '') === code)
  return index < 0 ? null : { row: rows[index], index }
}

/** 接班确认：写入实际接班人，交接事实从此可回查。 */
export function confirmHandover(row: EntryRow, values: Record<string, string> = {}): Outcome {
  const facts = readFacts(row)
  if (facts.withdrawn) return { ok: false, message: '该交班已撤回，需原班重新交接后才能再确认' }
  const receiver = String(values['接班人员'] || row['接班人员'] || '').trim()
  if (!receiver) return { ok: false, message: '缺少接班人员，无法确认交班' }
  if (!facts.confirmed) {
    facts.confirmed = true
    facts.confirmedBy = receiver
    facts.acceptedBy = receiver
  } else if (!facts.acceptedBy) {
    facts.acceptedBy = receiver
  }
  const evidence = String(values['取证'] || values['现场取证'] || facts.evidence || '').trim()
  facts.inspecting = true
  if (evidence) facts.evidence = evidence
  const { rows, index } = locate(Number(row.id))
  if (index < 0) return { ok: false, message: '交班记录已不存在' }
  const next: EntryRow = {
    ...writeFacts(rows[index], facts),
    交班状态: '现场检查中',
    维护归属: String(row['维护归属'] || receiver),
    确认历史: appendHistory(row, `接班确认：${receiver}，开始现场检查${facts.evidence ? `，取证 ${facts.evidence}` : ''}`),
    status: '已确认',
    pending: false,
    abnormal: false,
  }
  saveRows(MODULE, rows.map((r, i) => (i === index ? next : r)))
  return {
    ok: true,
    message: facts.evidence ? `已确认交班，接班人 ${receiver}，取证 ${facts.evidence}` : `已确认交班，接班人 ${receiver}`,
    row: next,
  }
}

/** 撤回：保留已接班与已取证的事实，只把办理状态记为撤回。 */
export function withdrawHandover(row: EntryRow, reason: string): Outcome {
  const facts = readFacts(row)
  facts.withdrawn = true
  facts.withdrawReason = reason.trim() || facts.withdrawReason || '原班撤回'
  const { rows, index } = locate(Number(row.id))
  if (index < 0) return { ok: false, message: '交班记录已不存在' }
  const next: EntryRow = {
    ...writeFacts(rows[index], facts),
    // 交班状态单独记；不覆盖接班确认，也不清空实际执行人。
    交班状态: facts.completed ? '完成后退回' : facts.inspecting ? '检查中撤回' : '已撤回',
    撤回理由: facts.withdrawReason,
    确认历史: appendHistory(
      row,
      `撤回：${facts.withdrawReason}${facts.inspecting ? '（现场检查仍在办理，已留取证）' : ''}`,
    ),
    status: '已撤回',
    pending: false,
    abnormal: true,
  }
  saveRows(MODULE, rows.map((r, i) => (i === index ? next : r)))
  return { ok: true, message: '已撤回，接班与取证事实保留可查', row: next }
}

/** 改派：带着已有取证转给另一班；原执行人留存并降为只读，原班停止办理。 */
export function reassignHandover(row: EntryRow, newReceiver: string, reason: string): Outcome {
  const facts = readFacts(row)
  if (!facts.confirmed) return { ok: false, message: '尚未接班，不能改派' }
  if (facts.completed) return { ok: false, message: '维护已完成，不能再改派' }
  const target = newReceiver.trim()
  if (!target) return { ok: false, message: '请填写改派后的接班人' }
  // 原班撤回后仍可带着已有取证改派，但必须确有已开始的检查或取证。
  if (facts.withdrawn && !facts.inspecting && !facts.evidence) {
    return { ok: false, message: '交班已撤回且无取证，无法改派' }
  }
  const original = String(row['接班人员'] || '').trim()
  if (target === original) return { ok: false, message: '改派接班人不能与原接班人相同' }
  facts.acceptedBy = target
  facts.confirmed = true
  facts.inspecting = true
  facts.withdrawn = false
  const { rows, index } = locate(Number(row.id))
  if (index < 0) return { ok: false, message: '交班记录已不存在' }
  const next: EntryRow = {
    ...writeFacts(rows[index], facts),
    接班人员: target,
    // 撤回理由不清空，旧理由与改派过程都留在确认历史里可回查。
    交班状态: '已改派（检查中）',
    维护归属: target,
    原执行人: original,
    改派原因: reason,
    确认历史: appendHistory(
      row,
      `改派：${original} → ${target}${reason ? `，理由：${reason}` : ''}${facts.evidence ? `，取证 ${facts.evidence} 随交班转移` : ''}；原执行人 ${original} 转只读`,
    ),
    status: '已确认',
    pending: false,
    abnormal: false,
  }
  saveRows(MODULE, rows.map((r, i) => (i === index ? next : r)))
  return { ok: true, message: `已改派给 ${target}，原执行人 ${original} 仅保留只读`, row: next }
}

/** 真正办理完成：只认实际执行人，且必须已开始现场检查/已留取证；不能重复提交。 */
export function completeHandover(code: string, person: string): Outcome {
  const found = findHandover(code)
  if (!found) return { ok: false, message: `没有找到登记编号为 ${code} 的交班` }
  const facts = readFacts(found.row)
  const actor = person.trim()
  if (!facts.confirmed || !facts.acceptedBy) {
    return { ok: false, message: '尚未接班，不能登记维护完成' }
  }
  if (facts.completed) {
    return { ok: false, message: `该交班的维护已由 ${facts.completedBy} 登记完成，不能重复提交` }
  }
  if (!facts.inspecting && !facts.evidence) {
    return { ok: false, message: '未开始现场检查且无取证，不能记为已办' }
  }
  const original = String(found.row['原执行人'] || '').trim()
  if (actor !== facts.acceptedBy) {
    if (original && actor === original) {
      return { ok: false, message: `${actor} 已改派，只有只读资格，不能登记完成` }
    }
    return { ok: false, message: `${actor} 不是本次交班已接受的实际执行人（${facts.acceptedBy}），只有只读资格` }
  }
  facts.completed = true
  facts.completedBy = actor
  facts.withdrawn = false
  const rows = listRows(MODULE)
  const index = rows.findIndex((r) => Number(r.id) === Number(found.row.id))
  const next: EntryRow = {
    ...writeFacts(rows[index], facts),
    交班状态: '维护完成',
    维护归属: actor,
    status: '已确认',
    pending: false,
    abnormal: false,
    确认历史: appendHistory(found.row, `维护完成：${actor}${facts.evidence ? `，取证 ${facts.evidence}` : ''}`),
  }
  saveRows(MODULE, rows.map((r, i) => (i === index ? next : r)))
  return { ok: true, message: `维护完成已登记，执行人 ${actor}，归属交班 ${code}`, row: next }
}

/** 交接、撤回、改派动作的统一入口，供服务层在通用状态机之前调用。 */
export function applyHandoverAction(
  row: EntryRow,
  action: string,
  values: Record<string, string> = {},
): Outcome & { handled: boolean } {
  if (action === '确认交班') return { handled: true, ...confirmHandover(row, values) }
  if (action === '撤回记录') {
    return { handled: true, ...withdrawHandover(row, values['撤回理由'] || values['理由'] || '') }
  }
  if (action === '申请改派') {
    return {
      handled: true,
      ...reassignHandover(
        row,
        values['接班人员'] || values['改派接班人'] || '',
        values['改派原因'] || values['理由'] || '',
      ),
    }
  }
  return { handled: false, ok: false, message: '' }
}

// === 交班 / 设备台账同步 ===

const DEVICE_LEDGER = 'device'

function deviceIndexFor(code: string): { rows: EntryRow[]; index: number } {
  const rows = listRows(DEVICE_LEDGER)
  const index = rows.findIndex((device) =>
    String(device['交班登记编号'] || '') === code ||
    String(device['附注'] || '').includes(code),
  )
  return { rows, index }
}

function ledgerRow(device: EntryRow, row: EntryRow, result: string, equipment: string): EntryRow {
  const facts = readFacts(row)
  return {
    ...device,
    交班登记编号: String(row['登记编号'] || ''),
    维护归属: String(row['维护归属'] || row['接班人员'] || ''),
    执行人: String(facts.acceptedBy || row['接班人员'] || ''),
    // 撤回后的办理结果回写到台账，但保留「已接班」这一事实。
    办理结果: result,
    取证: facts.evidence,
    只读人员: String(row['原执行人'] || ''),
    确认历史: String(row['确认历史'] || ''),
    附注: String(device['附注'] || '').includes(String(row['登记编号'] || ''))
      ? device['附注']
      : `${equipment ? `${equipment} ` : ''}${row['登记编号'] || ''}`.trim(),
  }
}

/** 交班确认 / 改派后，把维护归属与实际执行人同步到设备台账。 */
export function syncDeviceForAssignment(row: EntryRow, equipment: string): EntryRow | null {
  const code = String(row['登记编号'] || '')
  const { rows, index } = deviceIndexFor(code)
  if (index < 0) return null
  const result = readFacts(row).inspecting ? '现场检查中' : '待办理'
  const next = ledgerRow(rows[index], row, result, equipment)
  saveRows(DEVICE_LEDGER, rows.map((d, i) => (i === index ? next : d)))
  return next
}

/** 设备侧完成维护后，把结果回写到交班记录并同步设备清单。 */
export function syncDeviceCompletion(code: string, person: string, equipment: string): EntryRow | null {
  const found = findHandover(code)
  if (!found) return null
  const { rows, index } = deviceIndexFor(code)
  const facts = readFacts(found.row)
  const ledger = index < 0
    ? null
    : ledgerRow(rows[index], found.row, `维护完成：${person}`, equipment)
  if (ledger && index >= 0) saveRows(DEVICE_LEDGER, rows.map((d, i) => (i === index ? ledger : d)))
  const next: EntryRow = {
    ...found.row,
    交班状态: '维护完成',
    维护归属: person,
    确认历史: appendHistory(found.row, `设备台账已回写：${equipment || '关联设备'}，执行人 ${person}`),
  }
  saveRows(MODULE, listRows(MODULE).map((r, i) => (i === found.index ? next : r)))
  return next
}

/** 交班撤回后把撤回结果与交接历史回写到设备台账，班次与设备清单同步更新。 */
export function syncDeviceAfterWithdraw(row: EntryRow, equipment: string): EntryRow | null {
  const code = String(row['登记编号'] || '')
  const { rows, index } = deviceIndexFor(code)
  if (index < 0) return null
  const facts = readFacts(row)
  const next = ledgerRow(
    rows[index],
    row,
    `交班已撤回：${facts.withdrawReason || '原班撤回'}`,
    equipment,
  )
  saveRows(DEVICE_LEDGER, rows.map((d, i) => (i === index ? next : d)))
  return next
}

// === 跨模块业务逻辑 ===

/** 获取交班人员的未处理超标报警（消费者：handover→alert） */
export function getUnresolvedAlertsForHandover(personName: string): EntryRow[] {
  return listRows('alert').filter((r) =>
    String(r['通知对象']).includes(personName) && r.pending
  )
}

/** 获取交班人员的设备维护提醒（消费者：handover→device） */
export function getDevicesForHandover(personName: string): EntryRow[] {
  return listRows('device').filter((r) =>
    String(r['负责人']).includes(personName) && r.pending
  )
}

/** 获取待审核列表（消费者：handover→audit） */
export function getPendingAuditsForHandover(): EntryRow[] {
  return listRows('audit').filter((r) => r.pending)
}

/** 交班确认时汇总所有待办（消费者-转换者：handover→多模块聚合） */
export function handoverSummaryForPerson(personName: string) {
  const alerts = getUnresolvedAlertsForHandover(personName)
  const devices = getDevicesForHandover(personName)
  const audits = getPendingAuditsForHandover()

  return {
    personName,
    unmatchedAlerts: alerts.length,
    unmatchedDevices: devices.length,
    pendingAudits: audits.length,
    totalPendingItems: alerts.length + devices.length + audits.length,
  }
}

/** 交班后自动生成对接人巡检提醒（写入者：handover→patrol 间接通知） */
export function generateHandoverPatrolReminder(handoverRow: EntryRow): { message: string; affectedDevices: number } {
  const devices = getDevicesForHandover(String(handoverRow['交班人员'] || ''))
  const overdueDevices = devices.filter((d) => {
    try { return new Date(String(d['下次维护'] || '')) < new Date() } catch { return false }
  })
  return {
    message: overdueDevices.length > 0
      ? `接班后需优先巡检 ${overdueDevices.length} 台超期设备`
      : '无超期设备，按常规路径巡查',
    affectedDevices: overdueDevices.length,
  }
}
