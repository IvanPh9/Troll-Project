import { defineStore } from 'pinia'
import { ref } from 'vue'
import { Stop } from '../models/stop.js'
import stopsSeed from '../api/mockData/stops.json'
import { stopsListFromJson } from '../api/adapters/stopAdapter.js'
import {
  fetchStopsApi,
  createStopApi,
  updateStopApi,
  deleteStopApi,
  resetStopsApi
} from '../api/stopsApi.js'

export const useStopsStore = defineStore('stops', () => {
  const stopsList = ref([])
  const isAddStopModalOpen = ref(false)
  const isDeleteMode = ref(false)
  const isLoading = ref(false)

  // Синхронна початкова гідратація з JSON-сховища REST-заглушки (щоб UI не мерехтів до першого тіку)
  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_stops_v1') : null
      const source = raw ? JSON.parse(raw) : stopsSeed
      stopsList.value = stopsListFromJson(Array.isArray(source) && source.length > 0 ? source : stopsSeed)
    } catch {
      stopsList.value = stopsListFromJson(stopsSeed)
    }
  }

  hydrateInitial()

  async function fetchStops() {
    isLoading.value = true
    try {
      stopsList.value = await fetchStopsApi()
      return stopsList.value
    } finally {
      isLoading.value = false
    }
  }

  async function loadDefaultStops() {
    isLoading.value = true
    try {
      stopsList.value = await resetStopsApi()
      return stopsList.value
    } finally {
      isLoading.value = false
    }
  }

  function toStopInstance(stop) {
    return stop instanceof Stop
      ? stop
      : new Stop(
          stop.stopId,
          stop.name,
          stop.type,
          stop.directionCode,
          stop.directionComment,
          stop.latitude,
          stop.longitude,
          stop.platformsCount,
          stop.depotTravelTimes
        )
  }

  async function addStop(stop) {
    const stopInstance = toStopInstance(stop)
    const { isValid, errors } = stopInstance.validate()
    if (!isValid) {
      throw new Error(JSON.stringify(errors))
    }

    const created = await createStopApi(stopInstance)
    const existingIdx = stopsList.value.findIndex(s => s.stopId === created.stopId)
    if (existingIdx === -1) {
      stopsList.value.push(created)
    } else {
      stopsList.value[existingIdx] = created
    }
    return created
  }

  async function updateStop(id, updatedStop) {
    const stopInstance = toStopInstance({ ...updatedStop, stopId: id })
    const { isValid, errors } = stopInstance.validate()
    if (!isValid) {
      throw new Error(JSON.stringify(errors))
    }

    const index = stopsList.value.findIndex(s => s.stopId === id)
    if (index !== -1) {
      stopsList.value[index] = stopInstance
    }
    const saved = await updateStopApi(id, stopInstance)
    if (index !== -1) {
      stopsList.value[index] = saved
    }
    return saved
  }

  async function deleteStop(id) {
    stopsList.value = stopsList.value.filter(s => s.stopId !== id)
    await deleteStopApi(id)
  }

  // Фонова синхронізація при ініціалізації стору
  fetchStops().catch(() => {})

  return {
    stopsList,
    isAddStopModalOpen,
    isDeleteMode,
    isLoading,
    fetchStops,
    addStop,
    updateStop,
    deleteStop,
    loadDefaultStops
  }
})
