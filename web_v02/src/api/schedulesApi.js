import schedulesDraftSeed from './mockData/schedulesDraft.json'
import { httpClient, createMockCollection } from './httpClient.js'
import {
  routeAssignmentFromJson,
  routeAssignmentToJson,
  driverScheduleFromJson,
  driverScheduleToJson
} from './adapters/scheduleAdapter.js'

const assignmentsMock = createMockCollection(
  'rest_mock_route_assignments_v1',
  schedulesDraftSeed.routeAssignments,
  'routeAssignmentId'
)

const schedulesMock = createMockCollection(
  'rest_mock_driver_schedules_v1',
  schedulesDraftSeed.driverSchedules.map(s => ({
    ...s,
    lunches: schedulesDraftSeed.driverLunches.filter(l => l.scheduleId === s.scheduleId),
    stopTimetables: schedulesDraftSeed.stopTimetables.filter(t => t.scheduleId === s.scheduleId)
  })),
  'scheduleId'
)

/**
 * Чернетковий REST API для модуля розрахунку та перегляду розкладів
 * (`/api/route-assignments`, `/api/schedules`) згідно з ER-діаграмою.
 */
export async function fetchRouteAssignmentsApi() {
  const res = await httpClient.get('/route-assignments', {
    mockHandler: () => ({ data: assignmentsMock.list(), status: 200 })
  })
  return (res.data || []).map(routeAssignmentFromJson)
}

export async function createRouteAssignmentApi(obj) {
  const payload = routeAssignmentToJson(obj)
  const res = await httpClient.post('/route-assignments', payload, {
    mockHandler: () => ({ data: assignmentsMock.create(payload), status: 201 })
  })
  return routeAssignmentFromJson(res.data)
}

export async function deleteRouteAssignmentApi(id) {
  await httpClient.delete(`/route-assignments/${id}`, {
    mockHandler: () => ({ data: assignmentsMock.remove(id), status: 200 })
  })
  return id
}

export async function fetchDriverSchedulesApi() {
  const res = await httpClient.get('/schedules', {
    mockHandler: () => ({ data: schedulesMock.list(), status: 200 })
  })
  return (res.data || []).map(driverScheduleFromJson)
}

export async function createDriverScheduleApi(obj) {
  const payload = driverScheduleToJson(obj)
  const res = await httpClient.post('/schedules', payload, {
    mockHandler: () => ({ data: schedulesMock.create(payload), status: 201 })
  })
  return driverScheduleFromJson(res.data)
}

export async function updateDriverScheduleApi(scheduleId, obj) {
  const payload = driverScheduleToJson(obj)
  const res = await httpClient.put(`/schedules/${scheduleId}`, payload, {
    mockHandler: () => ({ data: schedulesMock.update(scheduleId, payload), status: 200 })
  })
  return driverScheduleFromJson(res.data)
}

export async function deleteDriverScheduleApi(scheduleId) {
  await httpClient.delete(`/schedules/${scheduleId}`, {
    mockHandler: () => ({ data: schedulesMock.remove(scheduleId), status: 200 })
  })
  return scheduleId
}
