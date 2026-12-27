import { User } from '../../models/user.js'

/**
 * Адаптер облікових записів користувачів (`/api/users`).
 * Пароль передається лише у запитах на створення/зміну і ніколи не повертається сервером.
 * Адаптери отримують уже хешований пароль (SHA-256, див. auth/passwordHash.js) — хешування робить шар API.
 */

/** Розбирає ім'я та прізвище; підтримує старі записи, де було лише поле `name`. */
function splitNames(dto) {
  if (dto.firstName !== undefined || dto.lastName !== undefined) {
    return { firstName: String(dto.firstName ?? ''), lastName: String(dto.lastName ?? '') }
  }
  const parts = String(dto.name ?? '').trim().split(/\s+/).filter(Boolean)
  return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') }
}

export function userFromJson(dto) {
  if (!dto) return null
  const { firstName, lastName } = splitNames(dto)
  return new User(
    Number(dto.id ?? dto.userId ?? 0),
    String(dto.login ?? ''),
    firstName,
    lastName,
    String(dto.role ?? ''),
    String(dto.email ?? '')
  )
}

/** Публічне представлення запису (без пароля) — те, що віддає сервер. */
export function userToPublicJson(user) {
  if (!user) return null
  const { firstName, lastName } = splitNames(user)
  return {
    id: Number(user.id),
    login: String(user.login ?? ''),
    firstName,
    lastName,
    name: `${firstName} ${lastName}`.trim(),
    role: String(user.role ?? ''),
    email: String(user.email ?? '')
  }
}

/** Тіло запиту POST /users. Роль не передається — її призначає сервер. */
export function userCreateToJson(user) {
  if (!user) return null
  return {
    login: String(user.login ?? '').trim(),
    firstName: String(user.firstName ?? '').trim(),
    lastName: String(user.lastName ?? '').trim(),
    email: String(user.email ?? '').trim(),
    password: String(user.password ?? '')
  }
}

/**
 * Тіло запиту PUT /users/:id. Роль не змінюється.
 * `password` передається лише якщо задано новий; `currentPassword` — при зміні власних облікових даних.
 */
export function userUpdateToJson(user, { currentPassword = '' } = {}) {
  if (!user) return null
  const body = {
    login: String(user.login ?? '').trim(),
    firstName: String(user.firstName ?? '').trim(),
    lastName: String(user.lastName ?? '').trim(),
    email: String(user.email ?? '').trim()
  }
  if (user.password) body.password = String(user.password)
  if (currentPassword) body.currentPassword = String(currentPassword)
  return body
}

export function usersListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(userFromJson).filter(Boolean)
}
