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
import PageHeader from '@/components/ui/PageHeader.vue'
import PrimaryButton from '@/components/ui/PrimaryButton.vue'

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
  'w-full px-3 py-2 rounded-xl border text-sm text-text-strong outline-none transition-colors bg-surface disabled:bg-surface-subtle disabled:text-text-subtle',
  errors.value[field] ? 'border-danger-strong focus:border-danger-strong' : 'border-border focus:border-accent-strong'
]
</script>

<template>
  <div class="flex-1 flex flex-col w-full pb-20">
    <PageHeader
      title="Режими роботи та глобальні константи"
      subtitle="Довідник режимів праці водіїв, інтервалів змін і нормативних обмежень підприємства."
    >
      <template #actions>
        <PrimaryButton v-if="canManage" @click="openCreate">Додати режим</PrimaryButton>
      </template>
    </PageHeader>

    <transition name="fade">
      <div v-if="successMessage" class="mb-6 px-4 py-2.5 rounded-xl bg-success-soft border border-success-border text-success-text text-sm">
        {{ successMessage }}
      </div>
    </transition>

    <!-- Режими роботи -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
      <div
        v-for="mode in workModes"
        :key="mode.id"
        class="group bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between"
      >
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="px-2.5 py-1 rounded-lg bg-accent-soft border border-accent-border text-accent-text text-xs font-bold">
              Код: {{ mode.modeCode }}
            </span>
            <span class="text-xs text-text-muted">
              Водіїв на випуск: <strong class="text-text-strong">{{ mode.driversCount }}</strong>
            </span>
          </div>
          <h3 class="text-lg font-semibold text-text mb-1">{{ mode.name }}</h3>
          <p class="text-xs text-text-muted mb-4">{{ mode.description }}</p>

          <div class="space-y-1.5 text-xs text-text-secondary border-t border-border-subtle pt-3">
            <div class="flex justify-between">
              <span>Обід обов'язковий:</span>
              <span class="font-medium text-text">
                {{ mode.isLunchRequired ? `Так (${mode.lunchesCount})` : 'Ні' }}
              </span>
            </div>
            <div v-if="mode.isLunchRequired" class="flex justify-between">
              <span>Тривалість обіду:</span>
              <span class="font-medium text-text">{{ mode.minLunchDuration }}–{{ mode.maxLunchDuration }} хв</span>
            </div>
            <div class="flex justify-between">
              <span>Мін. відстій:</span>
              <span class="font-medium text-text">{{ mode.minBreakDuration }} хв</span>
            </div>
          </div>
        </div>

        <div v-if="mode.shiftIntervals?.length" class="mt-4 pt-3 border-t border-border-subtle">
          <div class="text-[11px] font-semibold uppercase tracking-wider text-text-subtle mb-2">
            Інтервали змін
          </div>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="si in mode.shiftIntervals"
              :key="si.shiftIntervalId"
              class="px-2.5 py-1 rounded-md bg-surface-subtle border border-border text-xs font-mono text-text-body"
            >
              Зміна {{ si.shiftNumber }}: {{ si.startTime }}–{{ si.endTime }}
            </span>
          </div>
        </div>

        <!-- Дії адміністратора -->
        <div v-if="canManage" class="mt-4 pt-3 border-t border-border-subtle">
          <div v-if="deletingId === mode.id" class="flex items-center justify-between gap-2 text-xs">
            <span class="text-text-body font-medium">Видалити режим?</span>
            <div class="flex gap-1.5">
              <button @click="confirmDelete(mode)" class="px-3 py-1 rounded-lg bg-danger hover:bg-danger text-on-solid font-semibold cursor-pointer border-none">Так</button>
              <button @click="deletingId = null" class="px-3 py-1 rounded-lg bg-surface-hover hover:bg-surface-pressed text-text-body font-semibold cursor-pointer border-none">Ні</button>
            </div>
          </div>
          <div v-else class="flex justify-end gap-1">
            <button @click="openEdit(mode)" class="p-1.5 text-text-subtle hover:text-text hover:bg-surface-hover rounded-md transition-all cursor-pointer bg-transparent border-none" title="Редагувати режим">
              <SvgIcon name="pencil" class="h-4 w-4" />
            </button>
            <button @click="askDelete(mode)" class="p-1.5 text-danger hover:text-danger-text hover:bg-danger-soft rounded-md transition-all cursor-pointer bg-transparent border-none" title="Видалити режим">
              <SvgIcon name="trash" class="h-4 w-4" />
            </button>
          </div>
          <p v-if="deleteError[mode.id]" class="mt-2 text-xs text-danger">{{ deleteError[mode.id] }}</p>
        </div>
      </div>
    </div>

    <!-- Глобальні константи -->
    <div class="bg-surface border border-border rounded-2xl overflow-hidden shadow-xs">
      <div class="px-5 py-4 border-b border-border-subtle bg-surface-subtle/70">
        <h3 class="text-base font-semibold text-text">Глобальні константи системи</h3>
      </div>
      <div class="divide-y divide-border-subtle">
        <div
          v-for="item in constraints"
          :key="item.constraintCode"
          class="px-5 py-3 flex items-center justify-between text-sm hover:bg-surface-subtle/50 transition"
        >
          <div>
            <div class="font-medium text-text-strong">{{ item.description }}</div>
            <div class="text-xs font-mono text-text-subtle">{{ item.constraintCode }}</div>
          </div>
          <div class="px-3 py-1 rounded-lg bg-surface-hover text-text-strong font-mono font-semibold text-xs">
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
      <div v-if="isFormOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-overlay backdrop-blur-sm" @click.self="closeForm">
        <form
          class="bg-surface rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-border-subtle"
          novalidate
          @submit.prevent="saveForm"
          @keydown.esc="closeForm"
        >
          <div class="flex items-start justify-between pb-4 mb-5 border-b border-border-subtle">
            <div>
              <h3 class="text-lg font-bold text-text">{{ editingId === null ? 'Новий режим роботи' : 'Редагування режиму' }}</h3>
              <p class="text-xs text-text-muted mt-0.5">Параметри режиму та інтервали змін</p>
            </div>
            <button type="button" @click="closeForm" class="p-1.5 text-text-subtle hover:text-text-body hover:bg-surface-hover rounded-full cursor-pointer bg-transparent border-none" aria-label="Закрити">
              <SvgIcon name="close" class="w-5 h-5" />
            </button>
          </div>

          <div class="space-y-4">
            <!-- Код + назва -->
            <div class="grid grid-cols-3 gap-3">
              <label class="block">
                <span class="text-xs font-semibold text-text-secondary">Код</span>
                <input v-model="form.modeCode" type="text" maxlength="10" :class="inputClass('modeCode')" placeholder="1">
                <span v-if="errors.modeCode" class="block mt-1 text-[11px] text-danger">{{ errors.modeCode }}</span>
              </label>
              <label class="block col-span-2">
                <span class="text-xs font-semibold text-text-secondary">Назва</span>
                <input v-model="form.name" type="text" maxlength="50" :class="inputClass('name')" placeholder="Наприклад: Змінний">
                <span v-if="errors.name" class="block mt-1 text-[11px] text-danger">{{ errors.name }}</span>
              </label>
            </div>

            <label class="block">
              <span class="text-xs font-semibold text-text-secondary">Опис <span class="font-normal text-text-subtle">(необов'язково)</span></span>
              <textarea v-model="form.description" rows="2" maxlength="200" :class="inputClass('description')" placeholder="Умови роботи водіїв"></textarea>
              <span v-if="errors.description" class="block mt-1 text-[11px] text-danger">{{ errors.description }}</span>
            </label>

            <!-- Водії + відстій -->
            <div class="grid grid-cols-2 gap-3">
              <label class="block">
                <span class="text-xs font-semibold text-text-secondary">Водіїв на випуск</span>
                <input v-model.number="form.driversCount" type="number" min="1" step="1" :class="inputClass('driversCount')">
                <span v-if="errors.driversCount" class="block mt-1 text-[11px] text-danger">{{ errors.driversCount }}</span>
              </label>
              <label class="block">
                <span class="text-xs font-semibold text-text-secondary">Мін. відстій, хв</span>
                <input v-model.number="form.minBreakDuration" type="number" min="0" max="60" :class="inputClass('minBreakDuration')">
                <span v-if="errors.minBreakDuration" class="block mt-1 text-[11px] text-danger">{{ errors.minBreakDuration }}</span>
              </label>
            </div>

            <!-- Обіди -->
            <div class="rounded-2xl border border-border-subtle bg-surface-subtle/60 p-4 space-y-3">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input v-model="form.isLunchRequired" type="checkbox" class="w-4 h-4 accent-blue-600">
                <span class="text-sm font-medium text-text-strong">Обід обов'язковий</span>
              </label>
              <div class="grid grid-cols-3 gap-3">
                <label class="block">
                  <span class="text-xs font-semibold text-text-secondary">Кількість</span>
                  <select v-model.number="form.lunchesCount" :disabled="!form.isLunchRequired" :class="inputClass('lunchesCount')">
                    <option v-for="n in MAX_LUNCHES" :key="n" :value="n">{{ n }}</option>
                  </select>
                  <span v-if="errors.lunchesCount" class="block mt-1 text-[11px] text-danger">{{ errors.lunchesCount }}</span>
                </label>
                <label class="block">
                  <span class="text-xs font-semibold text-text-secondary">Мін., хв</span>
                  <input v-model.number="form.minLunchDuration" type="number" min="1" :disabled="!form.isLunchRequired" :class="inputClass('minLunchDuration')">
                  <span v-if="errors.minLunchDuration" class="block mt-1 text-[11px] text-danger">{{ errors.minLunchDuration }}</span>
                </label>
                <label class="block">
                  <span class="text-xs font-semibold text-text-secondary">Макс., хв</span>
                  <input v-model.number="form.maxLunchDuration" type="number" min="1" :disabled="!form.isLunchRequired" :class="inputClass('maxLunchDuration')">
                  <span v-if="errors.maxLunchDuration" class="block mt-1 text-[11px] text-danger">{{ errors.maxLunchDuration }}</span>
                </label>
              </div>
            </div>

            <!-- Інтервали змін -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-semibold text-text-secondary">Інтервали змін</span>
                <button
                  v-if="form.shiftIntervals.length < MAX_SHIFTS"
                  type="button"
                  @click="addShift"
                  class="text-xs font-semibold text-accent-text hover:text-accent-hover flex items-center gap-1 cursor-pointer bg-transparent border-none"
                >
                  <SvgIcon name="plus" class="w-3.5 h-3.5" /> Додати зміну
                </button>
              </div>
              <div class="space-y-2">
                <div v-for="(si, idx) in form.shiftIntervals" :key="idx">
                  <div class="flex items-center gap-2">
                    <span class="w-16 flex-shrink-0 text-xs font-medium text-text-muted">Зміна {{ idx + 1 }}</span>
                    <input v-model="si.startTime" type="time" :class="inputClass(`shift-${idx}`)" aria-label="Початок зміни">
                    <span class="text-text-subtle">–</span>
                    <input v-model="si.endTime" type="time" :class="inputClass(`shift-${idx}`)" aria-label="Кінець зміни">
                    <button
                      type="button"
                      @click="removeShift(idx)"
                      :disabled="form.shiftIntervals.length <= 1"
                      class="p-1.5 flex-shrink-0 text-text-subtle hover:text-danger hover:bg-danger-soft rounded-md cursor-pointer bg-transparent border-none disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Прибрати зміну"
                    >
                      <SvgIcon name="trash" class="h-4 w-4" />
                    </button>
                  </div>
                  <span v-if="errors[`shift-${idx}`]" class="block mt-1 ml-[4.5rem] text-[11px] text-danger">{{ errors[`shift-${idx}`] }}</span>
                </div>
              </div>
              <span v-if="errors.shifts" class="block mt-1.5 text-[11px] text-danger">{{ errors.shifts }}</span>
            </div>

            <p v-if="formError" class="px-3 py-2 rounded-xl bg-danger-soft border border-danger-border text-xs text-danger-text">{{ formError }}</p>
          </div>

          <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-border-subtle">
            <button type="button" @click="closeForm" class="px-5 py-2 rounded-lg bg-surface hover:bg-surface-subtle border border-border-strong text-text-body text-sm font-medium cursor-pointer">Скасувати</button>
            <button type="submit" :disabled="isSaving" class="px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-60 text-on-solid text-sm font-medium cursor-pointer border-none">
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
