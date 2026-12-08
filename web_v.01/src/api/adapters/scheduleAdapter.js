/**
 * Чернетковий адаптер для сутностей розкладу руху (ER-діаграма):
 * - routeassignments
 * - recommendedleavetime
 * - driverschedules
 * - driverlunches
 * - stoptimetable
 */

export function routeAssignmentFromJson(dto) {
  if (!dto) return null
  return {
    routeAssignmentId: Number(dto.routeAssignmentId ?? dto.routeassignmentid ?? 0),
    routeId: Number(dto.routeId ?? dto.routeid ?? 0),
    workModeId: Number(dto.workModeId ?? dto.workmodeid ?? 1),
    releaseCount: Number(dto.releaseCount ?? dto.releasecount ?? 1)
  }
}

export function routeAssignmentToJson(obj) {
  if (!obj) return null
  return {
    routeAssignmentId: obj.routeAssignmentId ? Number(obj.routeAssignmentId) : null,
    routeId: Number(obj.routeId),
    workModeId: Number(obj.workModeId),
    releaseCount: Number(obj.releaseCount)
  }
}

export function driverScheduleFromJson(dto) {
  if (!dto) return null
  return {
    scheduleId: Number(dto.scheduleId ?? dto.scheduleid ?? 0),
    routeAssignmentId: Number(dto.routeAssignmentId ?? dto.routeassignmentid ?? 0),
    releaseNumber: Number(dto.releaseNumber ?? dto.releasenumber ?? 1),
    driverId: Number(dto.driverId ?? dto.driverid ?? 0),
    vehicleId: Number(dto.vehicleId ?? dto.vehicleid ?? 0),
    shiftNumber: Number(dto.shiftNumber ?? dto.shiftnumber ?? 1),
    workStartTime: dto.workStartTime ?? dto.workstarttime ?? '05:00',
    workEndTime: dto.workEndTime ?? dto.workendtime ?? '14:00',
    lunches: Array.isArray(dto.lunches) ? dto.lunches.map(driverLunchFromJson) : [],
    stopTimetables: Array.isArray(dto.stopTimetables) ? dto.stopTimetables.map(stopTimetableFromJson) : []
  }
}

export function driverScheduleToJson(obj) {
  if (!obj) return null
  return {
    scheduleId: obj.scheduleId ? Number(obj.scheduleId) : null,
    routeAssignmentId: Number(obj.routeAssignmentId),
    releaseNumber: Number(obj.releaseNumber),
    driverId: Number(obj.driverId),
    vehicleId: Number(obj.vehicleId),
    shiftNumber: Number(obj.shiftNumber),
    workStartTime: String(obj.workStartTime),
    workEndTime: String(obj.workEndTime),
    lunches: Array.isArray(obj.lunches) ? obj.lunches.map(driverLunchToJson) : [],
    stopTimetables: Array.isArray(obj.stopTimetables) ? obj.stopTimetables.map(stopTimetableToJson) : []
  }
}

export function driverLunchFromJson(dto) {
  if (!dto) return null
  return {
    driverLunchId: Number(dto.driverLunchId ?? dto.driverlunchid ?? 0),
    scheduleId: Number(dto.scheduleId ?? dto.scheduleid ?? 0),
    lunchNumber: Number(dto.lunchNumber ?? dto.lunchnumber ?? 1),
    lunchStartTime: dto.lunchStartTime ?? dto.lunchstarttime ?? '11:00',
    lunchDuration: Number(dto.lunchDuration ?? dto.lunchduration ?? 45),
    lunchStopId: Number(dto.lunchStopId ?? dto.lunchstopid ?? 0)
  }
}

export function driverLunchToJson(obj) {
  if (!obj) return null
  return {
    driverLunchId: obj.driverLunchId ? Number(obj.driverLunchId) : null,
    scheduleId: Number(obj.scheduleId),
    lunchNumber: Number(obj.lunchNumber),
    lunchStartTime: String(obj.lunchStartTime),
    lunchDuration: Number(obj.lunchDuration),
    lunchStopId: Number(obj.lunchStopId)
  }
}

export function stopTimetableFromJson(dto) {
  if (!dto) return null
  return {
    stopTimetableId: Number(dto.stopTimetableId ?? dto.stoptimetableid ?? 0),
    scheduleId: Number(dto.scheduleId ?? dto.scheduleid ?? 0),
    stopId: Number(dto.stopId ?? dto.stopid ?? 0),
    departureTime: dto.departureTime ?? dto.departuretime ?? '06:00'
  }
}

export function stopTimetableToJson(obj) {
  if (!obj) return null
  return {
    stopTimetableId: obj.stopTimetableId ? Number(obj.stopTimetableId) : null,
    scheduleId: Number(obj.scheduleId),
    stopId: Number(obj.stopId),
    departureTime: String(obj.departureTime)
  }
}
