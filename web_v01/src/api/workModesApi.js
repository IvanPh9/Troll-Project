import workModesSeed from './mockData/workModes.json'
import { httpClient, createMockCollection } from './httpClient.js'
import { workModeFromJson, workModeToJson, workModesListFromJson } from './adapters/workModeAdapter.js'
import { httpError, assertMockPermission } from './mockGuards.js'
import { PERMISSIONS } from '../auth/permissions.js'
import { validateWorkMode } from '../models/workMode.js'

const workModesMock = createMockCollection('rest_mock_workmodes_v1', workModesSeed, 'workModeId')

/** Серверна валідація (дублює фронтенд, як це робитиме бекенд). 409 — дублікат коду, 400 — решта. */
function assertValidWorkMode(dto, exceptId = null) {
  const others = workModesListFromJson(workModesMock.list())
  // Валідуємо сирий DTO (без адаптера, який підставляє значення за замовчуванням)
  const { isValid, errors } = validateWorkMode({ ...dto, id: exceptId }, others)
  if (isValid) return
  if (errors.modeCode === 'Режим з таким кодом уже існує') throw httpError(409, errors.modeCode)
  throw httpError(400, Object.values(errors)[0])
}

/** Імітує serial-ключі shiftintervals: новим змінам видає id, усім — workModeId батьківського режиму. */
function withShiftIds(dto, workModeId) {
  let maxId = workModesMock.list()
    .flatMap(m => m.shiftIntervals || [])
    .reduce((max, si) => Math.max(max, Number(si.shiftIntervalId) || 0), 0)
  return {
    ...dto,
    workModeId,
    shiftIntervals: (dto.shiftIntervals || []).map(si => ({
      ...si,
      workModeId,
      shiftIntervalId: si.shiftIntervalId || ++maxId
    }))
  }
}

/**
 * REST API для режимів роботи (`/api/work-modes`).
 * Читати можуть усі ролі; створювати, змінювати й видаляти — лише з правом `workmodes.manage`.
 */
export async function fetchWorkModesApi() {
  const res = await httpClient.get('/work-modes', {
    mockHandler: () => ({ data: workModesMock.list(), status: 200 })
  })
  return workModesListFromJson(res.data)
}

export async function createWorkModeApi(modeObj) {
  const payload = workModeToJson(modeObj)
  const res = await httpClient.post('/work-modes', payload, {
    mockHandler: () => {
      assertMockPermission(PERMISSIONS.WORK_MODES_MANAGE)
      assertValidWorkMode(payload)
      const created = workModesMock.create({ ...payload, workModeId: null })
      const saved = workModesMock.update(created.workModeId, withShiftIds(created, created.workModeId))
      return { data: saved, status: 201 }
    }
  })
  return workModeFromJson(res.data)
}

export async function updateWorkModeApi(workModeId, modeObj) {
  const payload = workModeToJson(modeObj)
  const res = await httpClient.put(`/work-modes/${workModeId}`, payload, {
    mockHandler: () => {
      assertMockPermission(PERMISSIONS.WORK_MODES_MANAGE)
      workModesMock.getById(workModeId) // 404, якщо режиму немає
      assertValidWorkMode(payload, workModeId)
      const saved = workModesMock.update(workModeId, withShiftIds(payload, Number(workModeId)))
      return { data: saved, status: 200 }
    }
  })
  return workModeFromJson(res.data)
}

export async function deleteWorkModeApi(workModeId) {
  await httpClient.delete(`/work-modes/${workModeId}`, {
    mockHandler: () => {
      assertMockPermission(PERMISSIONS.WORK_MODES_MANAGE)
      return { data: workModesMock.remove(workModeId), status: 200 }
    }
  })
  return workModeId
}
