/**
 * Адаптер для режимів роботи (`workmodes` + `shiftintervals` на ER-діаграмі).
 */

export function workModeFromJson(dto) {
  if (!dto) return null
  const id = Number(dto.workModeId ?? dto.workmodeid ?? dto.id)
  const modeCode = String(dto.modeCode ?? dto.modecode ?? dto.value ?? id)
  return {
    id,
    workModeId: id,
    modeCode,
    value: modeCode,
    name: dto.name || `Режим ${modeCode}`,
    description: dto.description || '',
    driversCount: Number(dto.driversCount ?? dto.driverscount ?? 1),
    isLunchRequired: Boolean(dto.isLunchRequired ?? dto.islunchrequired ?? true),
    lunchesCount: Number(dto.lunchesCount ?? dto.lunchescount ?? 1),
    minLunchDuration: Number(dto.minLunchDuration ?? dto.minlunchduration ?? 45),
    maxLunchDuration: Number(dto.maxLunchDuration ?? dto.maxlunchduration ?? 60),
    minBreakDuration: Number(dto.minBreakDuration ?? dto.minbreakduration ?? 3),
    shiftIntervals: Array.isArray(dto.shiftIntervals)
      ? dto.shiftIntervals.map(si => ({
          shiftIntervalId: Number(si.shiftIntervalId ?? si.shiftintervalid ?? 0),
          workModeId: Number(si.workModeId ?? si.workmodeid ?? id),
          shiftNumber: Number(si.shiftNumber ?? si.shiftnumber ?? 1),
          startTime: si.startTime ?? si.starttime ?? '05:00',
          endTime: si.endTime ?? si.endtime ?? '14:00'
        }))
      : []
  }
}

export function workModeToJson(mode) {
  if (!mode) return null
  const workModeId = Number(mode.workModeId ?? mode.id ?? 0) || null
  const modeCode = String(mode.modeCode ?? mode.value ?? workModeId ?? '')
  return {
    workModeId,
    modeCode,
    name: String(mode.name || '').trim(),
    description: String(mode.description || '').trim(),
    driversCount: Number(mode.driversCount ?? 1),
    isLunchRequired: Boolean(mode.isLunchRequired),
    lunchesCount: Number(mode.lunchesCount ?? 1),
    minLunchDuration: Number(mode.minLunchDuration ?? 45),
    maxLunchDuration: Number(mode.maxLunchDuration ?? 60),
    minBreakDuration: Number(mode.minBreakDuration ?? 3),
    shiftIntervals: Array.isArray(mode.shiftIntervals)
      ? mode.shiftIntervals.map(si => ({
          shiftIntervalId: Number(si.shiftIntervalId || 0) || null,
          workModeId,
          shiftNumber: Number(si.shiftNumber || 1),
          startTime: String(si.startTime || '05:00'),
          endTime: String(si.endTime || '14:00')
        }))
      : []
  }
}

export function workModesListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(workModeFromJson).filter(Boolean)
}
