/**
 * REST HTTP-клієнт для JSON-комунікації між фронтендом і сервером.
 *
 * Режим роботи:
 * - Якщо задано `VITE_API_URL` — виконує реальні REST-запити через `fetch` з JWT у заголовку `Authorization`.
 * - Якщо бекенду немає (за замовчуванням) — працює в режимі REST-заглушки (`useMock = true`),
 *   логує запити та обмінюється JSON-даними з локальним сховищем заглушок без реальних мережевих викликів.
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

// Не виводимо паролі (навіть хешовані) у консоль під час логування запитів заглушки
const SECRET_FIELDS = ['password', 'currentPassword']

function maskSecrets(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body
  if (!SECRET_FIELDS.some(field => field in body)) return body
  const masked = { ...body }
  SECRET_FIELDS.forEach(field => { if (field in masked) masked[field] = '***' })
  return masked
}

class RestHttpClient {
  constructor() {
    const envUrl = typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_API_URL
      : ''
    this.baseURL = envUrl || '/api'
    this.useMock = !envUrl
  }

  /**
   * Отримання збереженого JWT токена
   */
  getAuthToken() {
    return getStorage('auth_token')
  }

  /**
   * Формування стандартних JSON-заголовків із JWT
   */
  getHeaders(extraHeaders = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...extraHeaders
    }
    const token = this.getAuthToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    return headers
  }

  async request(method, url, { body = undefined, params = undefined, mockHandler = null } = {}) {
    const headers = this.getHeaders()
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
          data: result?.data !== undefined ? JSON.parse(JSON.stringify(result.data)) : null,
          status: result?.status ?? 200
        }
      }
      return { data: null, status: 200 }
    }

    const res = await fetch(fullPath, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    })

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText)
      const err = new Error(errText || `HTTP ${res.status}`)
      err.status = res.status
      throw err
    }

    if (res.status === 204) {
      return { data: null, status: 204 }
    }

    const data = await res.json()
    return { data, status: res.status }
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

export const httpClient = new RestHttpClient()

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
