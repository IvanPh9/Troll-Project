import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { Driver, ActiveDriver } from '../models/driver.js'
import driversSeed from '../api/mockData/drivers.json'
import { driversListFromJson } from '../api/adapters/driverAdapter.js'
import {
  fetchDriversApi,
  createDriverApi,
  updateDriverApi,
  deleteDriverApi,
  resetDriversApi
} from '../api/driversApi.js'

export const useDriversStore = defineStore('drivers', () => {
  const driversList = ref([])
  const isDeleteMode = ref(false)
  const isAssignRouteMode = ref(false)
  const isAddDriverModalOpen = ref(false)
  const isLoading = ref(false)

  function hydrateInitial() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('rest_mock_drivers_v1') : null
      const source = raw ? JSON.parse(raw) : driversSeed
      driversList.value = driversListFromJson(Array.isArray(source) && source.length > 0 ? source : driversSeed)
    } catch {
      driversList.value = driversListFromJson(driversSeed)
    }
  }

  hydrateInitial()

  async function fetchDrivers() {
    isLoading.value = true
    try {
      driversList.value = await fetchDriversApi()
      return driversList.value
    } finally {
      isLoading.value = false
    }
  }

  async function loadDrivers() {
    isLoading.value = true
    try {
      driversList.value = await resetDriversApi()
      return driversList.value
    } finally {
      isLoading.value = false
    }
  }

  function toDriverInstance(driver) {
    if (driver instanceof Driver) return driver
    if (driver.isActive) {
      return new ActiveDriver(
        driver.id,
        driver.name,
        driver.surname,
        driver.phone,
        driver.email,
        driver.working_hours,
        driver.currentRoute
      )
    }
    return new Driver(
      driver.id,
      driver.name,
      driver.surname,
      driver.phone,
      driver.email,
      driver.working_hours
    )
  }

  async function addDriver(driver) {
    const driverInstance = toDriverInstance(driver)
    const { isValid, errors } = driverInstance.validate()
    if (!isValid) {
      throw new Error(JSON.stringify(errors))
    }

    const created = await createDriverApi(driverInstance)
    driversList.value.push(created)
    return created
  }

  async function updateDriver(id, updatedDriver) {
    const driverInstance = toDriverInstance({ ...updatedDriver, id })
    const { isValid, errors } = driverInstance.validate()
    if (!isValid) {
      throw new Error(JSON.stringify(errors))
    }

    const index = driversList.value.findIndex(d => d.id === id)
    if (index !== -1) {
      driversList.value[index] = driverInstance
    }
    const saved = await updateDriverApi(id, driverInstance)
    if (index !== -1) {
      driversList.value[index] = saved
    }
    return saved
  }

  async function deleteDriver(id) {
    driversList.value = driversList.value.filter(d => d.id !== id)
    await deleteDriverApi(id)
  }

  const getDriverById = computed(() => {
    return (id) => driversList.value.find(driver => driver.id === id)
  })

  const activeDrivers = computed(() => {
    return driversList.value.filter(driver => driver instanceof ActiveDriver)
  })

  async function activateDriver(id, routeName) {
    const index = driversList.value.findIndex(d => d.id === id)
    if (index !== -1) {
      const oldDriver = driversList.value[index]
      const nextDriver = new ActiveDriver(
        oldDriver.id,
        oldDriver.name,
        oldDriver.surname,
        oldDriver.phone,
        oldDriver.email,
        oldDriver.working_hours,
        routeName
      )
      driversList.value[index] = nextDriver
      await updateDriverApi(id, nextDriver)
    }
  }

  async function deactivateDriver(id) {
    const index = driversList.value.findIndex(d => d.id === id)
    if (index !== -1) {
      const oldDriver = driversList.value[index]
      const nextDriver = new Driver(
        oldDriver.id,
        oldDriver.name,
        oldDriver.surname,
        oldDriver.phone,
        oldDriver.email,
        oldDriver.working_hours
      )
      driversList.value[index] = nextDriver
      await updateDriverApi(id, nextDriver)
    }
  }

  fetchDrivers().catch(() => {})

  return {
    driversList,
    activeDrivers,
    isLoading,
    fetchDrivers,
    activateDriver,
    deactivateDriver,
    getDriverById,
    loadDrivers,
    addDriver,
    updateDriver,
    deleteDriver,
    isDeleteMode,
    isAssignRouteMode,
    isAddDriverModalOpen
  }
})
