import stopsSeed from './mockData/stops.json'
import { httpClient, createMockCollection, migrateLegacyCollection } from './httpClient.js'
import { stopFromJson, stopToJson, stopsListFromJson } from './adapters/stopAdapter.js'

const stopsStorageKey = 'rest_mock_stops_v1'
const legacyStopsStorageKey = 'stops-storage'

migrateLegacyCollection(stopsStorageKey, legacyStopsStorageKey, items => {
  if (items.some(stop =>
    ['Майдан', 'Золоті', 'Контрактова'].some(name => stop.name?.includes(name))
  )) {
    return stopsSeed
  }

  const migratedStops = items.map(stopToJson)
  const existingStopIds = new Set(migratedStops.map(stop => String(stop.stopId)))
  return [
    ...migratedStops,
    ...stopsSeed.filter(stop => !existingStopIds.has(String(stop.stopId)))
  ]
})

const stopsMock = createMockCollection(stopsStorageKey, stopsSeed, 'stopId')

function ensureExtraStopsSeeded() {
  if (typeof localStorage === 'undefined' || localStorage.getItem('rest_test_stops_seeded_v1')) return
  try {
    const currentList = stopsMock.list()
    const existingIds = new Set(currentList.map(s => Number(s.stopId)))
    stopsSeed
      .filter(s => Number(s.stopId) >= 34 && !existingIds.has(Number(s.stopId)))
      .forEach(s => stopsMock.create(s))
    localStorage.setItem('rest_test_stops_seeded_v1', '1')
  } catch {}
}

ensureExtraStopsSeeded()

/**
 * REST API для роботи з зупинками (`/api/stops`)
 */
export async function fetchStopsApi() {
  ensureExtraStopsSeeded()
  const res = await httpClient.get('/stops', {
    mockHandler: () => ({ data: stopsMock.list(), status: 200 })
  })
  return stopsListFromJson(res.data)
}

export async function fetchStopByIdApi(stopId) {
  const res = await httpClient.get(`/stops/${stopId}`, {
    mockHandler: () => ({ data: stopsMock.getById(stopId), status: 200 })
  })
  return stopFromJson(res.data)
}

export async function createStopApi(stopObj) {
  const payload = stopToJson(stopObj)
  const res = await httpClient.post('/stops', payload, {
    mockHandler: () => ({ data: stopsMock.create(payload), status: 201 })
  })
  return stopFromJson(res.data)
}

export async function updateStopApi(stopId, stopObj) {
  const payload = stopToJson(stopObj)
  const res = await httpClient.put(`/stops/${stopId}`, payload, {
    mockHandler: () => ({ data: stopsMock.update(stopId, payload), status: 200 })
  })
  return stopFromJson(res.data)
}

export async function deleteStopApi(stopId) {
  await httpClient.delete(`/stops/${stopId}`, {
    mockHandler: () => ({ data: stopsMock.remove(stopId), status: 200 })
  })
  return stopId
}

export async function resetStopsApi() {
  const res = await httpClient.post('/stops/reset', {}, {
    mockHandler: () => ({ data: stopsMock.reset(), status: 200 })
  })
  return stopsListFromJson(res.data)
}
