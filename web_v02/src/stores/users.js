import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fetchUsersApi, createUserApi, updateUserApi, deleteUserApi } from '../api/usersApi.js'
import { userToPublicJson } from '../api/adapters/userAdapter.js'
import { useAuthStore } from './auth.js'

/**
 * Облікові записи користувачів системи (керує адміністратор).
 * Дані завантажуються лише на вимогу, бо API доступний тільки з правом users.manage.
 */
export const useUsersStore = defineStore('users', () => {
  const users = ref([])
  const isLoading = ref(false)
  const loadError = ref(null)

  async function fetchUsers() {
    isLoading.value = true
    loadError.value = null
    try {
      users.value = await fetchUsersApi()
      return users.value
    } catch (err) {
      loadError.value = err.message || 'Не вдалося завантажити користувачів'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  async function addUser(user) {
    const created = await createUserApi(user)
    users.value.push(created)
    return created
  }

  async function updateUser(id, user, options = {}) {
    const saved = await updateUserApi(id, user, options)
    const idx = users.value.findIndex(u => String(u.id) === String(id))
    if (idx !== -1) users.value[idx] = saved

    // Редагування власного запису — оновлюємо ім'я/логін у сесії
    const authStore = useAuthStore()
    if (String(authStore.currentUser?.id) === String(id)) {
      authStore.updateCurrentUser(userToPublicJson(saved))
    }
    return saved
  }

  async function deleteUser(id) {
    await deleteUserApi(id)
    users.value = users.value.filter(u => String(u.id) !== String(id))
  }

  return {
    users,
    isLoading,
    loadError,
    fetchUsers,
    addUser,
    updateUser,
    deleteUser
  }
})
