import { defineStore } from 'pinia'
import { ref } from 'vue'
import schedulesDraftSeed from '../api/mockData/schedulesDraft.json'
import {
  routeAssignmentFromJson,
  driverScheduleFromJson
} from '../api/adapters/scheduleAdapter.js'
import {
  fetchRouteAssignmentsApi,
  createRouteAssignmentApi,
  deleteRouteAssignmentApi,
  fetchDriverSchedulesApi,
  createDriverScheduleApi,
  updateDriverScheduleApi,
  deleteDriverScheduleApi
} from '../api/schedulesApi.js'

/**
 * Чернетковий стор для модуля розрахунку та перегляду розкладів (ER-таблиці розкладу).
 */
export const useSchedulesStore = defineStore('schedules', () => {
  const routeAssignments = ref(
    (schedulesDraftSeed.routeAssignments || []).map(routeAssignmentFromJson)
  )
  const driverSchedules = ref(
    (schedulesDraftSeed.driverSchedules || []).map(s =>
      driverScheduleFromJson({
        ...s,
        lunches: (schedulesDraftSeed.driverLunches || []).filter(l => l.scheduleId === s.scheduleId),
        stopTimetables: (schedulesDraftSeed.stopTimetables || []).filter(t => t.scheduleId === s.scheduleId)
      })
    )
  )
  const isLoading = ref(false)

  async function fetchAll() {
    isLoading.value = true
    try {
      const [assignments, schedules] = await Promise.all([
        fetchRouteAssignmentsApi(),
        fetchDriverSchedulesApi()
      ])
      routeAssignments.value = assignments
      driverSchedules.value = schedules
    } finally {
      isLoading.value = false
    }
  }

  async function addAssignment(assignment) {
    const created = await createRouteAssignmentApi(assignment)
    routeAssignments.value.push(created)
    return created
  }

  async function deleteAssignment(id) {
    routeAssignments.value = routeAssignments.value.filter(a => a.routeAssignmentId !== id)
    await deleteRouteAssignmentApi(id)
  }

  async function addSchedule(schedule) {
    const created = await createDriverScheduleApi(schedule)
    driverSchedules.value.push(created)
    return created
  }

  async function updateSchedule(id, schedule) {
    const saved = await updateDriverScheduleApi(id, schedule)
    const idx = driverSchedules.value.findIndex(s => s.scheduleId === id)
    if (idx !== -1) driverSchedules.value[idx] = saved
    return saved
  }

  async function deleteSchedule(id) {
    driverSchedules.value = driverSchedules.value.filter(s => s.scheduleId !== id)
    await deleteDriverScheduleApi(id)
  }

  return {
    routeAssignments,
    driverSchedules,
    isLoading,
    fetchAll,
    addAssignment,
    deleteAssignment,
    addSchedule,
    updateSchedule,
    deleteSchedule
  }
})
