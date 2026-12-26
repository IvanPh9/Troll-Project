/**
 * Заглушка API для авторизації (Auth API Service)
 * 
 * Згідно з вимогами:
 * - Робимо функції запитів на бекенд (без реального fetch/axios реквесту)
 * - Віддаємо { login, password }, де password — SHA-256 (64 hex), сирий пароль не відправляється
 * - Приймаємо JWT-токен або викидаємо помилку (наприклад, 401 Unauthorized)
 */

import { generateMockJwt, decodeMockJwt } from './mockDb.js'
import { httpClient } from './httpClient.js'
import { findMockUserByCredentials, findMockUserById } from './usersApi.js'
import { hashPassword } from '../auth/passwordHash.js'

/**
 * Запит на авторизацію (Login)
 * @param {Object} credentials
 * @param {string} credentials.login - Логін користувача
 * @param {string} credentials.password - Пароль користувача
 * @returns {Promise<{ success: boolean, token: string, user: Object }>}
 */
export async function loginApi({ login, password }) {
  if (!login || !password) {
    const error = new Error('Будь ласка, введіть логін та пароль')
    error.status = 400
    throw error
  }

  const passwordHash = await hashPassword(password)

  // Логуємо виклик через HTTP-клієнт (хеш пароля маскується в лозі заглушки)
  await httpClient.post('/auth/login', { login, password: passwordHash })

  // Невелика штучна затримка для реалістичності роботи інтерфейсу (імітація мережі)
  await new Promise(resolve => setTimeout(resolve, 300))

  // Облікові записи беруться з колекції користувачів (включно зі створеними адміністратором)
  const user = findMockUserByCredentials(login, passwordHash)

  if (!user) {
    const error = new Error('Невірний логін або пароль')
    error.status = 401
    throw error
  }

  // Створюємо JWT токен для успішного входу
  const token = generateMockJwt(user)

  // Повертаємо JWT-токен та базові дані користувача
  return {
    success: true,
    token,
    user
  }
}

/**
 * Запит на перевірку дійсності JWT токена (Verify Token / Me)
 * @param {string} token - JWT токен
 * @returns {Promise<{ success: boolean, user: Object }>}
 */
export async function verifyTokenApi(token) {
  await httpClient.get('/auth/me')

  await new Promise(resolve => setTimeout(resolve, 100))

  const payload = decodeMockJwt(token)
  if (!payload) {
    const error = new Error('Сесія закінчилася або токен недійсний')
    error.status = 401
    throw error
  }

  // Повертаємо актуальні дані з колекції: ім'я/логін могли змінитися після видачі токена
  const user = findMockUserById(payload.sub)
  if (!user) {
    const error = new Error('Обліковий запис більше не існує')
    error.status = 401
    throw error
  }

  return {
    success: true,
    user
  }
}

/**
 * Запит на вихід з системи (Logout)
 * @returns {Promise<{ success: boolean }>}
 */
export async function logoutApi() {
  await httpClient.post('/auth/logout')
  return {
    success: true,
    message: 'Успішний вихід'
  }
}
