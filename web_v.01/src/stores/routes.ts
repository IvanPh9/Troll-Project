import { defineStore } from 'pinia'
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
  disabledIds?: string[]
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
  selectedWorkMode?: number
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

export const useRoutesStore = defineStore('routes', () => {
  const routes = ref<RouteItem[]>([])
  const isLoading = ref(false)

  // Синхронна початкова гідратація через ER JSON адаптер
  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_routes_v2') : null
      const source = raw ? JSON.parse(raw) : routesSeed
      routes.value = routesListFromJson(Array.isArray(source) && source.length > 0 ? source : routesSeed)
    } catch {
      routes.value = routesListFromJson(routesSeed)
    }
  }

  hydrateInitial()

  async function fetchRoutes() {
    isLoading.value = true
    try {
      routes.value = await fetchRoutesApi()
      return routes.value
    } finally {
      isLoading.value = false
    }
  }

  async function resetRoutes() {
    isLoading.value = true
    try {
      routes.value = await resetRoutesApi()
      return routes.value
    } finally {
      isLoading.value = false
    }
  }

  async function deleteRoute(id: number) {
    routes.value = routes.value.filter(r => r.id !== id)
    await deleteRouteApi(id)
  }

  async function addRoute(newRoute: RouteItem) {
    const stopsStore = useStopsStore()
    routes.value.push(newRoute)
    const saved = await createRouteApi(newRoute, stopsStore.stopsList)
    const idx = routes.value.findIndex(r => r.id === newRoute.id || r.id === saved.id)
    if (idx !== -1) {
      routes.value[idx] = saved
    }
    return saved
  }

  async function updateRoute(id: number, updated: Partial<RouteItem>) {
    const stopsStore = useStopsStore()
    const idx = routes.value.findIndex(r => r.id === id)
    if (idx === -1) return null

    const merged: RouteItem = { ...routes.value[idx], ...updated, id }
    routes.value[idx] = merged
    const saved = await updateRouteApi(id, merged, stopsStore.stopsList)
    const currentIdx = routes.value.findIndex(r => r.id === id)
    if (currentIdx !== -1) {
      routes.value[currentIdx] = saved
    }
    return saved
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
