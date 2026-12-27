/**
 * API авторизації (`/api/auth`) — реальний бекенд `back_v01` або заглушка (без `VITE_API_URL`).
 *
 * - login повертає пару токенів: `token` (JWT, 15 хв) і одноразовий `refreshToken` (7 днів);
 * - оновлення пари через `/auth/refresh` робить `backendClient` автоматично при 401;
 * - пароль відправляється лише як SHA-256 (64 hex), сирий пароль не покидає браузер.
 */

import { generateMockJwt, decodeMockJwt } from './mockDb.js'
import { backendClient, tokenStorage, withErrorMessages } from './httpClient.js'
import { findMockUserByCredentials, findMockUserById } from './usersApi.js'
import { userToPublicJson } from './adapters/userAdapter.js'
import { hashPassword } from '../auth/passwordHash.js'
import { httpError } from './mockGuards.js'

/** Одноразовий refreshToken заглушки (бекенд видає власний). */
function generateMockRefreshToken() {
  const bytes = new Uint8Array(24)
  globalThis.crypto?.getRandomValues?.(bytes)
  return 'mock-refresh-' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

/** Відповідь `/auth/login` і `/auth/refresh` → дані для сесії (user доповнюється полем `name`). */
export function sessionFromJson(data) {
  return {
    token: String(data?.token ?? ''),
    refreshToken: String(data?.refreshToken ?? ''),
    user: userToPublicJson(data?.user)
  }
}

/**
 * Вхід (Login)
 * @param {{ login: string, password: string }} credentials — сирий пароль, хешується тут
 * @returns {Promise<{ token: string, refreshToken: string, user: Object }>}
 */
export async function loginApi({ login, password }) {
  if (!login || !password) {
    throw httpError(400, 'Будь ласка, введіть логін та пароль')
  }

  const passwordHash = await hashPassword(password)

  try {
    const res = await backendClient.post('/auth/login', { login, password: passwordHash }, {
      auth: false,
      mockHandler: async () => {
        // Невелика штучна затримка для реалістичності роботи інтерфейсу (імітація мережі)
        await new Promise(resolve => setTimeout(resolve, 300))
        const user = findMockUserByCredentials(login, passwordHash)
        if (!user) throw httpError(401, 'Невірний логін або пароль')
        return {
          data: { success: true, token: generateMockJwt(user), refreshToken: generateMockRefreshToken(), user },
          status: 200
        }
      }
    })
    return sessionFromJson(res.data)
  } catch (err) {
    throw withErrorMessages(err, {
      400: 'Невірний формат логіна або пароля',
      401: 'Невірний логін або пароль'
    })
  }
}

/**
 * Актуальні дані поточного користувача (`/auth/me`).
 * Протухлий токен оновлюється автоматично; 401 тут означає, що сесію відновити не вдалося.
 * @returns {Promise<{ user: Object }>}
 */
export async function verifyTokenApi() {
  const res = await backendClient.get('/auth/me', {
    mockHandler: async () => {
      await new Promise(resolve => setTimeout(resolve, 100))
      const payload = decodeMockJwt(tokenStorage.getToken())
      if (!payload) throw httpError(401, 'Сесія закінчилася або токен недійсний')
      // Ім'я/логін могли змінитися після видачі токена — беремо з колекції
      const user = findMockUserById(payload.sub)
      if (!user) throw httpError(401, 'Обліковий запис більше не існує')
      return { data: { success: true, user }, status: 200 }
    }
  })
  return { user: userToPublicJson(res.data?.user) }
}

/**
 * Вихід (Logout): погашає refreshToken у БД. Ідемпотентний — помилок не повертає.
 * @param {string|null} refreshToken
 */
export async function logoutApi(refreshToken) {
  await backendClient.post('/auth/logout', refreshToken ? { refreshToken } : {}, {
    auth: false,
    mockHandler: () => ({ data: { success: true, message: 'Logged out successfully' }, status: 200 })
  })
  return { success: true }
}
