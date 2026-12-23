import { defineStore } from 'pinia'
import { ref } from 'vue'
import workModesSeed from '../api/mockData/workModes.json'
import { workModesListFromJson } from '../api/adapters/workModeAdapter.js'
import {
  fetchWorkModesApi,
  createWorkModeApi,
  updateWorkModeApi,
  deleteWorkModeApi
} from '../api/workModesApi.js'
import { routeWorkModeCounts } from '../models/workMode.js'
import { useRoutesStore } from './routes'

export const useWorkModesStore = defineStore('workModes', () => {
  const workModes = ref([])
  const isLoading = ref(false)

  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_workmodes_v1') : null
      const source = raw ? JSON.parse(raw) : workModesSeed
      workModes.value = workModesListFromJson(Array.isArray(source) && source.length > 0 ? source : workModesSeed)
    } catch {
      workModes.value = workModesListFromJson(workModesSeed)
    }
  }

  hydrateInitial()

  async function fetchWorkModes() {
    isLoading.value = true
    try {
      workModes.value = await fetchWorkModesApi()
      return workModes.value
    } finally {
      isLoading.value = false
    }
  }

  async function addWorkMode(mode) {
    const created = await createWorkModeApi(mode)
    workModes.value.push(created)
    return created
  }

  async function updateWorkMode(id, mode) {
    const saved = await updateWorkModeApi(id, mode)
    const idx = workModes.value.findIndex(m => m.id === id)
    if (idx !== -1) workModes.value[idx] = saved
    return saved
  }

  // Спершу запит, потім локальна зміна: при 403/400 список лишається як був
  async function deleteWorkMode(id) {
    await deleteWorkModeApi(id)
    workModes.value = workModes.value.filter(m => m.id !== id)
  }

  /** Маршрути, у яких цей режим має хоча б один випуск. Такий режим видаляти не можна. */
  function findRoutesUsingWorkMode(id) {
    const routesStore = useRoutesStore()
    return routesStore.routes.filter(r => (routeWorkModeCounts(r, workModes.value)[id] || 0) > 0)
  }

  fetchWorkModes().catch(() => {})

  return {
    workModes,
    isLoading,
    fetchWorkModes,
    addWorkMode,
    updateWorkMode,
    deleteWorkMode,
    findRoutesUsingWorkMode
  }
})
