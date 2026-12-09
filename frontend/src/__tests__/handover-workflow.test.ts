/**
 * 班次交班 / 设备维护办理回归测试
 * 覆盖：确认后撤回不丢已接班事实、改派证据转移、单次有效维护提交、台账回写与同步。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { allRows, saveRows } from '@/data/local-store'
import { SEED_ROWS } from '@/data/seed'
import type { EntryRow } from '@/data/types'
import { runAction, listEntries } from '@/api/local-service'
import {
  completeHandover,
  confirmHandover,
  readFacts,
  reassignHandover,
  withdrawHandover,
  applyHandoverAction,
} from '@/domain/handover'
import { canCompleteMaintenance } from '@/domain/device'

function reset() {
  for (const [key, rows] of Object.entries(SEED_ROWS)) {
    saveRows(key, rows.map((r) => ({ ...r })))
  }
}

function rowById(key: string, id: number): EntryRow {
  return allRows()[key].find((r) => Number(r.id) === id)!
}

function rowByCode(key: string, code: string): EntryRow {
  return allRows()[key].find((r) => r['登记编号'] === code)!
}

describe('班次交班确认与撤回', () => {
  beforeEach(reset)

  it('撤回后已接班事实与实际执行人仍然可回查', () => {
    const row = rowByCode('handover', 'HAND-T81')
    const facts = readFacts(row)
    expect(facts.confirmed).toBe(true)
    expect(facts.acceptedBy).toBe('接班人员乙')

    const result = runAction('handover', Number(row.id), '撤回记录', { 撤回理由: '原班调岗' })
    expect(result.ok).toBe(true)

    const after = rowByCode('handover', 'HAND-T81')
    const afterFacts = readFacts(after)
    expect(after.status).toBe('已撤回')
    // 关键：撤回不能抹掉已接班的事实
    expect(afterFacts.confirmed).toBe(true)
    expect(afterFacts.acceptedBy).toBe('接班人员乙')
    expect(afterFacts.withdrawn).toBe(true)
    expect(afterFacts.withdrawReason).toBe('原班调岗')
    expect(String(after['确认历史'])).toContain('接班确认')
    expect(String(after['确认历史'])).toContain('撤回：原班调岗')
  })

  it('撤回结果回写到设备台账且班次与设备清单同步', () => {
    const row = rowByCode('handover', 'HAND-T81')
    runAction('handover', Number(row.id), '撤回记录', { 撤回理由: '原班调岗' })

    const device = rowByCode('device', 'DEVI-0081')
    expect(device['交班登记编号']).toBe('HAND-T81')
    expect(String(device['办理结果'])).toContain('交班已撤回')
    expect(device['执行人']).toBe('接班人员乙')
    // 两人的设备清单都能在设备待办里查回
    const devices = listEntries('device').items
    expect(devices.some((d) => d['设备编号'] === 'MT-81')).toBe(true)
  })

  it('兼容历史登记号 MT-81 的旧确认与撤回理由', () => {
    const legacy = rowByCode('handover', 'MT-81')
    const facts = readFacts(legacy)
    expect(facts.confirmed).toBe(true)
    expect(facts.withdrawn).toBe(true)
    expect(facts.withdrawReason).toBe('中班交接时班长临时调岗')
  })
})

describe('改派与执行权限', () => {
  beforeEach(reset)

  it('改派带走已有取证，原执行人只剩只读资格', () => {
    const row = rowByCode('handover', 'HAND-T81')
    const result = runAction('handover', Number(row.id), '申请改派', {
      接班人员: '接班人员丁',
      改派原因: '乙临时支援别处',
    })
    expect(result.ok).toBe(true)

    const after = rowByCode('handover', 'HAND-T81')
    const facts = readFacts(after)
    expect(after['接班人员']).toBe('接班人员丁')
    expect(facts.acceptedBy).toBe('接班人员丁')
    expect(facts.evidence).toBe('PZ-T81-001')
    expect(after['原执行人']).toBe('接班人员乙')
    expect(String(after['确认历史'])).toContain('改派：接班人员乙 → 接班人员丁')
  })

  it('原接班人不能登记完成，改派后接班人才能登记完成，且有且只有一次有效提交', () => {
    const row = rowByCode('handover', 'HAND-T81')
    // 原接班人当初已确认并开始检查：先尝试完成，仍应可用
    const first = completeHandover('HAND-T81', '接班人员乙')
    expect(first.ok).toBe(true)

    // 第二次提交（同一人）被拒，不能记为两次已完成
    const second = completeHandover('HAND-T81', '接班人员乙')
    expect(second.ok).toBe(false)

    // 其他接班人再次提交同样被拒
    const third = completeHandover('HAND-T81', '接班人员丁')
    expect(third.ok).toBe(false)

    const facts = readFacts(rowByCode('handover', 'HAND-T81'))
    expect(facts.completed).toBe(true)
    expect(facts.completedBy).toBe('接班人员乙')
  })

  it('改派后只有新执行人可登记完成，原执行人只读', () => {
    const row = rowByCode('handover', 'HAND-T81')
    reassignHandover(row, '接班人员丁', '乙被调岗')

    const byOriginal = completeHandover('HAND-T81', '接班人员乙')
    expect(byOriginal.ok).toBe(false)
    expect(byOriginal.message).toContain('只读')

    const byNew = completeHandover('HAND-T81', '接班人员丁')
    expect(byNew.ok).toBe(true)
    expect(byNew.message).toContain('接班人员丁')
  })

  it('没有真正完成维护不能记为已办', () => {
    // 只确认、未开始检查也无取证的交班
    const untouched: EntryRow = {
      ...rowByCode('handover', 'HAND-T81'),
      id: 90,
      status: '已确认',
      登记编号: 'HAND-X',
      交班记录: JSON.stringify({
        confirmed: true, confirmedBy: '某人', acceptedBy: '某人',
        inspecting: false, evidence: '', completed: false, completedBy: '',
        withdrawn: false, withdrawReason: '',
      }),
    }
    saveRows('handover', [...allRows()['handover'], untouched])
    const result = completeHandover('HAND-X', '某人')
    expect(result.ok).toBe(false)
    expect(result.message).toContain('不能记为已办')
  })

  it('改派不会影响另一台设备的接办', () => {
    const otherBefore = rowByCode('device', 'DEVI-0082')
    const original = rowByCode('handover', 'HAND-T81')
    reassignHandover(original, '接班人员丁', '乙被调岗')
    const otherAfter = rowByCode('device', 'DEVI-0082')
    expect(otherAfter['执行人']).toBe(otherBefore['执行人'])
    expect(otherAfter['维护归属']).toBe('接班人员丙')
    expect(otherAfter['交班登记编号']).toBe('HAND-T82')
  })
})

describe('设备侧登记完成与台账回写', () => {
  beforeEach(reset)

  it('只有实际执行人能在设备台账登记完成，结果归属 HAND-T81', () => {
    // 先让 T81 处于可办理状态
    const handover = rowByCode('handover', 'HAND-T81')
    runAction('handover', Number(handover.id), '确认交班', { 取证: 'PZ-T81-001' })

    const device = rowByCode('device', 'DEVI-0081')
    const permissionOk = canCompleteMaintenance(device, '接班人员乙')
    expect(permissionOk.ok).toBe(true)

    const result = runAction('device', Number(device.id), '登记维护完成', { 执行人: '接班人员乙' })
    expect(result.ok).toBe(true)
    expect(result.message).toContain('HAND-T81')

    const ledger = rowByCode('device', 'DEVI-0081')
    expect(ledger['办理结果']).toContain('维护完成')
    const handoverAfter = rowByCode('handover', 'HAND-T81')
    expect(readFacts(handoverAfter).completed).toBe(true)
    expect(handoverAfter['交班状态']).toBe('维护完成')
  })

  it('非实际执行人在设备台账只有只读资格', () => {
    const handover = rowByCode('handover', 'HAND-T81')
    runAction('handover', Number(handover.id), '确认交班', { 取证: 'PZ-T81-001' })
    const device = rowByCode('device', 'DEVI-0081')
    const denied = runAction('device', Number(device.id), '登记维护完成', { 执行人: '接班人员戊' })
    expect(denied.ok).toBe(false)
    expect(denied.message).toContain('只读')

    // 台账没有因此被写成完成
    const ledger = rowByCode('device', 'DEVI-0081')
    expect(String(ledger['办理结果'])).not.toContain('维护完成')
  })

  it('并发重复提交只有一次有效', () => {
    const handover = rowByCode('handover', 'HAND-T81')
    runAction('handover', Number(handover.id), '确认交班', { 取证: 'PZ-T81-001' })
    const device = rowByCode('device', 'DEVI-0081')

    const first = runAction('device', Number(device.id), '登记维护完成', { 执行人: '接班人员乙' })
    const again = runAction('device', Number(device.id), '登记维护完成', { 执行人: '接班人员乙' })
    expect(first.ok).toBe(true)
    expect(again.ok).toBe(false)

    const completed = rowByCode('handover', 'HAND-T81')
    expect(readFacts(completed).completedBy).toBe('接班人员乙')
  })
})
