import {
  Vehicle,
  Bus,
  Trolleybus,
  ActiveBus,
  ActiveTrolleybus
} from '../../models/vehicle.js'

/**
 * Адаптер для перетворення ТЗ між форматом REST API (ER-таблиця `vehicles`)
 * та ієрархією класів `Vehicle` / `Bus` / `Trolleybus` / `ActiveBus` / `ActiveTrolleybus`.
 */

/**
 * Десеріалізація: Серверний JSON -> екземпляр відповідного класу ТЗ
 * @param {Object} dto
 * @returns {Vehicle}
 */
export function vehicleFromJson(dto) {
  if (!dto) return null
  const vehicleId = dto.vehicleId ?? dto.vehicleid ?? dto.id
  const boardNumber = dto.boardNumber ?? dto.boardnumber ?? ''
  const model = dto.model ?? ''
  const type = dto.type === 'trolleybus' ? 'trolleybus' : 'bus'
  const hasBatteryAutonomous = Boolean(dto.hasBatteryAutonomous)
  const isActive = Boolean(dto.isActive)
  const currentRoute = dto.currentRoute ?? null

  if (isActive) {
    if (type === 'trolleybus') {
      return new ActiveTrolleybus(vehicleId, boardNumber, model, hasBatteryAutonomous, currentRoute)
    }
    return new ActiveBus(vehicleId, boardNumber, model, currentRoute)
  }

  if (type === 'trolleybus') {
    return new Trolleybus(vehicleId, boardNumber, model, hasBatteryAutonomous)
  }
  return new Bus(vehicleId, boardNumber, model)
}

/**
 * Серіалізація: Екземпляр ТЗ -> Серверний JSON (ER `vehicles`)
 * @param {Vehicle|Object} vehicle
 * @returns {Object}
 */
export function vehicleToJson(vehicle) {
  if (!vehicle) return null
  const isActive = Boolean(vehicle.isActive)
  const type = vehicle.type === 'trolleybus' ? 'trolleybus' : 'bus'
  return {
    vehicleId: vehicle.vehicleId !== undefined && vehicle.vehicleId !== null ? Number(vehicle.vehicleId) : null,
    boardNumber: String(vehicle.boardNumber || '').trim(),
    model: String(vehicle.model || '').trim(),
    type,
    hasBatteryAutonomous: type === 'trolleybus' ? Boolean(vehicle.hasBatteryAutonomous) : false,
    isActive,
    currentRoute: isActive ? (vehicle.currentRoute || null) : null
  }
}

export function vehiclesListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(vehicleFromJson).filter(Boolean)
}
