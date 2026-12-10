import { decodeMockJwt } from './mockDb.js'
import { httpClient } from './httpClient.js'
import { hasPermission } from '../auth/permissions.js'

/** Помилка з HTTP-статусом — так її кидатиме httpClient для реального бекенду. */
export function httpError(status, message) {
  const err = new Error(message)
  err.status = status
  return err
}

/** Імітація серверної перевірки прав за JWT поточного користувача. */
export function assertMockPermission(permission) {
  const payload = decodeMockJwt(httpClient.getAuthToken())
  if (!payload) throw httpError(401, 'Сесія закінчилася або токен недійсний')
  if (!hasPermission(payload.role, permission)) {
    throw httpError(403, 'Недостатньо прав для виконання дії')
  }
  return payload
}
