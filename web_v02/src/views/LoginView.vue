<script setup>
import SvgIcon from '@/components/ui/SvgIcon.vue'
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { MOCK_DEMO_PASSWORDS } from '@/api/mockDb'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const loginInput = ref('')
const passwordInput = ref('')
const showPassword = ref(false)
const localError = ref('')

// Швидке заповнення тестовими обліковими записами
const fillCredentials = (mockUser) => {
  loginInput.value = mockUser.login
  passwordInput.value = MOCK_DEMO_PASSWORDS[mockUser.login] ?? ''
  localError.value = ''
}

const handleSubmit = async () => {
  localError.value = ''

  if (!loginInput.value.trim()) {
    localError.value = 'Введіть логін'
    return
  }
  if (!passwordInput.value) {
    localError.value = 'Введіть пароль'
    return
  }

  try {
    // Відправляємо логін та пароль у store -> API заглушку
    await authStore.login({
      login: loginInput.value.trim(),
      password: passwordInput.value
    })

    // При успішному отриманні JWT перенаправляємо на цільову сторінку або на головну
    const redirectPath = route.query.redirect ? String(route.query.redirect) : '/'
    router.push(redirectPath)
  } catch (err) {
    // Помилка авторизації (401 / невірні дані)
    localError.value = err.message || 'Не вдалося виконати вхід'
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-ink-cool-100 via-ink-50 to-accent-50/40">
    <div class="w-full max-w-md bg-surface/90 backdrop-blur-xl border border-ink-cool-200/80 shadow-[0_10px_35px_color-mix(in_srgb,var(--color-ink-black)_7%,transparent)] rounded-3xl p-8 sm:p-10 transition-all">
      
      <!-- Логотип та заголовок -->
      <div class="text-center mb-8">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent-500/10 text-accent-600 mb-4 border border-accent-200/50 shadow-inner">
          <SvgIcon name="lock" class="w-8 h-8" />
        </div>
        <h1 class="text-3xl font-semibold text-ink-cool-800 font-serif italic mb-1">
          Суми Електроавтотранс
        </h1>
        <p class="text-sm text-text-muted font-medium">
          Вхід до інформаційно-диспетчерської системи
        </p>
      </div>

      <!-- Повідомлення про помилку -->
      <div
        v-if="localError || authStore.errorMessage"
        class="mb-6 p-4 rounded-xl bg-danger-50 border border-danger-200/80 text-danger-700 text-sm flex items-start gap-3 animate-shake"
      >
        <SvgIcon name="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5 text-danger-500" />
        <div>
          <span class="font-semibold">Помилка входу:</span> {{ localError || authStore.errorMessage }}
        </div>
      </div>

      <!-- Форма входу -->
      <form @submit.prevent="handleSubmit" class="space-y-5">
        <div>
          <label class="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
            Логін
          </label>
          <div class="relative">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-text-subtle">
              <SvgIcon name="user" class="w-5 h-5" />
            </div>
            <input
              v-model="loginInput"
              type="text"
              autocomplete="username"
              placeholder="Введіть логін"
              class="w-full pl-11 pr-4 py-3 rounded-xl border border-border focus:border-accent-500 focus:ring-4 focus:ring-accent-500/10 transition-all outline-none text-ink-cool-800 text-sm bg-surface-subtle/50 hover:bg-surface"
            />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
            Пароль
          </label>
          <div class="relative">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-text-subtle">
              <SvgIcon name="lock" class="w-5 h-5" />
            </div>
            <input
              v-model="passwordInput"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="••••••••"
              class="w-full pl-11 pr-11 py-3 rounded-xl border border-border focus:border-accent-500 focus:ring-4 focus:ring-accent-500/10 transition-all outline-none text-ink-cool-800 text-sm bg-surface-subtle/50 hover:bg-surface"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute inset-y-0 right-0 pr-3.5 flex items-center text-text-subtle hover:text-text-secondary transition"
              tabindex="-1"
            >
              <SvgIcon name="eye" v-if="!showPassword" class="w-5 h-5" />
              <SvgIcon name="eye-slash" v-else class="w-5 h-5" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          :disabled="authStore.isLoading"
          class="w-full py-3.5 px-4 rounded-xl bg-ink-cool-800 hover:bg-ink-cool-900 active:scale-[0.99] text-on-solid font-medium shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          <SvgIcon name="spinner" v-if="authStore.isLoading" class="animate-spin -ml-1 mr-2 h-4 w-4 text-on-solid" />
          <span>{{ authStore.isLoading ? 'Перевірка даних...' : 'Увійти в систему' }}</span>
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-4px); }
  40%, 80% { transform: translateX(4px); }
}
.animate-shake {
  animation: shake 0.3s ease-in-out;
}
</style>
