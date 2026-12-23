import vehiclesSeed from './mockData/vehicles.json'
import { httpClient, createMockCollection, migrateLegacyCollection } from './httpClient.js'
import { vehicleFromJson, vehicleToJson, vehiclesListFromJson } from './adapters/vehicleAdapter.js'

const vehiclesStorageKey = 'rest_mock_vehicles_v1'
const legacyVehiclesStorageKey = 'vehicles-storage'

migrateLegacyCollection(vehiclesStorageKey, legacyVehiclesStorageKey, items =>
  items.length >= 10 && items[0] && Object.hasOwn(items[0], 'type')
    ? items.map(vehicleToJson)
    : []
)

const vehiclesMock = createMockCollection(vehiclesStorageKey, vehiclesSeed, 'vehicleId')

/**
 * REST API для роботи з транспортними засобами (`/api/vehicles`)
 */
export async function fetchVehiclesApi() {
  const res = await httpClient.get('/vehicles', {
    mockHandler: () => ({ data: vehiclesMock.list(), status: 200 })
  })
  return vehiclesListFromJson(res.data)
}

export async function fetchVehicleByIdApi(vehicleId) {
  const res = await httpClient.get(`/vehicles/${vehicleId}`, {
    mockHandler: () => ({ data: vehiclesMock.getById(vehicleId), status: 200 })
  })
  return vehicleFromJson(res.data)
}

export async function createVehicleApi(vehicleObj) {
  const payload = vehicleToJson(vehicleObj)
  const res = await httpClient.post('/vehicles', payload, {
    mockHandler: () => ({ data: vehiclesMock.create(payload), status: 201 })
  })
  return vehicleFromJson(res.data)
}

export async function updateVehicleApi(vehicleId, vehicleObj) {
  const payload = vehicleToJson(vehicleObj)
  const res = await httpClient.put(`/vehicles/${vehicleId}`, payload, {
    mockHandler: () => ({ data: vehiclesMock.update(vehicleId, payload), status: 200 })
  })
  return vehicleFromJson(res.data)
}

export async function deleteVehicleApi(vehicleId) {
  await httpClient.delete(`/vehicles/${vehicleId}`, {
    mockHandler: () => ({ data: vehiclesMock.remove(vehicleId), status: 200 })
  })
  return vehicleId
}

export async function resetVehiclesApi() {
  const res = await httpClient.post('/vehicles/reset', {}, {
    mockHandler: () => ({ data: vehiclesMock.reset(), status: 200 })
  })
  return vehiclesListFromJson(res.data)
}
