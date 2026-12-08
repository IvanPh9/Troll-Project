import workModesSeed from './mockData/workModes.json'
import { httpClient, createMockCollection } from './httpClient.js'
import { workModeFromJson, workModeToJson, workModesListFromJson } from './adapters/workModeAdapter.js'

const workModesMock = createMockCollection('rest_mock_workmodes_v1', workModesSeed, 'workModeId')

/**
 * REST API для режимів роботи (`/api/work-modes`)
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
    mockHandler: () => ({ data: workModesMock.create(payload), status: 201 })
  })
  return workModeFromJson(res.data)
}

export async function updateWorkModeApi(workModeId, modeObj) {
  const payload = workModeToJson(modeObj)
  const res = await httpClient.put(`/work-modes/${workModeId}`, payload, {
    mockHandler: () => ({ data: workModesMock.update(workModeId, payload), status: 200 })
  })
  return workModeFromJson(res.data)
}

export async function deleteWorkModeApi(workModeId) {
  await httpClient.delete(`/work-modes/${workModeId}`, {
    mockHandler: () => ({ data: workModesMock.remove(workModeId), status: 200 })
  })
  return workModeId
}
