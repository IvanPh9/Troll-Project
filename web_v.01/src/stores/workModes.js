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

  async function deleteWorkMode(id) {
    workModes.value = workModes.value.filter(m => m.id !== id)
    await deleteWorkModeApi(id)
  }

  fetchWorkModes().catch(() => {})

  return {
    workModes,
    isLoading,
    fetchWorkModes,
    addWorkMode,
    updateWorkMode,
    deleteWorkMode
  }
})
