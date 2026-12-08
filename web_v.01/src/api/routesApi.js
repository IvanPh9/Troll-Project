import routesSeed from './mockData/routes.json'
import stopsSeed from './mockData/stops.json'
import { httpClient, createMockCollection, migrateLegacyCollection } from './httpClient.js'
import { routeFromJson, routeToJson, routesListFromJson } from './adapters/routeAdapter.js'

const routesStorageKey = 'rest_mock_routes_v2'
const legacyRoutesStorageKey = 'routes-storage-v4'
const legacyStopsStorageKey = 'stops-storage'

migrateLegacyCollection(routesStorageKey, legacyRoutesStorageKey, items => {
  if (!items.every(route => route?.graph?.nodes)) return []

  const rawStops = typeof localStorage !== 'undefined' ? localStorage.getItem(legacyStopsStorageKey) : null
  let stopsCatalog = stopsSeed
  if (rawStops) {
    try {
      const parsedStops = JSON.parse(rawStops)
      if (Array.isArray(parsedStops)) {
        stopsCatalog = parsedStops
      } else {
        console.warn(`Skipped legacy stop catalog for route migration: ${legacyStopsStorageKey}`)
      }
    } catch (error) {
      console.warn('Failed to parse legacy stop catalog for route migration:', error)
    }
  }
  return items.map(route => routeToJson(route, stopsCatalog))
})

const routesMock = createMockCollection(routesStorageKey, routesSeed, 'routeId')

/**
 * REST API для цілісних маршрутів (`/api/routes`)
 * За контрактом сервер завжди повертає та приймає цілісний агрегат маршруту (на базі ER-діаграми).
 */
export async function fetchRoutesApi() {
  const res = await httpClient.get('/routes', {
    mockHandler: () => ({ data: routesMock.list(), status: 200 })
  })
  return routesListFromJson(res.data)
}

export async function fetchRouteByIdApi(routeId) {
  const res = await httpClient.get(`/routes/${routeId}`, {
    mockHandler: () => ({ data: routesMock.getById(routeId), status: 200 })
  })
  return routeFromJson(res.data)
}

export async function createRouteApi(routeObj, stopsCatalog = []) {
  const payload = routeToJson(routeObj, stopsCatalog)
  const res = await httpClient.post('/routes', payload, {
    mockHandler: () => ({ data: routesMock.create(payload), status: 201 })
  })
  return routeFromJson(res.data)
}

export async function updateRouteApi(routeId, routeObj, stopsCatalog = []) {
  const payload = routeToJson(routeObj, stopsCatalog)
  const res = await httpClient.put(`/routes/${routeId}`, payload, {
    mockHandler: () => ({ data: routesMock.update(routeId, payload), status: 200 })
  })
  return routeFromJson(res.data)
}

export async function deleteRouteApi(routeId) {
  await httpClient.delete(`/routes/${routeId}`, {
    mockHandler: () => ({ data: routesMock.remove(routeId), status: 200 })
  })
  return routeId
}

export async function resetRoutesApi() {
  const res = await httpClient.post('/routes/reset', {}, {
    mockHandler: () => ({ data: routesMock.reset(), status: 200 })
  })
  return routesListFromJson(res.data)
}
