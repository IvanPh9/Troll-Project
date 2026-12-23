import driversSeed from './mockData/drivers.json'
import { httpClient, createMockCollection, migrateLegacyCollection } from './httpClient.js'
import { driverFromJson, driverToJson, driversListFromJson } from './adapters/driverAdapter.js'

const driversStorageKey = 'rest_mock_drivers_v1'
const legacyDriversStorageKey = 'drivers-storage'

migrateLegacyCollection(driversStorageKey, legacyDriversStorageKey, items =>
  items.length >= 10 ? items.map(driverToJson) : []
)

const driversMock = createMockCollection(driversStorageKey, driversSeed, 'driverId')

/**
 * REST API для роботи з водіями (`/api/drivers`)
 */
export async function fetchDriversApi() {
  const res = await httpClient.get('/drivers', {
    mockHandler: () => ({ data: driversMock.list(), status: 200 })
  })
  return driversListFromJson(res.data)
}

export async function fetchDriverByIdApi(driverId) {
  const res = await httpClient.get(`/drivers/${driverId}`, {
    mockHandler: () => ({ data: driversMock.getById(driverId), status: 200 })
  })
  return driverFromJson(res.data)
}

export async function createDriverApi(driverObj) {
  const payload = driverToJson(driverObj)
  const res = await httpClient.post('/drivers', payload, {
    mockHandler: () => ({ data: driversMock.create(payload), status: 201 })
  })
  return driverFromJson(res.data)
}

export async function updateDriverApi(driverId, driverObj) {
  const payload = driverToJson(driverObj)
  const res = await httpClient.put(`/drivers/${driverId}`, payload, {
    mockHandler: () => ({ data: driversMock.update(driverId, payload), status: 200 })
  })
  return driverFromJson(res.data)
}

export async function deleteDriverApi(driverId) {
  await httpClient.delete(`/drivers/${driverId}`, {
    mockHandler: () => ({ data: driversMock.remove(driverId), status: 200 })
  })
  return driverId
}

export async function resetDriversApi() {
  const res = await httpClient.post('/drivers/reset', {}, {
    mockHandler: () => ({ data: driversMock.reset(), status: 200 })
  })
  return driversListFromJson(res.data)
}
