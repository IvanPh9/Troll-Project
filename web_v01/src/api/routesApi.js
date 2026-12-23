import routesSeed from './mockData/routes.json'
import stopsSeed from './mockData/stops.json'
import { httpClient, createMockCollection, migrateLegacyCollection } from './httpClient.js'
import { routeFromJson, routeToJson, routesListFromJson } from './adapters/routeAdapter.js'

const routesStorageKey = 'rest_mock_routes_v2'
const legacyRoutesStorageKey = 'routes-storage-v4'
const legacyStopsStorageKey = 'stops-storage'
const routeUiMetaStorageKey = 'rest_route_ui_meta_v2'

function readRouteUiMetaMap() {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(routeUiMetaStorageKey)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeRouteUiMetaMap(map) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(routeUiMetaStorageKey, JSON.stringify(map))
  } catch {}
}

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

  const migrated = items.map(route => routeToJson(route, stopsCatalog)).filter(Boolean)
  const uiMeta = readRouteUiMetaMap()
  items.forEach((route, idx) => {
    const dto = migrated[idx]
    if (!dto?.routeId) return
    uiMeta[String(dto.routeId)] = {
      selectedWorkMode: route.selectedWorkMode ?? 1,
      workModeCounts: route.workModeCounts || undefined,
      periodTimesMeta: Array.isArray(route.periodTimes)
        ? route.periodTimes.map(p => ({
            period: p.period,
            nodeWaits: p.nodeWaits,
            allowedDepotNodeIds: p.allowedDepotNodeIds
          }))
        : undefined
    }
  })
  writeRouteUiMetaMap(uiMeta)

  const existingIds = new Set(migrated.map(r => String(r.routeId)))
  const existingNumbers = new Set(migrated.map(r => String(r.routeNumber)))
  routesSeed.forEach(seed => {
    if (!existingIds.has(String(seed.routeId)) && !existingNumbers.has(String(seed.routeNumber))) {
      migrated.push(JSON.parse(JSON.stringify(seed)))
    }
  })
  return migrated
})

const routesMock = createMockCollection(routesStorageKey, routesSeed, 'routeId')

function ensureExtraRoutesSeeded() {
  if (typeof localStorage === 'undefined') return
  if (!localStorage.getItem('rest_route3_seeded_v1')) {
    try {
      const currentList = routesMock.list()
      const seedRoute3 = routesSeed.find(r => String(r.routeNumber) === '3')
      if (seedRoute3 && !currentList.some(r => String(r.routeNumber) === '3')) {
        routesMock.create(seedRoute3)
      }
      localStorage.setItem('rest_route3_seeded_v1', '1')
    } catch {}
  }

  if (!localStorage.getItem('rest_route_1t_test_seeded_v2')) {
    try {
      const currentList = routesMock.list()
      const seedTestRoute = routesSeed.find(r => Number(r.routeId) === 8)
      if (seedTestRoute && !currentList.some(r => r?.name === seedTestRoute.name)) {
        routesMock.create(seedTestRoute)
      }
      localStorage.setItem('rest_route_1t_test_seeded_v2', '1')
    } catch {}
  }
}

ensureExtraRoutesSeeded()

/**
 * REST API для цілісних маршрутів (`/api/routes`)
 * За контрактом сервер завжди повертає та приймає цілісний агрегат маршруту (на базі ER-діаграми).
 */
export async function fetchRoutesApi() {
  ensureExtraRoutesSeeded()
  const res = await httpClient.get('/routes', {
    mockHandler: () => ({ data: routesMock.list(), status: 200 })
  })
  return routesListFromJson(res.data)
}

export async function fetchRouteByIdApi(routeId) {
  ensureExtraRoutesSeeded()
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
