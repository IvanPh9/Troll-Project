<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useWorkModesStore } from '@/stores/workModes'
import { useConstraintsStore } from '@/stores/constraints'
import { useAuthStore } from '@/stores/auth'
import { PERMISSIONS } from '@/auth/permissions.js'
import {
  createEmptyWorkMode,
  validateWorkMode,
  normalizeWorkMode,
  MAX_LUNCHES,
  MAX_SHIFTS
} from '@/models/workMode.js'
import SvgIcon from '@/components/ui/SvgIcon.vue'

const workModesStore = useWorkModesStore()
const constraintsStore = useConstraintsStore()
const authStore = useAuthStore()

const { workModes } = storeToRefs(workModesStore)
const { constraints } = storeToRefs(constraintsStore)

// Керувати режимами може лише адміністратор; диспетчер бачить їх у режимі читання
const canManage = computed(() => authStore.can(PERMISSIONS.WORK_MODES_MANAGE))

const successMessage = ref('')
let successTimer: ReturnType<typeof setTimeout> | null = null
const showSuccess = (text: string) => {
  successMessage.value = text
  if (successTimer) clearTimeout(successTimer)
  successTimer = setTimeout(() => { successMessage.value = '' }, 3000)
}

// === ФОРМА СТВОРЕННЯ / РЕДАГУВАННЯ ===
const isFormOpen = ref(false)
const editingId = ref<number | null>(null)
const form = ref<any>(createEmptyWorkMode())
const errors = ref<Record<string, string>>({})
const formError = ref('')
const isSaving = ref(false)

const openCreate = () => {
  editingId.value = null
  form.value = createEmptyWorkMode()
  errors.value = {}
  formError.value = ''
  isFormOpen.value = true
}

const openEdit = (mode: any) => {
  editingId.value = mode.id
  form.value = JSON.parse(JSON.stringify(mode))
  if (!form.value.isLunchRequired && !form.value.lunchesCount) form.value.lunchesCount = 1
  errors.value = {}
  formError.value = ''
  isFormOpen.value = true
}

const closeForm = () => {
  if (isSaving.value) return
  isFormOpen.value = false
}

const addShift = () => {
  const shifts = form.value.shiftIntervals
  const last = shifts[shifts.length - 1]
  shifts.push({
    shiftIntervalId: null,
    shiftNumber: shifts.length + 1,
    startTime: last?.endTime || '05:00',
    endTime: last ? '22:00' : '14:00'
  })
}

const removeShift = (idx: number) => {
  form.value.shiftIntervals.splice(idx, 1)
}

const saveForm = async () => {
  formError.value = ''
  const others = workModes.value.filter(m => m.id !== editingId.value)
  const candidate = { ...form.value, id: editingId.value }
  const { isValid, errors: found } = validateWorkMode(candidate, others)
  errors.value = found
  if (!isValid) return

  const payload = normalizeWorkMode(candidate)
  isSaving.value = true
  try {
    if (editingId.value === null) {
      await workModesStore.addWorkMode(payload)
      showSuccess(`Режим «${payload.name}» створено`)
    } else {
      await workModesStore.updateWorkMode(editingId.value, payload)
      showSuccess(`Режим «${payload.name}» збережено`)
    }
    isFormOpen.value = false
  } catch (err: any) {
    if (err?.status === 409) errors.value = { modeCode: err.message }
    else formError.value = err?.message || 'Не вдалося зберегти режим'
  } finally {
    isSaving.value = false
  }
}

// === ВИДАЛЕННЯ ===
const deletingId = ref<number | null>(null)
const deleteError = ref<Record<number, string>>({})

const routesUsing = (id: number) => workModesStore.findRoutesUsingWorkMode(id)

const askDelete = (mode: any) => {
  deleteError.value = {}
  const used = routesUsing(mode.id)
  if (used.length) {
    const numbers = used.map(r => `№${r.number}`).join(', ')
    deleteError.value = { [mode.id]: `Використовується в маршрутах: ${numbers}. Спершу приберіть випуски цього режиму в конструкторі.` }
    return
  }
  deletingId.value = mode.id
}

const confirmDelete = async (mode: any) => {
  try {
    await workModesStore.deleteWorkMode(mode.id)
    showSuccess(`Режим «${mode.name}» видалено`)
  } catch (err: any) {
    deleteError.value = { [mode.id]: err?.message || 'Не вдалося видалити режим' }
  } finally {
    deletingId.value = null
  }
}

const inputClass = (field: string) => [
  'w-full px-3 py-2 rounded-xl border text-sm text-gray-800 outline-none transition-colors bg-white disabled:bg-gray-50 disabled:text-gray-400',
  errors.value[field] ? 'border-red-300 focus:border-red-400' : 'border-gray-200 focus:border-blue-400'
]
</script>

<template>
  <div class="flex-1 flex flex-col p-6 w-full max-w-7xl mx-auto mt-14 pb-20">
    <div class="mb-8 pb-4 border-b border-gray-200 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="text-2xl font-bold text-gray-900">Режими роботи та глобальні константи</h2>
        <p class="text-gray-500 text-sm mt-1">
          Довідник режимів праці водіїв (`workmodes` / `shiftintervals`) та нормативних обмежень підприємства (`globalconstraints`).
        </p>
      </div>
      <button
        v-if="canManage"
        @click="openCreate"
        class="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-5 rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-2 cursor-pointer border-none"
      >
        <SvgIcon name="plus" class="h-4 w-4" />
        <span>Додати режим</span>
      </button>
    </div>

    <transition name="fade">
      <div v-if="successMessage" class="mb-6 px-4 py-2.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm">
        {{ successMessage }}
      </div>
    </transition>

    <!-- Режими роботи -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
      <div
        v-for="mode in workModes"
        :key="mode.id"
        class="group bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between"
      >
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              Код: {{ mode.modeCode }}
            </span>
            <span class="text-xs text-gray-500">
              Водіїв на випуск: <strong class="text-gray-800">{{ mode.driversCount }}</strong>
            </span>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 mb-1">{{ mode.name }}</h3>
          <p class="text-xs text-gray-500 mb-4">{{ mode.description }}</p>

          <div class="space-y-1.5 text-xs text-gray-600 border-t border-gray-100 pt-3">
            <div class="flex justify-between">
              <span>Обід обов'язковий:</span>
              <span class="font-medium text-gray-900">
                {{ mode.isLunchRequired ? `Так (${mode.lunchesCount})` : 'Ні' }}
              </span>
            </div>
            <div v-if="mode.isLunchRequired" class="flex justify-between">
              <span>Тривалість обіду:</span>
              <span class="font-medium text-gray-900">{{ mode.minLunchDuration }}–{{ mode.maxLunchDuration }} хв</span>
            </div>
            <div class="flex justify-between">
              <span>Мін. відстій:</span>
              <span class="font-medium text-gray-900">{{ mode.minBreakDuration }} хв</span>
            </div>
          </div>
        </div>

        <div v-if="mode.shiftIntervals?.length" class="mt-4 pt-3 border-t border-gray-100">
          <div class="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
            Інтервали змін
          </div>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="si in mode.shiftIntervals"
              :key="si.shiftIntervalId"
              class="px-2.5 py-1 rounded-md bg-gray-50 border border-gray-200 text-xs font-mono text-gray-700"
            >
              Зміна {{ si.shiftNumber }}: {{ si.startTime }}–{{ si.endTime }}
            </span>
          </div>
        </div>

        <!-- Дії адміністратора -->
        <div v-if="canManage" class="mt-4 pt-3 border-t border-gray-100">
          <div v-if="deletingId === mode.id" class="flex items-center justify-between gap-2 text-xs">
            <span class="text-gray-700 font-medium">Видалити режим?</span>
            <div class="flex gap-1.5">
              <button @click="confirmDelete(mode)" class="px-3 py-1 rounded-lg bg-red-500 hover:bg-red-600 text-white font-semibold cursor-pointer border-none">Так</button>
              <button @click="deletingId = null" class="px-3 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold cursor-pointer border-none">Ні</button>
            </div>
          </div>
          <div v-else class="flex justify-end gap-1">
            <button @click="openEdit(mode)" class="p-1.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-all cursor-pointer bg-transparent border-none" title="Редагувати режим">
              <SvgIcon name="pencil" class="h-4 w-4" />
            </button>
            <button @click="askDelete(mode)" class="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-all cursor-pointer bg-transparent border-none" title="Видалити режим">
              <SvgIcon name="trash" class="h-4 w-4" />
            </button>
          </div>
          <p v-if="deleteError[mode.id]" class="mt-2 text-xs text-red-600">{{ deleteError[mode.id] }}</p>
        </div>
      </div>
    </div>

    <!-- Глобальні константи -->
    <div class="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
      <div class="px-5 py-4 border-b border-gray-100 bg-gray-50/70">
        <h3 class="text-base font-semibold text-gray-900">Глобальні константи системи</h3>
      </div>
      <div class="divide-y divide-gray-100">
        <div
          v-for="item in constraints"
          :key="item.constraintCode"
          class="px-5 py-3 flex items-center justify-between text-sm hover:bg-gray-50/50 transition"
        >
          <div>
            <div class="font-medium text-gray-800">{{ item.description }}</div>
            <div class="text-xs font-mono text-gray-400">{{ item.constraintCode }}</div>
          </div>
          <div class="px-3 py-1 rounded-lg bg-slate-100 text-slate-800 font-mono font-semibold text-xs">
            {{ item.value }} {{ item.unit === 'min' ? 'хв' : item.unit === 'hours' ? 'год' : 'шт' }}
          </div>
        </div>
      </div>
    </div>

    <!-- МОДАЛКА СТВОРЕННЯ / РЕДАГУВАННЯ РЕЖИМУ -->
    <transition
      enter-active-class="transition ease-out duration-300"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isFormOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" @click.self="closeForm">
        <form
          class="bg-white rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-gray-100"
          novalidate
          @submit.prevent="saveForm"
          @keydown.esc="closeForm"
        >
          <div class="flex items-start justify-between pb-4 mb-5 border-b border-gray-100">
            <div>
              <h3 class="text-lg font-bold text-gray-900">{{ editingId === null ? 'Новий режим роботи' : 'Редагування режиму' }}</h3>
              <p class="text-xs text-gray-500 mt-0.5">Параметри режиму та інтервали змін</p>
            </div>
            <button type="button" @click="closeForm" class="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full cursor-pointer bg-transparent border-none" aria-label="Закрити">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div class="space-y-4">
            <!-- Код + назва -->
            <div class="grid grid-cols-3 gap-3">
              <label class="block">
                <span class="text-xs font-semibold text-gray-600">Код</span>
                <input v-model="form.modeCode" type="text" maxlength="10" :class="inputClass('modeCode')" placeholder="1">
                <span v-if="errors.modeCode" class="block mt-1 text-[11px] text-red-600">{{ errors.modeCode }}</span>
              </label>
              <label class="block col-span-2">
                <span class="text-xs font-semibold text-gray-600">Назва</span>
                <input v-model="form.name" type="text" maxlength="50" :class="inputClass('name')" placeholder="Наприклад: Змінний">
                <span v-if="errors.name" class="block mt-1 text-[11px] text-red-600">{{ errors.name }}</span>
              </label>
            </div>

            <label class="block">
              <span class="text-xs font-semibold text-gray-600">Опис <span class="font-normal text-gray-400">(необов'язково)</span></span>
              <textarea v-model="form.description" rows="2" maxlength="200" :class="inputClass('description')" placeholder="Умови роботи водіїв"></textarea>
              <span v-if="errors.description" class="block mt-1 text-[11px] text-red-600">{{ errors.description }}</span>
            </label>

            <!-- Водії + відстій -->
            <div class="grid grid-cols-2 gap-3">
              <label class="block">
                <span class="text-xs font-semibold text-gray-600">Водіїв на випуск</span>
                <input v-model.number="form.driversCount" type="number" min="1" step="1" :class="inputClass('driversCount')">
                <span v-if="errors.driversCount" class="block mt-1 text-[11px] text-red-600">{{ errors.driversCount }}</span>
              </label>
              <label class="block">
                <span class="text-xs font-semibold text-gray-600">Мін. відстій, хв</span>
                <input v-model.number="form.minBreakDuration" type="number" min="0" max="60" :class="inputClass('minBreakDuration')">
                <span v-if="errors.minBreakDuration" class="block mt-1 text-[11px] text-red-600">{{ errors.minBreakDuration }}</span>
              </label>
            </div>

            <!-- Обіди -->
            <div class="rounded-2xl border border-gray-100 bg-gray-50/60 p-4 space-y-3">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input v-model="form.isLunchRequired" type="checkbox" class="w-4 h-4 accent-blue-600">
                <span class="text-sm font-medium text-gray-800">Обід обов'язковий</span>
              </label>
              <div class="grid grid-cols-3 gap-3">
                <label class="block">
                  <span class="text-xs font-semibold text-gray-600">Кількість</span>
                  <select v-model.number="form.lunchesCount" :disabled="!form.isLunchRequired" :class="inputClass('lunchesCount')">
                    <option v-for="n in MAX_LUNCHES" :key="n" :value="n">{{ n }}</option>
                  </select>
                  <span v-if="errors.lunchesCount" class="block mt-1 text-[11px] text-red-600">{{ errors.lunchesCount }}</span>
                </label>
                <label class="block">
                  <span class="text-xs font-semibold text-gray-600">Мін., хв</span>
                  <input v-model.number="form.minLunchDuration" type="number" min="1" :disabled="!form.isLunchRequired" :class="inputClass('minLunchDuration')">
                  <span v-if="errors.minLunchDuration" class="block mt-1 text-[11px] text-red-600">{{ errors.minLunchDuration }}</span>
                </label>
                <label class="block">
                  <span class="text-xs font-semibold text-gray-600">Макс., хв</span>
                  <input v-model.number="form.maxLunchDuration" type="number" min="1" :disabled="!form.isLunchRequired" :class="inputClass('maxLunchDuration')">
                  <span v-if="errors.maxLunchDuration" class="block mt-1 text-[11px] text-red-600">{{ errors.maxLunchDuration }}</span>
                </label>
              </div>
            </div>

            <!-- Інтервали змін -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-semibold text-gray-600">Інтервали змін</span>
                <button
                  v-if="form.shiftIntervals.length < MAX_SHIFTS"
                  type="button"
                  @click="addShift"
                  class="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer bg-transparent border-none"
                >
                  <SvgIcon name="plus" class="w-3.5 h-3.5" /> Додати зміну
                </button>
              </div>
              <div class="space-y-2">
                <div v-for="(si, idx) in form.shiftIntervals" :key="idx">
                  <div class="flex items-center gap-2">
                    <span class="w-16 flex-shrink-0 text-xs font-medium text-gray-500">Зміна {{ idx + 1 }}</span>
                    <input v-model="si.startTime" type="time" :class="inputClass(`shift-${idx}`)" aria-label="Початок зміни">
                    <span class="text-gray-400">–</span>
                    <input v-model="si.endTime" type="time" :class="inputClass(`shift-${idx}`)" aria-label="Кінець зміни">
                    <button
                      type="button"
                      @click="removeShift(idx)"
                      :disabled="form.shiftIntervals.length <= 1"
                      class="p-1.5 flex-shrink-0 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer bg-transparent border-none disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Прибрати зміну"
                    >
                      <SvgIcon name="trash" class="h-4 w-4" />
                    </button>
                  </div>
                  <span v-if="errors[`shift-${idx}`]" class="block mt-1 ml-[4.5rem] text-[11px] text-red-600">{{ errors[`shift-${idx}`] }}</span>
                </div>
              </div>
              <span v-if="errors.shifts" class="block mt-1.5 text-[11px] text-red-600">{{ errors.shifts }}</span>
            </div>

            <p v-if="formError" class="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{{ formError }}</p>
          </div>

          <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-gray-100">
            <button type="button" @click="closeForm" class="px-5 py-2 rounded-lg bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-sm font-medium cursor-pointer">Скасувати</button>
            <button type="submit" :disabled="isSaving" class="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium cursor-pointer border-none">
              {{ isSaving ? 'Збереження…' : (editingId === null ? 'Створити' : 'Зберегти') }}
            </button>
          </div>
        </form>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
