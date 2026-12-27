import { defineStore, acceptHMRUpdate } from 'pinia'
import { ref, computed } from 'vue'
import { loginApi, logoutApi, verifyTokenApi } from '@/api/authApi'
import { backendClient, tokenStorage } from '@/api/httpClient'
import { userToPublicJson } from '@/api/adapters/userAdapter'
import { hasPermission, ROLE_LABELS } from '@/auth/permissions'

export const useAuthStore = defineStore('auth', () => {
  // 1. Стан (State)
  // Пара токенів зберігається в tokenStorage (localStorage); тут — реактивна копія accessToken
  const token = ref(tokenStorage.getToken())
  
  let initialUser = null
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('auth_user') : null
    if (raw) initialUser = JSON.parse(raw)
  } catch (e) {
    initialUser = null
  }
  const user = ref(initialUser)

  const isLoading = ref(false)
  const errorMessage = ref(null)

  // 2. Геттери (Getters)
  const isAuthenticated = computed(() => Boolean(token.value))
  const currentUser = computed(() => user.value)
  const userRole = computed(() => user.value?.role || 'guest')
  const userRoleLabel = computed(() => ROLE_LABELS[userRole.value] || 'Користувач')

  /** Чи має поточний користувач право (див. src/auth/permissions.js) */
  function can(permission) {
    return Boolean(token.value) && hasPermission(userRole.value, permission)
  }

  // 3. Дії (Actions)

  /**
   * Авторизація користувача за логіном та паролем
   * @param {{ login: string, password: string }} credentials
   * @returns {Promise<Object>}
   */
  async function login(credentials) {
    isLoading.value = true
    errorMessage.value = null

    try {
      const response = await loginApi(credentials)

      // Зберігаємо пару токенів (accessToken + одноразовий refreshToken) та дані користувача
      tokenStorage.save(response)
      setSession(response.token, response.user)

      return response
    } catch (err) {
      errorMessage.value = err.message || 'Помилка авторизації'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Оновлення даних поточного користувача в сесії (після редагування власного запису)
   */
  function updateCurrentUser(data) {
    if (!user.value) return
    user.value = { ...user.value, ...data }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('auth_user', JSON.stringify(user.value))
    }
  }

  function setSession(newToken, newUser) {
    token.value = newToken
    user.value = newUser
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('auth_user', JSON.stringify(newUser))
    }
  }

  /** Локальне очищення сесії (без запиту на сервер). */
  function clearSession() {
    tokenStorage.clear()
    token.value = null
    user.value = null
    errorMessage.value = null
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('auth_user')
    }
  }

  /**
   * Вихід з системи (Logout): погашаємо refreshToken на сервері й чистимо обидва токени локально,
   * навіть якщо сервер недоступний.
   */
  async function logout() {
    const refreshToken = tokenStorage.getRefreshToken()
    try {
      await logoutApi(refreshToken)
    } catch (e) {
      // Ігноруємо помилки мережі при виході
    } finally {
      clearSession()
    }
  }

  /**
   * Перевірка збереженої сесії (`/auth/me`). Протухлий accessToken оновлюється автоматично.
   * Сесію закриваємо лише при 401; недоступний сервер (500 / мережа) — не привід розлогінювати.
   */
  async function checkAuth() {
    if (!token.value) {
      return false
    }

    try {
      const res = await verifyTokenApi()
      setSession(tokenStorage.getToken(), res.user)
      return true
    } catch (err) {
      if (err?.status === 401) {
        clearSession()
        return false
      }
      return true
    }
  }

  // Після автоматичного /auth/refresh у httpClient — оновлюємо реактивний стан
  backendClient.onTokensRefreshed = (data) => {
    setSession(data.token, data.user ? userToPublicJson(data.user) : user.value)
  }

  return {
    token,
    user,
    isLoading,
    errorMessage,
    isAuthenticated,
    currentUser,
    userRole,
    userRoleLabel,
    can,
    login,
    logout,
    checkAuth,
    clearSession,
    updateCurrentUser
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot))
}
