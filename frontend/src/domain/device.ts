import { listRows, saveRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

export const MODULE = 'device'
export const ENTITY = '监测设备'
export const NAME = '监测设备'
export const OPERATION_TERM = "登记设备"
export const FIELDS = ["设备编号", "校准日期", "下次维护", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["设备编号", "校准日期", "下次维护"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"登记设备": "已确认", "登记维护完成": "已确认", "登记完成": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

// === 跨模块业务逻辑 ===

/** 从设备台账回查维护归属的交班依据（历史登记号原样匹配）。 */
export function getHandoverEvidenceForDevice(deviceRow: EntryRow): { code: string; history: string } {
  const note = String(deviceRow['附注'] || '')
  const matched = note.match(/HAND-[A-Za-z0-9-]+/)
  return {
    code: matched ? matched[0] : '',
    history: String(deviceRow['确认历史'] || ''),
  }
}

/** 设备是否允许当前办理人登记维护完成：只有已接受的实际执行人才有办理权限。 */
export function canCompleteMaintenance(deviceRow: EntryRow, person: string): { ok: boolean; readOnly: boolean; message: string } {
  const executor = String(deviceRow['执行人'] || '').trim()
  const readOnlyPeople = String(deviceRow['只读人员'] || '')
  const actor = person.trim()
  if (readOnlyPeople.split('；').includes(actor)) {
    return { ok: false, readOnly: true, message: `${actor} 仅为只读人员，改派后不能登记完成` }
  }
  if (!executor) {
    return { ok: false, readOnly: false, message: '设备台账尚未关联实际执行人' }
  }
  if (actor !== executor) {
    return { ok: false, readOnly: true, message: `${actor} 不是本次维护的实际执行人（${executor}），只有只读资格` }
  }
  return { ok: true, readOnly: false, message: '' }
}

/** 检查设备是否已过期未校准（消费者：device→自身时间计算） */
export function isMaintenanceOverdue(deviceRow: EntryRow): boolean {
  const nextMaintenance = String(deviceRow['下次维护'] || '')
  if (!nextMaintenance) return false
  const date = new Date(nextMaintenance)
  if (isNaN(date.getTime())) return false
  return date < new Date()
}

/** 获取设备关联的标样核查记录（消费者：device→calibration） */
export function getCalibrationsForDevice(deviceCode: string): EntryRow[] {
  return listRows('calibration').filter((r) =>
    String(r['标样编号']).includes(deviceCode.substring(0, 5))
  )
}

/** 设备到期时自动生成班次交班待办（写入者：device→handover） */
export function createHandoverTodoForOverdueDevice(deviceRow: EntryRow): void {
  if (!isMaintenanceOverdue(deviceRow)) return
  const handoverRows = listRows('handover')
  const id = Math.max(0, ...handoverRows.map((r) => Number(r.id) || 0)) + 1
  const todo: EntryRow = {
    id,
    status: '草稿',
    pending: true,
    abnormal: true,
    交班人员: String(deviceRow['负责人'] || '设备管理员'),
    接班人员: '维护班组',
    待办事项: `设备 ${deviceRow['设备编号']} 已过期未维护，校准日期：${deviceRow['校准日期']}，下次维护：${deviceRow['下次维护']}`,
    登记编号: `HAND-${String(id).padStart(4, '0')}`,
    负责人: String(deviceRow['负责人'] || '设备管理员'),
    生效版本: `v1.${id}`,
    附注: `由设备#${deviceRow.id}自动生成`,
  }
  saveRows('handover', [...handoverRows, todo])
}

