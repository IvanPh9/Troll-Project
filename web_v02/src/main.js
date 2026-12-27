import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { backendClient } from './api/httpClient'
import { useAuthStore } from './stores/auth'

const app = createApp(App)

app.use(createPinia())
app.use(router)

const authStore = useAuthStore()

// refreshToken протух, погашений чи скомпрометований: сесію не відновити — на сторінку входу
backendClient.onSessionExpired = () => {
  authStore.clearSession()
  const current = router.currentRoute.value
  if (current.name !== 'login') {
    router.replace({ name: 'login', query: { redirect: current.fullPath } })
  }
}

// Звіряємо збережену сесію з сервером (користувача могли видалити або змінити)
authStore.checkAuth()

app.mount('#app')
