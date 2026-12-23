import { defineStore, acceptHMRUpdate } from 'pinia'
import { ref } from 'vue'
// @ts-ignore
import routesSeed from '../api/mockData/routes.json'
// @ts-ignore
import { routesListFromJson } from '../api/adapters/routeAdapter.js'
// @ts-ignore
import {
  fetchRoutesApi,
  createRouteApi,
  updateRouteApi,
  deleteRouteApi,
  resetRoutesApi
} from '../api/routesApi.js'
import { useStopsStore } from './stops.js'

export interface RoutePeriodTime {
  period: string       // наприклад "07:00 - 08:00"
  travelTime: number   // хв
  interval?: string    // наприклад "14"
  intervalMax?: string // наприклад "18"
  segmentsData?: Record<string, { travelTime: number; interval: string; intervalMax: string }>
  nodeWaits?: Record<string, { waitMin: number; waitMax: number }>
  disabledIds?: string[]
  allowedDepotNodeIds?: string[]
}

export interface RouteItem {
  id: number
  number: string
  routeNumberRaw?: string
  routeLetterRaw?: string
  transportType?: 'trolleybus' | 'bus'
  name: string
  status: 'Активний' | 'Неактивний' | 'В розробці'
  pointsCount: number
  color: string        // колір бейджа
  length?: string      // середній/базовий час
  periodTimes: RoutePeriodTime[] // час обороту за періодами доби
  isSeparateSchedules?: boolean
  intervalPeriods?: any[]
  travelPeriods?: any[]
  selectedWorkMode?: number
  workModeCounts?: Record<number, number>
  timeStart?: number
  timeEnd?: number
  depotTravelTimes?: Array<{
    depotTravelTimeId?: number
    depotStopId: number
    controlPointId: number
    dayPeriodId?: number
    travelTimeMinutes: number
  }>
  graph?: any
}

const UI_META_STORAGE_KEY = 'rest_route_ui_meta_v2'

function readUiMetaMap(): Record<string, any> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(UI_META_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeUiMetaMap(map: Record<string, any>) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(UI_META_STORAGE_KEY, JSON.stringify(map))
  } catch {}
}

function saveUiMetaForRoute(route: Partial<RouteItem> & { id: number }) {
  if (!route?.id) return
  const map = readUiMetaMap()
  map[String(route.id)] = {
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
  writeUiMetaMap(map)
}

function deleteUiMetaForRoute(id: number) {
  const map = readUiMetaMap()
  if (Object.prototype.hasOwnProperty.call(map, String(id))) {
    delete map[String(id)]
    writeUiMetaMap(map)
  }
}

function getDefaultRoute3UiExtras(route: RouteItem) {
  if (String(route.number) !== '3') return null
  return {
    workModeCounts: { 1: 2, 2: 1, 3: 3 },
    selectedWorkMode: 1,
    eveningWaitsByCpId: {
      '301': { waitMin: 0, waitMax: 0 },
      '303': { waitMin: 4, waitMax: 7 },
      '308': { waitMin: 4, waitMax: 7 }
    }
  }
}

function applyUiMetaToRoute(route: RouteItem): RouteItem {
  if (!route) return route
  const map = readUiMetaMap()
  const meta = map[String(route.id)]

  const next: RouteItem = { ...route }

  if (meta) {
    if (meta.selectedWorkMode !== undefined) next.selectedWorkMode = meta.selectedWorkMode
    if (meta.workModeCounts) next.workModeCounts = meta.workModeCounts
    if (Array.isArray(meta.periodTimesMeta) && Array.isArray(next.periodTimes)) {
      next.periodTimes = next.periodTimes.map((pt, idx) => {
        const ptMeta = meta.periodTimesMeta.find((m: any) => m.period === pt.period) || meta.periodTimesMeta[idx]
        if (!ptMeta) return pt
        return {
          ...pt,
          ...(ptMeta.nodeWaits ? { nodeWaits: ptMeta.nodeWaits } : {}),
          ...(Array.isArray(ptMeta.allowedDepotNodeIds) ? { allowedDepotNodeIds: ptMeta.allowedDepotNodeIds } : {})
        }
      })
    }
    return next
  }

  // Початкові налаштування для Маршруту №3 (роздільні вечірні відстої 4(4÷7) на 18:30 - 23:00 і випуски)
  const r3Defaults = getDefaultRoute3UiExtras(next)
  if (r3Defaults) {
    next.workModeCounts = next.workModeCounts || r3Defaults.workModeCounts
    next.selectedWorkMode = next.selectedWorkMode ?? r3Defaults.selectedWorkMode
    if (Array.isArray(next.periodTimes)) {
      next.periodTimes = next.periodTimes.map(pt => {
        if (String(pt.period).startsWith('18:30')) {
          return {
            ...pt,
            travelTime: 104,
            nodeWaits: { ...(pt.nodeWaits || {}), ...r3Defaults.eveningWaitsByCpId }
          }
        }
        return pt
      })
    }
  }

  return next
}

function applyUiMetaToList(list: RouteItem[]): RouteItem[] {
  return (list || []).map(applyUiMetaToRoute)
}

export const useRoutesStore = defineStore('routes', () => {
  const routes = ref<RouteItem[]>([])
  const isLoading = ref(false)

  // Синхронна початкова гідратація через ER JSON адаптер + UI-мета табличного вигляду
  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_routes_v2') : null
      const source = raw ? JSON.parse(raw) : routesSeed
      const adapted = routesListFromJson(Array.isArray(source) && source.length > 0 ? source : routesSeed)
      routes.value = applyUiMetaToList(adapted)
    } catch {
      routes.value = applyUiMetaToList(routesListFromJson(routesSeed))
    }
  }

  hydrateInitial()

  async function fetchRoutes() {
    isLoading.value = true
    try {
      const loaded = await fetchRoutesApi()
      routes.value = applyUiMetaToList(loaded)
      return routes.value
    } finally {
      isLoading.value = false
    }
  }

  async function resetRoutes() {
    isLoading.value = true
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(UI_META_STORAGE_KEY)
      }
      const loaded = await resetRoutesApi()
      routes.value = applyUiMetaToList(loaded)
      return routes.value
    } finally {
      isLoading.value = false
    }
  }

  async function deleteRoute(id: number) {
    routes.value = routes.value.filter(r => r.id !== id)
    deleteUiMetaForRoute(id)
    await deleteRouteApi(id)
  }

  async function addRoute(newRoute: RouteItem) {
    const stopsStore = useStopsStore()
    routes.value.push(newRoute)
    const saved = await createRouteApi(newRoute, stopsStore.stopsList)
    const resultId = saved?.id || newRoute.id
    saveUiMetaForRoute({ ...newRoute, id: resultId })
    const enriched = applyUiMetaToRoute({ ...saved, id: resultId })
    const idx = routes.value.findIndex(r => r.id === newRoute.id || r.id === resultId)
    if (idx !== -1) {
      routes.value[idx] = enriched
    }
    return enriched
  }

  async function updateRoute(id: number, updated: Partial<RouteItem>) {
    const stopsStore = useStopsStore()
    const idx = routes.value.findIndex(r => r.id === id)
    if (idx === -1) return null

    const merged: RouteItem = { ...routes.value[idx], ...updated, id }
    routes.value[idx] = merged
    saveUiMetaForRoute(merged)
    const saved = await updateRouteApi(id, merged, stopsStore.stopsList)
    const enriched = applyUiMetaToRoute(saved)
    const currentIdx = routes.value.findIndex(r => r.id === id)
    if (currentIdx !== -1) {
      routes.value[currentIdx] = enriched
    }
    return enriched
  }

  fetchRoutes().catch(() => {})

  return {
    routes,
    isLoading,
    fetchRoutes,
    resetRoutes,
    deleteRoute,
    addRoute,
    updateRoute
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useRoutesStore, import.meta.hot))
}
