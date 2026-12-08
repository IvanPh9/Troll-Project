import { Driver, ActiveDriver } from '../../models/driver.js'

/**
 * Адаптер для перетворення водія між форматом REST API (ER-таблиця `drivers`)
 * та доменними класами фронтенду `Driver` / `ActiveDriver`.
 */

/**
 * Десеріалізація: Серверний JSON -> Driver | ActiveDriver
 * @param {Object} dto
 * @returns {Driver|ActiveDriver}
 */
export function driverFromJson(dto) {
  if (!dto) return null
  const id = dto.driverId ?? dto.driverid ?? dto.id
  const firstName = dto.firstName ?? dto.firstname ?? dto.name ?? ''
  const lastName = dto.lastName ?? dto.lastname ?? dto.surname ?? ''
  const phone = dto.phone ?? ''
  const email = dto.email ?? ''
  const workingHours = Number(dto.workingHours ?? dto.working_hours ?? 0)
  const isActive = Boolean(dto.isActive)
  const currentRoute = dto.currentRoute ?? null

  if (isActive) {
    return new ActiveDriver(id, firstName, lastName, phone, email, workingHours, currentRoute)
  }
  return new Driver(id, firstName, lastName, phone, email, workingHours)
}

/**
 * Серіалізація: Driver | ActiveDriver -> Серверний JSON (ER `drivers`)
 * @param {Driver|ActiveDriver|Object} driver
 * @returns {Object}
 */
export function driverToJson(driver) {
  if (!driver) return null
  const isActive = Boolean(driver.isActive || driver instanceof ActiveDriver)
  return {
    driverId: driver.id !== undefined && driver.id !== null ? Number(driver.id) : null,
    firstName: String(driver.name || driver.firstName || '').trim(),
    lastName: String(driver.surname || driver.lastName || '').trim(),
    phone: String(driver.phone || '').trim(),
    email: String(driver.email || '').trim(),
    workingHours: Number(driver.working_hours ?? driver.workingHours ?? 0),
    isActive,
    currentRoute: isActive ? (driver.currentRoute || null) : null
  }
}

export function driversListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(driverFromJson).filter(Boolean)
}
