import { MOCK_USERS, decodeMockJwt } from './mockDb.js'
import { httpClient, createMockCollection } from './httpClient.js'
import {
  userFromJson,
  userToPublicJson,
  userCreateToJson,
  userUpdateToJson,
  usersListFromJson
} from './adapters/userAdapter.js'
import { PERMISSIONS, ROLES, hasPermission } from '../auth/permissions.js'
import { isReservedLogin, validateLoginFormat } from '../models/user.js'
import { PASSWORD_HASH_PATTERN, hashPasswordIfPresent } from '../auth/passwordHash.js'

// v2: паролі в заглушці зберігаються як SHA-256 (v1 містив сирі паролі)
const usersMock = createMockCollection('rest_mock_users_v2', MOCK_USERS, 'id')

function httpError(status, message) {
  const err = new Error(message)
  err.status = status
  return err
}

/** Імітація серверної перевірки прав за JWT поточного користувача. */
function assertMockPermission(permission) {
  const payload = decodeMockJwt(httpClient.getAuthToken())
  if (!payload) throw httpError(401, 'Сесія закінчилася або токен недійсний')
  if (!hasPermission(payload.role, permission)) {
    throw httpError(403, 'Недостатньо прав для виконання дії')
  }
  return payload
}

function assertLoginIsFree(login, exceptId = null) {
  const key = String(login).toLowerCase()
  const taken = usersMock.list().some(
    u => String(u.login).toLowerCase() === key && String(u.id) !== String(exceptId)
  )
  if (taken) throw httpError(409, 'Користувач з таким логіном уже існує')
}

/** Серверна валідація облікових даних (дублює фронтенд-перевірки, як це робитиме бекенд). */
function assertValidCredentials({ login, password }, { originalLogin = null } = {}) {
  if (originalLogin !== null && isReservedLogin(originalLogin)) {
    if (login !== originalLogin) throw httpError(403, `Логін «${originalLogin}» змінювати не можна`)
  } else if (isReservedLogin(login)) {
    throw httpError(409, `Логін «${login}» зарезервований системою`)
  } else {
    const loginError = validateLoginFormat(login)
    if (loginError) throw httpError(400, loginError)
  }
  // Сервер отримує лише SHA-256 пароля: перевірити силу вже неможливо, лише формат хешу
  if (password !== undefined && !PASSWORD_HASH_PATTERN.test(password)) {
    throw httpError(400, 'Пароль має надходити як SHA-256 (64 hex-символи)')
  }
}

/**
 * Пошук облікового запису для входу (використовується заглушкою /auth/login).
 * `passwordHash` — SHA-256 пароля, як його надсилає клієнт. Повертає публічний запис без пароля або null.
 */
export function findMockUserByCredentials(login, passwordHash) {
  const cleanLogin = String(login || '').trim().toLowerCase()
  const user = usersMock.list().find(
    u => String(u.login).toLowerCase() === cleanLogin && u.password === passwordHash
  )
  return user ? userToPublicJson(user) : null
}

/** Актуальні дані користувача за id (для /auth/me) або null, якщо запис видалено. */
export function findMockUserById(id) {
  const user = usersMock.list().find(u => String(u.id) === String(id))
  return user ? userToPublicJson(user) : null
}

/**
 * REST API облікових записів користувачів (`/api/users`) — лише для адміністратора.
 */
export async function fetchUsersApi() {
  const res = await httpClient.get('/users', {
    mockHandler: () => {
      assertMockPermission(PERMISSIONS.USERS_MANAGE)
      return { data: usersMock.list().map(userToPublicJson), status: 200 }
    }
  })
  return usersListFromJson(res.data)
}

/** Створює обліковий запис. Роль призначається сервером — поки що завжди «диспетчер». */
export async function createUserApi(userObj) {
  const payload = userCreateToJson({ ...userObj, password: await hashPasswordIfPresent(userObj?.password) })
  const res = await httpClient.post('/users', payload, {
    mockHandler: () => {
      assertMockPermission(PERMISSIONS.USERS_MANAGE)
      assertValidCredentials(payload)
      assertLoginIsFree(payload.login)
      const created = usersMock.create({ ...payload, role: ROLES.DISPATCHER })
      return { data: userToPublicJson(created), status: 201 }
    }
  })
  return userFromJson(res.data)
}

/**
 * Оновлює обліковий запис (будь-який, зокрема власний запис адміністратора).
 * Роль не змінюється. Порожній пароль — пароль лишається попереднім.
 * Зміна власного логіна чи пароля вимагає поточний пароль (`currentPassword`).
 * Обидва паролі відправляються як SHA-256; порожні не хешуються і не потрапляють у запит.
 */
export async function updateUserApi(userId, userObj, { currentPassword = '' } = {}) {
  const payload = userUpdateToJson(
    { ...userObj, password: await hashPasswordIfPresent(userObj?.password) },
    { currentPassword: await hashPasswordIfPresent(currentPassword) }
  )
  const res = await httpClient.put(`/users/${userId}`, payload, {
    mockHandler: () => {
      const me = assertMockPermission(PERMISSIONS.USERS_MANAGE)
      const target = usersMock.getById(userId)
      assertValidCredentials(payload, { originalLogin: target.login })
      assertLoginIsFree(payload.login, userId)

      const isSelf = String(me.sub) === String(userId)
      const changesCredentials = Boolean(payload.password) || payload.login !== target.login
      if (isSelf && changesCredentials && payload.currentPassword !== target.password) {
        throw httpError(403, 'Невірний поточний пароль')
      }

      const { currentPassword: _omit, password, ...fields } = payload
      const updated = usersMock.update(userId, {
        ...fields,
        name: `${fields.firstName} ${fields.lastName}`.trim(),
        ...(password ? { password } : {})
      })
      return { data: userToPublicJson(updated), status: 200 }
    }
  })
  return userFromJson(res.data)
}

export async function deleteUserApi(userId) {
  await httpClient.delete(`/users/${userId}`, {
    mockHandler: () => {
      const me = assertMockPermission(PERMISSIONS.USERS_MANAGE)
      if (String(me.sub) === String(userId)) {
        throw httpError(409, 'Не можна видалити власний обліковий запис')
      }
      const target = usersMock.getById(userId)
      if (target.role === ROLES.ADMIN) {
        throw httpError(409, 'Обліковий запис адміністратора видалити не можна')
      }
      return { data: usersMock.remove(userId), status: 200 }
    }
  })
  return userId
}
