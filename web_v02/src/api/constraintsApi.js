import constraintsSeed from './mockData/globalConstraints.json'
import { httpClient, createMockCollection } from './httpClient.js'
import { constraintFromJson, constraintToJson, constraintsListFromJson } from './adapters/constraintAdapter.js'

const constraintsMock = createMockCollection('rest_mock_constraints_v1', constraintsSeed, 'constraintCode')

/**
 * REST API для глобальних констант системи (`/api/constraints`)
 */
export async function fetchConstraintsApi() {
  const res = await httpClient.get('/constraints', {
    mockHandler: () => ({ data: constraintsMock.list(), status: 200 })
  })
  return constraintsListFromJson(res.data)
}

export async function updateConstraintApi(constraintCode, constraintObj) {
  const payload = constraintToJson(constraintObj)
  const res = await httpClient.put(`/constraints/${constraintCode}`, payload, {
    mockHandler: () => ({ data: constraintsMock.update(constraintCode, payload), status: 200 })
  })
  return constraintFromJson(res.data)
}

export async function createConstraintApi(constraintObj) {
  const payload = constraintToJson(constraintObj)
  const res = await httpClient.post('/constraints', payload, {
    mockHandler: () => ({ data: constraintsMock.create(payload), status: 201 })
  })
  return constraintFromJson(res.data)
}

export async function deleteConstraintApi(constraintCode) {
  await httpClient.delete(`/constraints/${constraintCode}`, {
    mockHandler: () => ({ data: constraintsMock.remove(constraintCode), status: 200 })
  })
  return constraintCode
}
