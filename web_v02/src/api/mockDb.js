/**
 * Заглушка бази даних (Mock Database)
 * Оскільки справжньої БД та бекенду поки немає,
 * тут зберігаються тестові користувачі та логіка генерації/валідації JWT-токена.
 */

/** Сирі демо-паролі — лише для швидкого заповнення форми входу; у «БД» зберігається SHA-256. */
export const MOCK_DEMO_PASSWORDS = {
  admin: 'admin123',
  dispatcher: 'disp123',
  driver: 'driver123'
}

export const MOCK_USERS = [
  {
    id: 1,
    login: 'admin',
    password: '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', // admin123
    firstName: 'Адміністратор',
    lastName: 'Системи',
    name: 'Адміністратор Системи',
    role: 'admin',
    email: 'admin@sumy-eat.gov.ua'
  },
  {
    id: 2,
    login: 'dispatcher',
    password: 'b806614d83ec9b3afbebd51db50d0d22cdd88a4d5a157598b9a805646bf58f7c', // disp123
    firstName: 'Диспетчер',
    lastName: 'Мартиненко',
    name: 'Диспетчер Мартиненко',
    role: 'dispatcher',
    email: 'disp@sumy-eat.gov.ua'
  },
  {
    id: 3,
    login: 'driver',
    password: '494d022492052a06f8f81949639a1d148c1051fa3d4e4688fbd96efe649cd382', // driver123
    firstName: 'Іван',
    lastName: 'Пищик',
    name: 'Водій Пищик Іван',
    role: 'driver',
    email: 'driver@sumy-eat.gov.ua'
  }
]

/**
 * Допоміжна функція кодування в Base64URL
 */
function base64UrlEncode(str) {
  try {
    return btoa(unescape(encodeURIComponent(str)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  } catch (e) {
    return btoa(str)
  }
}

/**
 * Допоміжна функція декодування з Base64URL
 */
function base64UrlDecode(str) {
  try {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/')
    while (base64.length % 4) {
      base64 += '='
    }
    return decodeURIComponent(escape(atob(base64)))
  } catch (e) {
    return atob(str)
  }
}

/**
 * Генерація валідного за форматом JWT токена (Header.Payload.Signature)
 */
export function generateMockJwt(user) {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  }

  const nowInSec = Math.floor(Date.now() / 1000)
  const payload = {
    sub: user.id,
    login: user.login,
    name: user.name,
    role: user.role,
    email: user.email,
    iat: nowInSec,
    exp: nowInSec + 60 * 60 * 24 // дійсний 24 години
  }

  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const mockSignature = base64UrlEncode(`sumy_eat_signature_hash_${user.id}_${nowInSec}`)

  return `${encodedHeader}.${encodedPayload}.${mockSignature}`
}

/**
 * Перевірка та розкодування JWT токена
 */
export function decodeMockJwt(token) {
  if (!token || typeof token !== 'string') return null

  const parts = token.split('.')
  if (parts.length !== 3) return null

  try {
    const payloadStr = base64UrlDecode(parts[1])
    const payload = JSON.parse(payloadStr)

    // Перевірка терміну дії (exp)
    const nowInSec = Math.floor(Date.now() / 1000)
    if (payload.exp && payload.exp < nowInSec) {
      return null // токен закінчився
    }

    return payload
  } catch (err) {
    console.error('Помилка розкодування токена:', err)
    return null
  }
}
