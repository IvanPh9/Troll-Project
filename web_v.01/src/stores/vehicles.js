import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import {
  Vehicle,
  ActiveVehicle,
  Bus,
  Trolleybus,
  ActiveBus,
  ActiveTrolleybus
} from '../models/vehicle.js'
import vehiclesSeed from '../api/mockData/vehicles.json'
import { vehiclesListFromJson } from '../api/adapters/vehicleAdapter.js'
import {
  fetchVehiclesApi,
  createVehicleApi,
  updateVehicleApi,
  deleteVehicleApi,
  resetVehiclesApi
} from '../api/vehiclesApi.js'

export const useVehiclesStore = defineStore('vehicles', () => {
  const vehiclesList = ref([])
  const isDeleteMode = ref(false)
  const isAssignRouteMode = ref(false)
  const isAddVehicleModalOpen = ref(false)
  const isLoading = ref(false)

  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_vehicles_v1') : null
      const source = raw ? JSON.parse(raw) : vehiclesSeed
      vehiclesList.value = vehiclesListFromJson(Array.isArray(source) && source.length > 0 ? source : vehiclesSeed)
    } catch {
      vehiclesList.value = vehiclesListFromJson(vehiclesSeed)
    }
  }

  hydrateInitial()

  async function fetchVehicles() {
    isLoading.value = true
    try {
      vehiclesList.value = await fetchVehiclesApi()
      return vehiclesList.value
    } finally {
      isLoading.value = false
    }
  }

  async function loadVehicles() {
    isLoading.value = true
    try {
      vehiclesList.value = await resetVehiclesApi()
      return vehiclesList.value
    } finally {
      isLoading.value = false
    }
  }

  function toVehicleInstance(vehicle) {
    if (vehicle instanceof Vehicle) return vehicle
    if (vehicle.isActive) {
      if (vehicle.type === 'trolleybus') {
        return new ActiveTrolleybus(
          vehicle.vehicleId,
          vehicle.boardNumber,
          vehicle.model,
          !!vehicle.hasBatteryAutonomous,
          vehicle.currentRoute
        )
      }
      return new ActiveBus(vehicle.vehicleId, vehicle.boardNumber, vehicle.model, vehicle.currentRoute)
    }
    if (vehicle.type === 'trolleybus') {
      return new Trolleybus(vehicle.vehicleId, vehicle.boardNumber, vehicle.model, !!vehicle.hasBatteryAutonomous)
    }
    return new Bus(vehicle.vehicleId, vehicle.boardNumber, vehicle.model)
  }

  async function addVehicle(vehicle) {
    const vehicleInstance = toVehicleInstance(vehicle)
    const { isValid, errors } = vehicleInstance.validate()
    if (!isValid) {
      throw new Error(JSON.stringify(errors))
    }

    const created = await createVehicleApi(vehicleInstance)
    vehiclesList.value.push(created)
    return created
  }

  async function updateVehicle(id, updatedVehicle) {
    const vehicleInstance = toVehicleInstance({ ...updatedVehicle, vehicleId: id })
    const { isValid, errors } = vehicleInstance.validate()
    if (!isValid) {
      throw new Error(JSON.stringify(errors))
    }

    const index = vehiclesList.value.findIndex(v => v.vehicleId === id)
    if (index !== -1) {
      vehiclesList.value[index] = vehicleInstance
    }
    const saved = await updateVehicleApi(id, vehicleInstance)
    if (index !== -1) {
      vehiclesList.value[index] = saved
    }
    return saved
  }

  async function deleteVehicle(id) {
    vehiclesList.value = vehiclesList.value.filter(v => v.vehicleId !== id)
    await deleteVehicleApi(id)
  }

  async function activateVehicle(id, routeName) {
    const index = vehiclesList.value.findIndex(v => v.vehicleId === id)
    if (index !== -1) {
      const oldVal = vehiclesList.value[index]
      const nextVal = oldVal.type === 'trolleybus'
        ? new ActiveTrolleybus(oldVal.vehicleId, oldVal.boardNumber, oldVal.model, !!oldVal.hasBatteryAutonomous, routeName)
        : new ActiveBus(oldVal.vehicleId, oldVal.boardNumber, oldVal.model, routeName)
      vehiclesList.value[index] = nextVal
      await updateVehicleApi(id, nextVal)
    }
  }

  async function deactivateVehicle(id) {
    const index = vehiclesList.value.findIndex(v => v.vehicleId === id)
    if (index !== -1) {
      const oldVal = vehiclesList.value[index]
      const nextVal = oldVal.type === 'trolleybus'
        ? new Trolleybus(oldVal.vehicleId, oldVal.boardNumber, oldVal.model, !!oldVal.hasBatteryAutonomous)
        : new Bus(oldVal.vehicleId, oldVal.boardNumber, oldVal.model)
      vehiclesList.value[index] = nextVal
      await updateVehicleApi(id, nextVal)
    }
  }

  const getVehicleById = computed(() => {
    return (id) => vehiclesList.value.find(v => v.vehicleId === id)
  })

  const activeVehicles = computed(() => {
    return vehiclesList.value.filter(v => v instanceof ActiveVehicle)
  })

  fetchVehicles().catch(() => {})

  return {
    vehiclesList,
    activeVehicles,
    isLoading,
    fetchVehicles,
    activateVehicle,
    deactivateVehicle,
    getVehicleById,
    loadVehicles,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    isDeleteMode,
    isAssignRouteMode,
    isAddVehicleModalOpen
  }
})
