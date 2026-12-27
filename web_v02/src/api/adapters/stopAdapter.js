import { Stop } from '../../models/stop.js'

/**
 * Адаптер для перетворення об'єкта зупинки між форматом REST API (ER-таблиця `stops`)
 * та моделлю фронтенду `Stop`.
 */

/**
 * Десеріалізація: Серверний JSON -> екземпляр Stop
 * @param {Object} dto
 * @returns {Stop}
 */
export function stopFromJson(dto) {
  if (!dto) return null
  return new Stop(
    dto.stopId ?? dto.stopid ?? dto.id ?? null,
    dto.name ?? '',
    dto.type || 'normal',
    dto.directionCode ?? dto.directioncode ?? 1,
    dto.directionComment ?? dto.directioncomment ?? '',
    dto.latitude ?? 0,
    dto.longitude ?? 0,
    dto.platformsCount ?? dto.platformscount ?? 1,
    dto.depotTravelTimes ?? dto.depottraveltimes ?? {}
  )
}

/**
 * Серіалізація: Екземпляр Stop (або форма) -> Серверний JSON (ER `stops`)
 * @param {Stop|Object} stop
 * @returns {Object}
 */
export function stopToJson(stop) {
  if (!stop) return null
  return {
    stopId: stop.stopId !== undefined && stop.stopId !== null ? Number(stop.stopId) : null,
    name: String(stop.name || '').trim(),
    type: stop.type || 'normal',
    directionCode: Number(stop.directionCode || 1),
    directionComment: String(stop.directionComment || '').trim(),
    latitude: Number(stop.latitude || 0),
    longitude: Number(stop.longitude || 0),
    platformsCount: Number(stop.platformsCount || 1),
    depotTravelTimes: stop.depotTravelTimes ? { ...stop.depotTravelTimes } : {}
  }
}

export function stopsListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(stopFromJson).filter(Boolean)
}
