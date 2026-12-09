// 领域模块只通过统一的四件套注册到 domainFor：
// MODULE / validate / actionTarget / domainSnapshot。
// 用具名导入而不是 import *，未使用的跨模块辅助函数才能被 tree-shaking 移除。
import { MODULE as stationModule, validate as stationValidate, actionTarget as stationAction, domainSnapshot as stationSnapshot } from './station'
import { MODULE as waterModule, validate as waterValidate, actionTarget as waterAction, domainSnapshot as waterSnapshot } from './water'
import { MODULE as noiseModule, validate as noiseValidate, actionTarget as noiseAction, domainSnapshot as noiseSnapshot } from './noise'
import { MODULE as airModule, validate as airValidate, actionTarget as airAction, domainSnapshot as airSnapshot } from './air'
import { MODULE as soilModule, validate as soilValidate, actionTarget as soilAction, domainSnapshot as soilSnapshot } from './soil'
import { MODULE as patrolModule, validate as patrolValidate, actionTarget as patrolAction, domainSnapshot as patrolSnapshot } from './patrol'
import { MODULE as deviceModule, validate as deviceValidate, actionTarget as deviceAction, domainSnapshot as deviceSnapshot } from './device'
import { MODULE as labModule, validate as labValidate, actionTarget as labAction, domainSnapshot as labSnapshot } from './lab'
import { MODULE as photoModule, validate as photoValidate, actionTarget as photoAction, domainSnapshot as photoSnapshot } from './photo'
import { MODULE as flowModule, validate as flowValidate, actionTarget as flowAction, domainSnapshot as flowSnapshot } from './flow'
import { MODULE as planktonModule, validate as planktonValidate, actionTarget as planktonAction, domainSnapshot as planktonSnapshot } from './plankton'
import { MODULE as sedimentModule, validate as sedimentValidate, actionTarget as sedimentAction, domainSnapshot as sedimentSnapshot } from './sediment'
import { MODULE as alertModule, validate as alertValidate, actionTarget as alertAction, domainSnapshot as alertSnapshot } from './alert'
import { MODULE as transferModule, validate as transferValidate, actionTarget as transferAction, domainSnapshot as transferSnapshot } from './transfer'
import { MODULE as calibrationModule, validate as calibrationValidate, actionTarget as calibrationAction, domainSnapshot as calibrationSnapshot } from './calibration'
import { MODULE as monthlyModule, validate as monthlyValidate, actionTarget as monthlyAction, domainSnapshot as monthlySnapshot } from './monthly'
import { MODULE as handoverModule, validate as handoverValidate, actionTarget as handoverAction, domainSnapshot as handoverSnapshot } from './handover'
import { MODULE as auditModule, validate as auditValidate, actionTarget as auditAction, domainSnapshot as auditSnapshot } from './audit'

const DOMAINS = {
  station: { MODULE: stationModule, validate: stationValidate, actionTarget: stationAction, domainSnapshot: stationSnapshot },
  water: { MODULE: waterModule, validate: waterValidate, actionTarget: waterAction, domainSnapshot: waterSnapshot },
  noise: { MODULE: noiseModule, validate: noiseValidate, actionTarget: noiseAction, domainSnapshot: noiseSnapshot },
  air: { MODULE: airModule, validate: airValidate, actionTarget: airAction, domainSnapshot: airSnapshot },
  soil: { MODULE: soilModule, validate: soilValidate, actionTarget: soilAction, domainSnapshot: soilSnapshot },
  patrol: { MODULE: patrolModule, validate: patrolValidate, actionTarget: patrolAction, domainSnapshot: patrolSnapshot },
  device: { MODULE: deviceModule, validate: deviceValidate, actionTarget: deviceAction, domainSnapshot: deviceSnapshot },
  lab: { MODULE: labModule, validate: labValidate, actionTarget: labAction, domainSnapshot: labSnapshot },
  photo: { MODULE: photoModule, validate: photoValidate, actionTarget: photoAction, domainSnapshot: photoSnapshot },
  flow: { MODULE: flowModule, validate: flowValidate, actionTarget: flowAction, domainSnapshot: flowSnapshot },
  plankton: { MODULE: planktonModule, validate: planktonValidate, actionTarget: planktonAction, domainSnapshot: planktonSnapshot },
  sediment: { MODULE: sedimentModule, validate: sedimentValidate, actionTarget: sedimentAction, domainSnapshot: sedimentSnapshot },
  alert: { MODULE: alertModule, validate: alertValidate, actionTarget: alertAction, domainSnapshot: alertSnapshot },
  transfer: { MODULE: transferModule, validate: transferValidate, actionTarget: transferAction, domainSnapshot: transferSnapshot },
  calibration: { MODULE: calibrationModule, validate: calibrationValidate, actionTarget: calibrationAction, domainSnapshot: calibrationSnapshot },
  monthly: { MODULE: monthlyModule, validate: monthlyValidate, actionTarget: monthlyAction, domainSnapshot: monthlySnapshot },
  handover: { MODULE: handoverModule, validate: handoverValidate, actionTarget: handoverAction, domainSnapshot: handoverSnapshot },
  audit: { MODULE: auditModule, validate: auditValidate, actionTarget: auditAction, domainSnapshot: auditSnapshot },
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
