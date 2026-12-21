<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import SvgIcon from '@/components/ui/SvgIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useUsersStore } from '@/stores/users'
import { User, isReservedLogin, MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/models/user'
import { ROLES, ROLE_LABELS } from '@/auth/permissions'

const router = useRouter()
const authStore = useAuthStore()
const usersStore = useUsersStore()

// --- Форма (створення / редагування) ---
type FormState = { firstName: string; lastName: string; login: string; password: string; passwordConfirm: string; email: string; currentPassword: string }
const emptyForm = (): FormState => ({ firstName: '', lastName: '', login: '', password: '', passwordConfirm: '', email: '', currentPassword: '' })

const isFormOpen = ref(false)
const editingUser = ref<User | null>(null) // null — створення нового
const isSubmitting = ref(false)
const showPassword = ref(false)
const form = ref<FormState>(emptyForm())
const fieldErrors = ref<Record<string, string>>({})
const formError = ref('')
const successMessage = ref('')
const firstNameInput = ref<HTMLInputElement | null>(null)

const isEditMode = computed(() => editingUser.value !== null)
const isEditingSelf = computed(() => isEditMode.value && isSelf(editingUser.value as User))
const formRole = computed(() => editingUser.value?.role || ROLES.DISPATCHER)
// Логін системного адміністратора (зарезервований) не редагується
const isLoginLocked = computed(() => isEditMode.value && isReservedLogin(editingUser.value?.login))
const showPasswordConfirm = computed(() => !isEditMode.value || form.value.password.length > 0)

// Зміна власного логіна чи пароля підтверджується поточним паролем
const needsCurrentPassword = computed(() =>
  isEditingSelf.value &&
  (form.value.password.length > 0 || form.value.login.trim() !== editingUser.value?.login)
)

const resetForm = () => {
  form.value = emptyForm()
  fieldErrors.value = {}
  formError.value = ''
  showPassword.value = false
}

const focusForm = async () => {
  await nextTick()
  firstNameInput.value?.focus()
  firstNameInput.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const openCreateForm = () => {
  resetForm()
  editingUser.value = null
  successMessage.value = ''
  isFormOpen.value = true
  focusForm()
}

const openEditForm = (u: User) => {
  resetForm()
  editingUser.value = u
  form.value = { ...emptyForm(), firstName: u.firstName, lastName: u.lastName, login: u.login, email: u.email }
  successMessage.value = ''
  pendingDeleteId.value = null
  isFormOpen.value = true
  focusForm()
}

const closeForm = () => {
  isFormOpen.value = false
  editingUser.value = null
  resetForm()
}

const submitForm = async () => {
  formError.value = ''
  const target = editingUser.value
  const candidate = new User(
    target?.id ?? null,
    form.value.login.trim(),
    form.value.firstName.trim(),
    form.value.lastName.trim(),
    formRole.value,
    form.value.email.trim(),
    form.value.password
  )

  const { errors } = candidate.validate({
    requirePassword: !target,
    originalLogin: target ? target.login : null
  })
  if (!errors.password && showPasswordConfirm.value && form.value.password !== form.value.passwordConfirm) {
    errors.passwordConfirm = 'Паролі не збігаються'
  }
  const loginKey = candidate.login.toLowerCase()
  if (!errors.login && usersStore.users.some(u => u.login.toLowerCase() === loginKey && u.id !== target?.id)) {
    errors.login = 'Користувач з таким логіном уже існує'
  }
  if (needsCurrentPassword.value && !form.value.currentPassword) {
    errors.currentPassword = 'Введіть поточний пароль для підтвердження'
  }
  fieldErrors.value = errors
  if (Object.keys(errors).length > 0) return

  isSubmitting.value = true
  try {
    if (target) {
      const saved = await usersStore.updateUser(target.id, candidate, {
        currentPassword: needsCurrentPassword.value ? form.value.currentPassword : ''
      })
      const pwNote = candidate.password ? ' Пароль змінено.' : ''
      successMessage.value = `Дані користувача «${saved.name}» збережено.${pwNote}`
    } else {
      const created = await usersStore.addUser(candidate)
      successMessage.value = `Користувача «${created.name}» створено. Логін для входу: ${created.login}`
    }
    closeForm()
  } catch (err: any) {
    const msg = String(err?.message || '')
    if (err?.status === 409 || (err?.status === 403 && msg.includes('Логін'))) {
      fieldErrors.value = { ...fieldErrors.value, login: msg }
    } else if (err?.status === 400) {
      const field = msg.includes('Пароль') ? 'password' : 'login'
      fieldErrors.value = { ...fieldErrors.value, [field]: msg }
    } else if (err?.status === 403 && needsCurrentPassword.value) {
      fieldErrors.value = { ...fieldErrors.value, currentPassword: err.message }
    } else {
      formError.value = err?.message || 'Не вдалося зберегти користувача'
    }
  } finally {
    isSubmitting.value = false
  }
}

// --- Список ---
const sortedUsers = computed(() =>
  [...usersStore.users].sort((a, b) => {
    if (a.role !== b.role) return a.role === ROLES.ADMIN ? -1 : b.role === ROLES.ADMIN ? 1 : a.role.localeCompare(b.role)
    return a.name.localeCompare(b.name, 'uk')
  })
)

function isSelf(u: User) {
  return String(u.id) === String(authStore.currentUser?.id)
}
const canDelete = (u: User) => !isSelf(u) && u.role !== ROLES.ADMIN

const roleBadgeClass = (role: string) => {
  if (role === ROLES.ADMIN) return 'bg-amber-50 text-amber-800 border-amber-200'
  if (role === ROLES.DISPATCHER) return 'bg-teal-50 text-teal-800 border-teal-200'
  return 'bg-gray-50 text-gray-700 border-gray-200'
}

const inputClass = (field: string, extra = '') => [
  'h-10 px-3 rounded-xl border bg-white text-sm outline-none focus:ring-2 focus:ring-teal-500/30 transition',
  fieldErrors.value[field] ? 'border-red-400' : 'border-gray-300 focus:border-teal-500',
  extra
]

// Видалення з підтвердженням прямо в рядку
const pendingDeleteId = ref<number | null>(null)
const deletingId = ref<number | null>(null)
const listError = ref('')

const deleteUser = async (u: User) => {
  listError.value = ''
  deletingId.value = u.id
  try {
    await usersStore.deleteUser(u.id)
    successMessage.value = ''
    if (editingUser.value?.id === u.id) closeForm()
  } catch (err: any) {
    listError.value = err?.message || 'Не вдалося видалити користувача'
  } finally {
    deletingId.value = null
    pendingDeleteId.value = null
  }
}

onMounted(() => {
  usersStore.fetchUsers().catch(() => {})
})
</script>

<template>
  <div class="min-h-screen bg-gray-50/50 px-4 sm:px-6 pb-20">
    <div class="w-full max-w-5xl mx-auto pt-6">

      <!-- Шапка -->
      <div class="flex flex-wrap items-center gap-4 mb-8">
        <button
          type="button"
          @click="router.push('/')"
          title="На головну"
          class="flex flex-shrink-0 items-center justify-center w-11 h-11 rounded-full bg-white/55 backdrop-blur-xl border border-[rgb(222,222,227)] shadow-[0_8px_8px_rgba(31,38,135,0.04),_inset_0_1px_1px_rgba(255,255,255,0.6)] hover:bg-red-50/70 hover:border-red-300/80 hover:text-red-600 hover:scale-105 active:scale-95 text-gray-700 transition-all duration-300 cursor-pointer"
        >
          <SvgIcon name="arrow-left" class="w-5 h-5" />
        </button>

        <div class="flex-1 min-w-[200px]">
          <h1 class="text-2xl font-bold text-gray-900">Користувачі системи</h1>
          <p class="text-sm text-gray-500 mt-0.5">Облікові записи працівників служби руху. Доступно лише адміністратору.</p>
        </div>

        <button
          v-if="!isFormOpen || isEditMode"
          type="button"
          @click="openCreateForm"
          class="flex items-center gap-2 h-11 pl-3.5 pr-4 rounded-full bg-teal-600 text-white text-sm font-medium shadow-sm hover:bg-teal-700 active:scale-95 transition-all cursor-pointer"
        >
          <SvgIcon name="user-add" class="w-5 h-5" />
          Додати користувача
        </button>
      </div>

      <!-- Повідомлення про успіх -->
      <div
        v-if="successMessage"
        class="mb-6 flex items-start justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800"
        role="status"
      >
        <span>{{ successMessage }}</span>
        <button type="button" @click="successMessage = ''" class="text-teal-600 hover:text-teal-900 cursor-pointer" title="Закрити">✕</button>
      </div>

      <!-- Форма створення / редагування -->
      <form
        v-if="isFormOpen"
        @submit.prevent="submitForm"
        class="mb-8 bg-white border rounded-2xl shadow-xs p-5 sm:p-6"
        :class="isEditMode ? 'border-amber-300' : 'border-gray-200'"
        novalidate
      >
        <div class="flex items-center gap-3 mb-5">
          <div
            class="w-10 h-10 rounded-xl flex items-center justify-center"
            :class="isEditMode ? 'bg-amber-500/10 text-amber-700' : 'bg-teal-500/10 text-teal-700'"
          >
            <SvgIcon :name="isEditMode ? 'pencil' : 'user-add'" class="w-5 h-5" />
          </div>
          <div>
            <h2 class="text-lg font-semibold text-gray-900">
              <template v-if="isEditMode">
                Редагування: {{ editingUser?.name }}
                <span v-if="isEditingSelf" class="text-sm font-normal text-gray-400">(ваш обліковий запис)</span>
              </template>
              <template v-else>Новий користувач</template>
            </h2>
            <p class="text-xs text-gray-500">
              Роль: <span class="inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold" :class="roleBadgeClass(formRole)">{{ ROLE_LABELS[formRole] || formRole }}</span>
              <template v-if="isEditMode"> — роль не змінюється</template>
              <template v-else> — права адміністратора не надаються</template>
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">Ім'я *</span>
            <input ref="firstNameInput" v-model="form.firstName" type="text" autocomplete="off" placeholder="Напр. Олена" :class="inputClass('firstName')" />
            <span v-if="fieldErrors.firstName" class="text-xs text-red-600">{{ fieldErrors.firstName }}</span>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">Прізвище *</span>
            <input v-model="form.lastName" type="text" autocomplete="off" placeholder="Напр. Коваленко" :class="inputClass('lastName')" />
            <span v-if="fieldErrors.lastName" class="text-xs text-red-600">{{ fieldErrors.lastName }}</span>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">Логін *</span>
            <input
              v-model="form.login"
              type="text"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              placeholder="напр. kovalenko"
              :readonly="isLoginLocked"
              :class="inputClass('login', isLoginLocked ? 'font-mono bg-gray-100 text-gray-500 cursor-not-allowed' : 'font-mono')"
            />
            <span v-if="fieldErrors.login" class="text-xs text-red-600">{{ fieldErrors.login }}</span>
            <span v-else-if="isLoginLocked" class="text-xs text-gray-500">Логін системного адміністратора не змінюється</span>
            <span v-else class="text-xs text-gray-400">3–32 символи, з латинської літери; цифри та . _ - (не поспіль і не в кінці)</span>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">Email</span>
            <input v-model="form.email" type="email" autocomplete="off" placeholder="необов'язково" :class="inputClass('email')" />
            <span v-if="fieldErrors.email" class="text-xs text-red-600">{{ fieldErrors.email }}</span>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">{{ isEditMode ? 'Новий пароль' : 'Пароль *' }}</span>
            <div class="relative">
              <input
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                :placeholder="isEditMode ? 'Залиште порожнім, щоб не змінювати' : `Щонайменше ${MIN_PASSWORD_LENGTH} символів`"
                :class="inputClass('password', 'w-full pr-10')"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                :title="showPassword ? 'Сховати пароль' : 'Показати пароль'"
                class="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <SvgIcon :name="showPassword ? 'eye-slash' : 'eye'" class="w-4 h-4" />
              </button>
            </div>
            <span v-if="fieldErrors.password" class="text-xs text-red-600">{{ fieldErrors.password }}</span>
            <span v-else class="text-xs text-gray-400">{{ MIN_PASSWORD_LENGTH }}–{{ MAX_PASSWORD_LENGTH }} символів, хоча б одна літера й одна цифра, без пробілів, не збігається з логіном</span>
          </label>

          <label v-if="showPasswordConfirm" class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">Повторіть пароль *</span>
            <input
              v-model="form.passwordConfirm"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              placeholder="Ще раз той самий пароль"
              :class="inputClass('passwordConfirm')"
            />
            <span v-if="fieldErrors.passwordConfirm" class="text-xs text-red-600">{{ fieldErrors.passwordConfirm }}</span>
          </label>

          <label v-if="needsCurrentPassword" class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">Поточний пароль *</span>
            <input
              v-model="form.currentPassword"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="Підтвердьте зміну логіна чи пароля"
              :class="inputClass('currentPassword')"
            />
            <span v-if="fieldErrors.currentPassword" class="text-xs text-red-600">{{ fieldErrors.currentPassword }}</span>
          </label>
        </div>

        <p v-if="formError" class="mt-4 text-sm text-red-600">{{ formError }}</p>

        <div class="flex flex-wrap justify-end gap-2 mt-6">
          <button
            type="button"
            @click="closeForm"
            class="h-10 px-4 rounded-full border border-gray-300 bg-white text-sm text-gray-700 hover:bg-gray-50 active:scale-95 transition cursor-pointer"
          >
            Скасувати
          </button>
          <button
            type="submit"
            :disabled="isSubmitting"
            class="h-10 px-5 rounded-full bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 disabled:cursor-wait active:scale-95 transition cursor-pointer"
          >
            <template v-if="isSubmitting">Збереження…</template>
            <template v-else>{{ isEditMode ? 'Зберегти' : 'Створити' }}</template>
          </button>
        </div>
      </form>

      <!-- Список користувачів -->
      <div class="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <h2 class="text-sm font-semibold text-gray-800">Облікові записи</h2>
          <span class="text-xs text-gray-500 tabular-nums">{{ usersStore.users.length }}</span>
        </div>

        <p v-if="listError" class="px-5 py-3 text-sm text-red-600 border-b border-red-100 bg-red-50/60">{{ listError }}</p>

        <div v-if="usersStore.isLoading && usersStore.users.length === 0" class="px-5 py-10 text-center text-sm text-gray-500">
          Завантаження…
        </div>
        <div v-else-if="usersStore.loadError" class="px-5 py-10 text-center text-sm text-red-600">
          {{ usersStore.loadError }}
        </div>
        <div v-else-if="usersStore.users.length === 0" class="px-5 py-10 flex flex-col items-center gap-2 text-sm text-gray-500">
          <SvgIcon name="empty-chart" class="w-6 h-6 text-gray-300" />
          Користувачів ще немає
        </div>

        <ul v-else class="divide-y divide-gray-100">
          <li
            v-for="u in sortedUsers"
            :key="u.id"
            class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors"
            :class="editingUser?.id === u.id ? 'bg-amber-50/50' : ''"
          >
            <div class="w-9 h-9 rounded-full flex-shrink-0 bg-teal-500/15 text-teal-700 font-semibold flex items-center justify-center text-xs">
              {{ (u.name || u.login).trim().charAt(0).toUpperCase() }}
            </div>

            <div class="flex-1 min-w-[180px]">
              <div class="text-sm font-medium text-gray-900">
                {{ u.name }}
                <span v-if="isSelf(u)" class="ml-1 text-xs font-normal text-gray-400">(ви)</span>
              </div>
              <div class="text-xs text-gray-500">
                <span class="font-mono">{{ u.login }}</span>
                <span v-if="u.email"> · {{ u.email }}</span>
              </div>
            </div>

            <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold" :class="roleBadgeClass(u.role)">
              {{ ROLE_LABELS[u.role] || u.role }}
            </span>

            <div class="w-[150px] flex justify-end items-center gap-1">
              <div v-if="pendingDeleteId === u.id" class="flex items-center gap-1.5">
                <span class="text-xs text-gray-600">Видалити?</span>
                <button
                  type="button"
                  @click="deleteUser(u)"
                  :disabled="deletingId === u.id"
                  class="h-7 px-2.5 rounded-full bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                >Так</button>
                <button
                  type="button"
                  @click="pendingDeleteId = null"
                  class="h-7 px-2.5 rounded-full border border-gray-300 text-xs text-gray-700 hover:bg-gray-50 cursor-pointer"
                >Ні</button>
              </div>
              <template v-else>
                <button
                  type="button"
                  @click="openEditForm(u)"
                  title="Редагувати користувача"
                  class="p-2 rounded-full text-gray-400 hover:text-amber-700 hover:bg-amber-50 transition cursor-pointer"
                >
                  <SvgIcon name="pencil" class="w-4 h-4" />
                </button>
                <button
                  v-if="canDelete(u)"
                  type="button"
                  @click="pendingDeleteId = u.id"
                  title="Видалити користувача"
                  class="p-2 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                >
                  <SvgIcon name="trash" class="w-4 h-4" />
                </button>
              </template>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
