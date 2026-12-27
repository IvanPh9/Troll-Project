/**
 * REST HTTP-клієнт для JSON-комунікації між фронтендом і сервером.
 *
 * Два екземпляри:
 * - `backendClient` — модулі, для яких бекенд уже є (auth, users). Якщо задано `VITE_API_URL`,
 *   виконує реальні запити через `fetch` з JWT, автоматично оновлює токен через `/auth/refresh`
 *   і перетворює відповіді з помилкою на `Error` зі статусом і зрозумілим текстом.
 *   Без `VITE_API_URL` працює як заглушка.
 * - `httpClient` — модулі, для яких бекенду ще немає: завжди REST-заглушка
 *   (логує запити й обмінюється JSON з локальним сховищем через `mockHandler`).
 */

const memoryFallback = new Map()

function getStorage(key) {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem(key)
  }
  return memoryFallback.get(key) ?? null
}

function setStorage(key, value) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(key, value)
  } else {
    memoryFallback.set(key, value)
  }
}

function removeStorage(key) {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(key)
  } else {
    memoryFallback.delete(key)
  }
}

const API_URL = typeof import.meta !== 'undefined' && import.meta.env
  ? import.meta.env.VITE_API_URL || ''
  : ''

/** Ключі сесії в localStorage. */
const TOKEN_KEY = 'auth_token'
const REFRESH_TOKEN_KEY = 'auth_refresh_token'

/** Сховище пари токенів: accessToken (15 хв) та одноразовий refreshToken (7 днів). */
export const tokenStorage = {
  getToken: () => getStorage(TOKEN_KEY),
  getRefreshToken: () => getStorage(REFRESH_TOKEN_KEY),
  save({ token, refreshToken }) {
    if (token) setStorage(TOKEN_KEY, token)
    if (refreshToken) setStorage(REFRESH_TOKEN_KEY, refreshToken)
  },
  clear() {
    removeStorage(TOKEN_KEY)
    removeStorage(REFRESH_TOKEN_KEY)
  }
}

// Не виводимо паролі (навіть хешовані) і refreshToken у консоль під час логування запитів заглушки
const SECRET_FIELDS = ['password', 'currentPassword', 'refreshToken']

function maskSecrets(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body
  if (!SECRET_FIELDS.some(field => field in body)) return body
  const masked = { ...body }
  SECRET_FIELDS.forEach(field => { if (field in masked) masked[field] = '***' })
  return masked
}

/**
 * Типові тексти помилок за HTTP-статусом. Бекенд повертає `{ timestamp, status, error, path }`
 * без поля `message`, тому текст для користувача визначає фронтенд.
 */
export const DEFAULT_ERROR_MESSAGES = Object.freeze({
  0: 'Сервер тимчасово недоступний, спробуйте пізніше',
  400: 'Сервер відхилив дані: перевірте правильність заповнення полів',
  401: 'Сесія закінчилася, увійдіть знову',
  403: 'Недостатньо прав для виконання дії',
  404: 'Запис не знайдено',
  409: 'Конфлікт даних: запис уже існує або дію заборонено',
  500: 'Сервер тимчасово недоступний, спробуйте пізніше'
})

/**
 * Помилка API. `isGeneric` — текст узято з типових (сервер не дав свого),
 * тож модуль API може замінити його точнішим (див. `withErrorMessages`).
 */
export function createApiError(status, message, { isGeneric = false } = {}) {
  const err = new Error(message || DEFAULT_ERROR_MESSAGES[status] || DEFAULT_ERROR_MESSAGES[500])
  err.status = status
  err.isGeneric = isGeneric || !message
  return err
}

async function errorFromResponse(res) {
  let serverMessage = ''
  try {
    const data = JSON.parse(await res.text())
    if (data && typeof data.message === 'string') serverMessage = data.message.trim()
  } catch {
    // Тіло порожнє або не JSON — лишаємо типовий текст
  }
  const status = res.status >= 500 ? 500 : res.status
  return createApiError(res.status, serverMessage || DEFAULT_ERROR_MESSAGES[status] || `Помилка запиту (HTTP ${res.status})`, { isGeneric: !serverMessage })
}

/**
 * Підміняє типовий текст помилки точнішим для конкретного запиту:
 * `withErrorMessages(err, { 401: 'Невірний логін або пароль' })`.
 * Конкретний текст від сервера чи заглушки не перезаписується.
 */
export function withErrorMessages(err, messages) {
  if (err && err.isGeneric && messages[err.status]) {
    err.message = messages[err.status]
  }
  return err
}

// Запити, на яких 401 означає не «протух токен», а помилку самого запиту — без спроби refresh
const NO_REFRESH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout']

class RestHttpClient {
  /** @param {{ backend: boolean }} options — `backend: true`: для модуля вже є реальний бекенд */
  constructor({ backend }) {
    this.baseURL = API_URL || '/api'
    this.useMock = !(backend && API_URL)
    /** Спільний запит на оновлення токена: одночасні 401 чекають на один `/auth/refresh`. */
    this.refreshPromise = null
    /** Викликається, коли сесію відновити неможливо (401 від `/auth/refresh`). */
    this.onSessionExpired = null
    /** Викликається після успішного оновлення токенів з даними користувача. */
    this.onTokensRefreshed = null
  }

  /**
   * Отримання збереженого JWT токена
   */
  getAuthToken() {
    return tokenStorage.getToken()
  }

  /**
   * Формування стандартних JSON-заголовків із JWT
   */
  getHeaders(extraHeaders = {}, { auth = true } = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...extraHeaders
    }
    const token = this.getAuthToken()
    if (auth && token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    return headers
  }

  async request(method, url, { body = undefined, params = undefined, mockHandler = null, auth = true, retryOnUnauthorized = true } = {}) {
    const headers = this.getHeaders({}, { auth })
    const queryStr = params && Object.keys(params).length > 0
      ? `?${new URLSearchParams(params).toString()}`
      : ''
    const fullPath = `${this.baseURL}${url}${queryStr}`

    if (this.useMock) {
      console.info(`[REST Mock] ${method} ${fullPath}`, {
        headers,
        ...(body !== undefined ? { body: maskSecrets(body) } : {})
      })
      if (typeof mockHandler === 'function') {
        const result = await mockHandler()
        return {
          data: result?.data !== undefined && result?.data !== null ? JSON.parse(JSON.stringify(result.data)) : null,
          status: result?.status ?? 200
        }
      }
      return { data: null, status: 200 }
    }

    const sentToken = headers['Authorization'] ? this.getAuthToken() : null
    let res
    try {
      res = await fetch(fullPath, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
      })
    } catch {
      // Бекенд не запущений або мережа недоступна (Failed to fetch)
      throw createApiError(0, DEFAULT_ERROR_MESSAGES[0], { isGeneric: true })
    }

    if (res.status === 401 && retryOnUnauthorized && sentToken && !NO_REFRESH_PATHS.includes(url)) {
      // Поки цей запит летів, токен уже могли оновити інші — тоді просто повторюємо
      if (this.getAuthToken() === sentToken) {
        await this.refreshTokens()
      }
      return this.request(method, url, { body, params, mockHandler, auth, retryOnUnauthorized: false })
    }

    if (!res.ok) {
      throw await errorFromResponse(res)
    }

    if (res.status === 204) {
      return { data: null, status: 204 }
    }

    const text = await res.text()
    return { data: text ? JSON.parse(text) : null, status: res.status }
  }

  /**
   * Оновлює пару токенів через `/auth/refresh`. refreshToken одноразовий, тому паралельні
   * виклики отримують один і той самий проміс — запит на сервер іде лише один раз.
   */
  refreshTokens() {
    if (!this.refreshPromise) {
      this.refreshPromise = this.performRefresh().finally(() => {
        this.refreshPromise = null
      })
    }
    return this.refreshPromise
  }

  async performRefresh() {
    const refreshToken = tokenStorage.getRefreshToken()
    if (!refreshToken) {
      this.expireSession()
      throw createApiError(401, DEFAULT_ERROR_MESSAGES[401], { isGeneric: true })
    }

    let res
    try {
      res = await fetch(`${this.baseURL}/auth/refresh`, {
        method: 'POST',
        headers: this.getHeaders({}, { auth: false }),
        body: JSON.stringify({ refreshToken })
      })
    } catch {
      throw createApiError(0, DEFAULT_ERROR_MESSAGES[0], { isGeneric: true })
    }

    if (!res.ok) {
      const err = await errorFromResponse(res)
      // 400/401: refreshToken порожній, прострочений, погашений чи скомпрометований — сесії кінець
      if (res.status === 400 || res.status === 401) {
        this.expireSession()
        throw createApiError(401, DEFAULT_ERROR_MESSAGES[401], { isGeneric: true })
      }
      throw err
    }

    const data = await res.json()
    tokenStorage.save({ token: data.token, refreshToken: data.refreshToken })
    if (typeof this.onTokensRefreshed === 'function') this.onTokensRefreshed(data)
    return data
  }

  expireSession() {
    tokenStorage.clear()
    if (typeof this.onSessionExpired === 'function') this.onSessionExpired()
  }

  get(url, options = {}) {
    return this.request('GET', url, options)
  }

  post(url, body = {}, options = {}) {
    return this.request('POST', url, { ...options, body })
  }

  put(url, body = {}, options = {}) {
    return this.request('PUT', url, { ...options, body })
  }

  patch(url, body = {}, options = {}) {
    return this.request('PATCH', url, { ...options, body })
  }

  delete(url, options = {}) {
    return this.request('DELETE', url, options)
  }
}

/** Модулі без бекенду (зупинки, маршрути, транспорт, водії, режими праці…) — завжди заглушка. */
export const httpClient = new RestHttpClient({ backend: false })

/** Модулі з реальним бекендом `back_v01` (авторизація, користувачі). */
export const backendClient = new RestHttpClient({ backend: true })

export function migrateLegacyCollection(storageKey, legacyStorageKey, convert) {
  if (typeof localStorage === 'undefined') return false

  const currentRaw = getStorage(storageKey)
  if (currentRaw !== null) {
    try {
      const currentItems = JSON.parse(currentRaw)
      if (Array.isArray(currentItems) && currentItems.length > 0) return false
    } catch (error) {
      console.warn(`Failed to parse current mock collection ${storageKey}; trying legacy data:`, error)
    }
  }

  const raw = getStorage(legacyStorageKey)
  if (!raw) return false

  let legacyItems
  try {
    legacyItems = JSON.parse(raw)
  } catch (error) {
    console.error(`Failed to parse legacy mock collection ${legacyStorageKey}:`, error)
    return false
  }

  if (!Array.isArray(legacyItems) || legacyItems.length === 0) return false

  let migratedItems
  try {
    migratedItems = convert(legacyItems)
  } catch (error) {
    console.error(`Failed to migrate mock collection ${legacyStorageKey}:`, error)
    return false
  }

  if (!Array.isArray(migratedItems) || migratedItems.length === 0) {
    console.warn(`Skipped migration of legacy mock collection ${legacyStorageKey}`)
    return false
  }

  setStorage(storageKey, JSON.stringify(migratedItems))
  console.info(`Migrated ${migratedItems.length} records from ${legacyStorageKey} to ${storageKey}`)
  return true
}

/**
 * Створює типізоване JSON-сховище для REST-заглушки (імітує таблицю/агрегат на бекенді).
 * Усі дані зберігаються виключно у вигляді чистого JSON.
 */
export function createMockCollection(storageKey, seedData, idField = 'id') {
  function readAll() {
    try {
      const raw = getStorage(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
        }
      }
    } catch (e) {
      console.warn(`Failed to parse mock collection ${storageKey}:`, e)
    }
    const seeded = JSON.parse(JSON.stringify(seedData))
    setStorage(storageKey, JSON.stringify(seeded))
    return seeded
  }

  function writeAll(items) {
    setStorage(storageKey, JSON.stringify(items))
  }

  function nextId(items) {
    const maxId = items.reduce((m, item) => Math.max(m, Number(item?.[idField]) || 0), 0)
    return maxId + 1
  }

  function findIndexById(items, id) {
    return items.findIndex(item => String(item?.[idField]) === String(id))
  }

  return {
    list() {
      return readAll()
    },
    getById(id) {
      const items = readAll()
      const found = items.find(item => String(item?.[idField]) === String(id))
      if (!found) {
        const err = new Error(`Запис (${idField}=${id}) не знайдено`)
        err.status = 404
        throw err
      }
      return found
    },
    create(dto) {
      const items = readAll()
      const clone = JSON.parse(JSON.stringify(dto))
      if (!clone[idField]) {
        clone[idField] = nextId(items)
      } else if (findIndexById(items, clone[idField]) !== -1) {
        clone[idField] = nextId(items)
      }
      items.push(clone)
      writeAll(items)
      return clone
    },
    update(id, dto) {
      const items = readAll()
      const idx = findIndexById(items, id)
      if (idx === -1) {
        const err = new Error(`Запис (${idField}=${id}) не знайдено`)
        err.status = 404
        throw err
      }
      const updated = {
        ...items[idx],
        ...JSON.parse(JSON.stringify(dto)),
        [idField]: items[idx][idField]
      }
      items[idx] = updated
      writeAll(items)
      return updated
    },
    remove(id) {
      const items = readAll()
      const idx = findIndexById(items, id)
      if (idx === -1) {
        const err = new Error(`Запис (${idField}=${id}) не знайдено`)
        err.status = 404
        throw err
      }
      items.splice(idx, 1)
      writeAll(items)
      return { deletedId: id }
    },
    reset() {
      const seeded = JSON.parse(JSON.stringify(seedData))
      writeAll(seeded)
      return seeded
    }
  }
}
