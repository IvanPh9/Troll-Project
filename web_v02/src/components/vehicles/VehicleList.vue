<script setup lang="ts">
import { onMounted, computed, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useVehiclesStore } from '@/stores/vehicles'
import { Vehicle, ActiveVehicle, Bus, Trolleybus, ActiveBus, ActiveTrolleybus } from '@/models/vehicle'
import SvgIcon from '@/components/ui/SvgIcon.vue'
import VehiclesStats from './VehiclesStats.vue'

const router = useRouter()
const route = useRoute()
const vehiclesStore = useVehiclesStore()

const { vehiclesList: vehicles, activeVehicles } = storeToRefs(vehiclesStore)

const isDeleteMode = computed(() => vehiclesStore.isDeleteMode)
const isAssignRouteMode = computed(() => vehiclesStore.isAssignRouteMode)
const isAddVehicleModalOpen = computed(() => vehiclesStore.isAddVehicleModalOpen)

onMounted(() => {
  if (vehicles.value.length === 0) {
    vehiclesStore.loadVehicles()
  }
})

// === Сортування та Фільтри з URL query ===
const isStatusMenuOpen = ref(false)
const isSortMenuOpen = ref(false)
const isTypeMenuOpen = ref(false)

const currentStatus = computed(() => (route.query.status as string) || 'all')
const currentSort = computed(() => (route.query.sort as string) || 'default')
const currentType = computed(() => (route.query.type as string) || 'all')

const closeMenus = () => {
  isStatusMenuOpen.value = false
  isSortMenuOpen.value = false
  isTypeMenuOpen.value = false
}

const setFilter = (status: string) => {
  const query = { ...route.query }
  if (status === 'all') delete query.status
  else query.status = status
  router.replace({ path: route.path, query }).catch(() => {})
  isStatusMenuOpen.value = false
}

const setTypeFilter = (typeStr: string) => {
  const query = { ...route.query }
  if (typeStr === 'all') delete query.type
  else query.type = typeStr
  router.replace({ path: route.path, query }).catch(() => {})
  isTypeMenuOpen.value = false
}

const setSort = (sortOption: string) => {
  const query = { ...route.query }
  if (sortOption === 'default') delete query.sort
  else query.sort = sortOption
  router.replace({ path: route.path, query }).catch(() => {})
  isSortMenuOpen.value = false
}

const searchQuery = ref('')

const displayedVehicles = computed(() => {
  let result = [...vehicles.value]

  // Пошук за моделлю або бортовим номером
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim()
    result = result.filter(v => 
      v.model.toLowerCase().includes(q) || 
      v.boardNumber.toLowerCase().includes(q)
    )
  }

  // Фільтрація за статусом
  if (currentStatus.value === 'active') {
    result = result.filter(v => v.isActive)
  } else if (currentStatus.value === 'inactive') {
    result = result.filter(v => !v.isActive)
  }

  // Фільтрація за типом
  if (currentType.value === 'bus') {
    result = result.filter(v => v.type === 'bus')
  } else if (currentType.value === 'trolleybus') {
    result = result.filter(v => v.type === 'trolleybus')
  } else if (currentType.value === 'trolleybus_akb') {
    result = result.filter(v => v.type === 'trolleybus' && v.hasBatteryAutonomous)
  } else if (currentType.value === 'trolleybus_no_akb') {
    result = result.filter(v => v.type === 'trolleybus' && !v.hasBatteryAutonomous)
  }

  // Сортування
  if (currentSort.value === 'board-desc') {
    result.sort((a, b) => b.boardNumber.localeCompare(a.boardNumber))
  } else if (currentSort.value === 'board-asc') {
    result.sort((a, b) => a.boardNumber.localeCompare(b.boardNumber))
  } else if (currentSort.value === 'model-asc') {
    result.sort((a, b) => a.model.localeCompare(b.model))
  }

  return result
})

const statusLabel = computed(() => {
  if (currentStatus.value === 'active') return 'На рейсі'
  if (currentStatus.value === 'inactive') return 'В депо'
  return 'Всі статуси'
})

const statusDotClass = computed(() => {
  if (currentStatus.value === 'active') return 'bg-success-500 shadow-[0_0_4px_var(--color-success-500)]'
  if (currentStatus.value === 'inactive') return 'bg-ink-400'
  return 'bg-accent-500 shadow-[0_0_4px_var(--color-accent-500)]'
})

const typeLabel = computed(() => {
  if (currentType.value === 'bus') return 'Автобуси'
  if (currentType.value === 'trolleybus') return 'Тролейбуси'
  if (currentType.value === 'trolleybus_akb') return 'Тролейбуси з АКБ'
  if (currentType.value === 'trolleybus_no_akb') return 'Тролейбуси без АКБ'
  return 'Всі типи'
})

const typeDotClass = computed(() => {
  if (currentType.value === 'bus') return 'bg-cat-blue-500 shadow-[0_0_4px_var(--color-cat-blue-500)]'
  if (currentType.value === 'trolleybus') return 'bg-warning-500 shadow-[0_0_4px_var(--color-warning-500)]'
  if (currentType.value === 'trolleybus_akb') return 'bg-cat-emerald-500 shadow-[0_0_4px_var(--color-cat-emerald-500)]'
  if (currentType.value === 'trolleybus_no_akb') return 'bg-cat-orange-500 shadow-[0_0_4px_var(--color-cat-orange-500)]'
  return 'bg-accent-500 shadow-[0_0_4px_var(--color-accent-500)]'
})

const sortLabel = computed(() => {
  if (currentSort.value === 'board-desc') return 'Бортовий номер (я-а)'
  if (currentSort.value === 'board-asc') return 'Бортовий номер (а-я)'
  if (currentSort.value === 'model-asc') return 'Модель (а-я)'
  return 'За замовчуванням'
})

// === КЛІК НА КАРТКУ ===
const handleCardClick = (vehicle: any) => {
  if (isDeleteMode.value) {
    triggerDeleteConfirmation(vehicle)
    return
  }
  if (isAssignRouteMode.value) {
    if (vehicle.isActive) {
      deactivateVehicle(vehicle.vehicleId)
    } else {
      openAssignModal(vehicle)
    }
    return
  }
  openEditModal(vehicle)
}

// === ЛОГІКА ДЕАКТИВАЦІЇ ТЗ ===
const deactivateVehicle = (id: number) => {
  vehiclesStore.deactivateVehicle(id)
}

// === ЛОГІКА ВИДАЛЕННЯ ТЗ ЧЕРЕЗ МОДАЛКУ ===
const isDeleteConfirmModalOpen = ref(false)
const selectedVehicleForDelete = ref<any>(null)

const triggerDeleteConfirmation = (vehicle: any) => {
  selectedVehicleForDelete.value = vehicle
  isDeleteConfirmModalOpen.value = true
}

const closeDeleteConfirmModal = () => {
  isDeleteConfirmModalOpen.value = false
  selectedVehicleForDelete.value = null
}

const confirmDeleteVehicle = () => {
  if (selectedVehicleForDelete.value) {
    vehiclesStore.deleteVehicle(selectedVehicleForDelete.value.vehicleId)
    closeDeleteConfirmModal()
  }
}

// === ЛОГІКА ПРИЗНАЧЕННЯ РЕЙСУ ТЗ ===
const isAssignModalOpen = ref(false)
const selectedVehicle = ref<any>(null)
const inputRouteName = ref('')

const openAssignModal = (vehicle: any) => {
  selectedVehicle.value = vehicle
  inputRouteName.value = ''
  isAssignModalOpen.value = true
}

const closeAssignModal = () => {
  isAssignModalOpen.value = false
  selectedVehicle.value = null
}

const saveRouteAssignment = () => {
  if (selectedVehicle.value && inputRouteName.value.trim()) {
    vehiclesStore.activateVehicle(selectedVehicle.value.vehicleId, inputRouteName.value.trim())
    closeAssignModal()
  }
}

const selectPresetRoute = (routeStr: string) => {
  inputRouteName.value = routeStr
}

// === ЛОГІКА ДОДАВАННЯ ТЗ ЧЕРЕЗ МОДАЛКУ ===
const addBoardNumber = ref('')
const addModel = ref('')
const addType = ref('bus')
const addHasBatteryAutonomous = ref(false)
const addValidationErrors = ref<Record<string, string>>({})

watch(() => vehiclesStore.isAddVehicleModalOpen, (newVal) => {
  if (newVal) {
    addBoardNumber.value = ''
    addModel.value = ''
    addType.value = 'bus'
    addHasBatteryAutonomous.value = false
    addValidationErrors.value = {}
  }
})

const closeAddVehicleModal = () => {
  vehiclesStore.isAddVehicleModalOpen = false
}

const saveNewVehicle = () => {
  addValidationErrors.value = {}

  // Генеруємо новий ID
  const maxId = vehicles.value.length > 0
      ? Math.max(...vehicles.value.map((v: any) => v.vehicleId))
      : 0
  const newId = maxId + 1

  const newVehicle = addType.value === 'trolleybus'
      ? new Trolleybus(newId, addBoardNumber.value.trim(), addModel.value.trim(), addHasBatteryAutonomous.value)
      : new Bus(newId, addBoardNumber.value.trim(), addModel.value.trim())

  const { isValid, errors } = newVehicle.validate()

  if (!isValid) {
    addValidationErrors.value = errors
    return
  }

  // Перевірка унікальності бортового номера
  const isDuplicate = vehicles.value.some((v: any) => v.boardNumber === addBoardNumber.value.trim())
  if (isDuplicate) {
    addValidationErrors.value = { boardNumber: "Транспортний засіб з таким бортовим номером вже існує" }
    return
  }

  try {
    vehiclesStore.addVehicle(newVehicle)
    closeAddVehicleModal()
  } catch (err: any) {
    try {
      const parsedErrors = JSON.parse(err.message)
      addValidationErrors.value = parsedErrors
    } catch {
      alert(err.message)
    }
  }
}

// === ЛОГІКА РЕДАГУВАННЯ ТЗ ЧЕРЕЗ МОДАЛКУ ===
const isEditModalOpen = ref(false)
const editVehicleId = ref<number | null>(null)
const editBoardNumber = ref('')
const editModel = ref('')
const editType = ref('bus')
const editHasBatteryAutonomous = ref(false)
const editValidationErrors = ref<Record<string, string>>({})

const openEditModal = (vehicle: any) => {
  editVehicleId.value = vehicle.vehicleId
  editBoardNumber.value = vehicle.boardNumber
  editModel.value = vehicle.model
  editType.value = vehicle.type || 'bus'
  editHasBatteryAutonomous.value = !!vehicle.hasBatteryAutonomous
  editValidationErrors.value = {}
  isEditModalOpen.value = true
}

const closeEditModal = () => {
  isEditModalOpen.value = false
  editVehicleId.value = null
}

const saveEditedVehicle = () => {
  if (editVehicleId.value === null) return
  editValidationErrors.value = {}

  // Отримуємо існуючий об'єкт, щоб зберегти isActive/currentRoute
  const originalVehicle = vehicles.value.find((v: any) => v.vehicleId === editVehicleId.value)
  if (!originalVehicle) return

  let updatedVehicle;
  if (originalVehicle.isActive) {
    if (editType.value === 'trolleybus') {
      updatedVehicle = new ActiveTrolleybus(
        editVehicleId.value,
        editBoardNumber.value.trim(),
        editModel.value.trim(),
        editHasBatteryAutonomous.value,
        originalVehicle.currentRoute
      )
    } else {
      updatedVehicle = new ActiveBus(
        editVehicleId.value,
        editBoardNumber.value.trim(),
        editModel.value.trim(),
        originalVehicle.currentRoute
      )
    }
  } else {
    if (editType.value === 'trolleybus') {
      updatedVehicle = new Trolleybus(
        editVehicleId.value,
        editBoardNumber.value.trim(),
        editModel.value.trim(),
        editHasBatteryAutonomous.value
      )
    } else {
      updatedVehicle = new Bus(
        editVehicleId.value,
        editBoardNumber.value.trim(),
        editModel.value.trim()
      )
    }
  }

  const { isValid, errors } = updatedVehicle.validate()

  if (!isValid) {
    editValidationErrors.value = errors
    return
  }

  // Перевірка унікальності бортового номера серед інших ТЗ
  const isDuplicate = vehicles.value.some((v: any) => v.vehicleId !== editVehicleId.value && v.boardNumber === editBoardNumber.value.trim())
  if (isDuplicate) {
    editValidationErrors.value = { boardNumber: "Транспортний засіб з таким бортовим номером вже існує" }
    return
  }

  try {
    vehiclesStore.updateVehicle(editVehicleId.value, updatedVehicle)
    closeEditModal()
  } catch (err: any) {
    try {
      const parsedErrors = JSON.parse(err.message)
      editValidationErrors.value = parsedErrors
    } catch {
      alert(err.message)
    }
  }
}
</script>

<template>
  <div class="flex flex-col items-center pb-20 h-full w-full max-w-5xl mx-auto px-4 mt-2 relative">

    <!-- Прозорий шар для закриття меню сортування при кліку поза ним -->
    <div v-if="isStatusMenuOpen || isSortMenuOpen || isTypeMenuOpen" @click="closeMenus" class="fixed inset-0 z-40"></div>

    <!-- ВЕРХНЯ ПАНЕЛЬ: Статистика та Фільтри -->
    <div class="w-full flex flex-col lg:flex-row justify-between items-end gap-6 mb-1 pb-6">
      
      <!-- ЛІВА ЧАСТИНА: Статистика -->
      <VehiclesStats :displayed-vehicles="displayedVehicles" :active-vehicles="activeVehicles" />

      <!-- ПРАВА ЧАСТИНА: Сортування та Фільтри -->
      <div class="flex flex-col items-end gap-2.5 w-full lg:w-auto justify-end relative z-50">
        
        <!-- Рядок 1: Сортування та Статус -->
        <div class="flex items-center gap-2">
          <!-- Кнопка сортування -->
          <div class="relative">
            <button @click="isSortMenuOpen = !isSortMenuOpen; isStatusMenuOpen = false; isTypeMenuOpen = false"
                    class="w-9 h-9 rounded-full bg-surface border flex items-center justify-center transition-colors shadow-sm"
                    :class="currentSort !== 'default' ? 'border-border text-text-secondary bg-accent-50' : 'border-border text-text-secondary hover:bg-surface-subtle hover:text-accent-600'"
                    title="Сортувати">
              <SvgIcon name="sort" class="w-4 h-4" />
            </button>
            
            <transition name="menu-fade">
              <div v-show="isSortMenuOpen" class="absolute right-0 mt-2 w-56 bg-surface border border-border-subtle rounded-2xl shadow-xl py-1.5 z-50">
                <div class="px-3 py-1.5 text-[10px] font-bold text-text-subtle uppercase tracking-wider">Сортування</div>
                <button @click="setSort('default')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-600 bg-accent-50/50': currentSort === 'default' }">
                  За замовчуванням
                  <span v-if="currentSort === 'default'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
                <button @click="setSort('board-asc')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-600 bg-accent-50/50': currentSort === 'board-asc' }">
                  Бортовий номер (а-я)
                  <span v-if="currentSort === 'board-asc'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
                <button @click="setSort('board-desc')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-600 bg-accent-50/50': currentSort === 'board-desc' }">
                  Бортовий номер (я-а)
                  <span v-if="currentSort === 'board-desc'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
                <button @click="setSort('model-asc')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-600 bg-accent-50/50': currentSort === 'model-asc' }">
                  Модель (а-я)
                  <span v-if="currentSort === 'model-asc'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
              </div>
            </transition>
          </div>

          <!-- Кнопка статусу -->
          <div class="relative">
            <button @click="isStatusMenuOpen = !isStatusMenuOpen; isSortMenuOpen = false; isTypeMenuOpen = false"
                    class="h-9 px-4 rounded-full bg-surface border border-border text-sm font-medium text-text-secondary hover:bg-surface-subtle flex items-center gap-2 transition-colors shadow-sm"
                    :class="{ 'border-border text-text-secondary bg-accent-50': currentStatus !== 'all' }">
              <div class="w-2 h-2 rounded-full transition-colors" :class="statusDotClass"></div>
              <span>{{ statusLabel }}</span>
              <SvgIcon name="chevron-down" class="w-4 h-4 text-text-subtle transition-transform duration-200" :class="isStatusMenuOpen ? 'rotate-180' : ''" />
            </button>
            
            <transition name="menu-fade">
              <div v-show="isStatusMenuOpen" class="absolute right-0 mt-2 w-48 bg-surface border border-border-subtle rounded-2xl shadow-xl py-1.5 z-50">
                <button @click="setFilter('all')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-600 bg-accent-50/50': currentStatus === 'all' }">
                  <span class="flex items-center gap-2">
                    <div class="w-2 h-2 rounded-full bg-accent-500 shadow-[0_0_4px_var(--color-accent-500)]"></div>
                    Всі статуси
                  </span>
                  <span v-if="currentStatus === 'all'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
                <button @click="setFilter('active')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-success-600 bg-accent-50/50': currentStatus === 'active' }">
                  <span class="flex items-center gap-2">
                    <div class="w-2 h-2 rounded-full bg-success-500 shadow-[0_0_4px_var(--color-success-500)]"></div>
                    На рейсі
                  </span>
                  <span v-if="currentStatus === 'active'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
                <button @click="setFilter('inactive')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-text bg-accent-50/50': currentStatus === 'inactive' }">
                  <span class="flex items-center gap-2">
                    <div class="w-2 h-2 rounded-full bg-ink-400"></div>
                    В депо
                  </span>
                  <span v-if="currentStatus === 'inactive'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
                </button>
              </div>
            </transition>
          </div>
        </div>

        <!-- Рядок 2: Кнопка типу ТЗ -->
        <div class="relative">
          <button @click="isTypeMenuOpen = !isTypeMenuOpen; isSortMenuOpen = false; isStatusMenuOpen = false"
                  class="h-9 px-4 rounded-full bg-surface border border-border text-sm font-medium text-text-secondary hover:bg-surface-subtle flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
                  :class="{ 'border-border text-text-secondary bg-accent-50': currentType !== 'all' }">
            <div class="w-2 h-2 rounded-full transition-colors" :class="typeDotClass"></div>
            <span>{{ typeLabel }}</span>
            <SvgIcon name="chevron-down" class="w-4 h-4 text-text-subtle transition-transform duration-200" :class="isTypeMenuOpen ? 'rotate-180' : ''" />
          </button>
          
          <transition name="menu-fade">
            <div v-show="isTypeMenuOpen" class="absolute right-0 mt-2 w-56 bg-surface border border-border-subtle rounded-2xl shadow-xl py-1.5 z-50">
              <button @click="setTypeFilter('all')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-600 bg-accent-50/50': currentType === 'all' }">
                <span class="flex items-center gap-2">
                  <div class="w-2 h-2 rounded-full bg-accent-500 shadow-[0_0_4px_var(--color-accent-500)]"></div>
                  Всі типи
                </span>
                <span v-if="currentType === 'all'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
              </button>
              <button @click="setTypeFilter('bus')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-cat-blue-600 bg-accent-50/50': currentType === 'bus' }">
                <span class="flex items-center gap-2">
                  <div class="w-2 h-2 rounded-full bg-cat-blue-500 shadow-[0_0_4px_var(--color-cat-blue-500)]"></div>
                  Автобуси
                </span>
                <span v-if="currentType === 'bus'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
              </button>
              <button @click="setTypeFilter('trolleybus')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-warning-600 bg-accent-50/50': currentType === 'trolleybus' }">
                <span class="flex items-center gap-2">
                  <div class="w-2 h-2 rounded-full bg-warning-500 shadow-[0_0_4px_var(--color-warning-500)]"></div>
                  Тролейбуси (Всі)
                </span>
                <span v-if="currentType === 'trolleybus'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
              </button>
              <button @click="setTypeFilter('trolleybus_akb')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-cat-emerald-600 bg-accent-50/50': currentType === 'trolleybus_akb' }">
                <span class="flex items-center gap-2 pl-4">
                  <div class="w-2 h-2 rounded-full bg-cat-emerald-500 shadow-[0_0_4px_var(--color-cat-emerald-500)]"></div>
                  з АКБ
                </span>
                <span v-if="currentType === 'trolleybus_akb'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
              </button>
              <button @click="setTypeFilter('trolleybus_no_akb')" class="w-full text-left px-4 py-2 text-sm text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-cat-orange-600 bg-accent-50/50': currentType === 'trolleybus_no_akb' }">
                <span class="flex items-center gap-2 pl-4">
                  <div class="w-2 h-2 rounded-full bg-cat-orange-500 shadow-[0_0_4px_var(--color-cat-orange-500)]"></div>
                  без АКБ
                </span>
                <span v-if="currentType === 'trolleybus_no_akb'" class="w-1.5 h-1.5 bg-accent-600 rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>
      </div>
    </div>

    <!-- РЯДОК ПОШУКУ (ПЕРЕД СІТКОЮ ТЗ) -->
    <div class="w-full mb-6 relative z-10">
      <div class="relative w-full">
        <input
            v-model="searchQuery"
            type="text"
            placeholder="Пошук ТЗ за моделлю або бортовим номером..."
            class="w-full bg-surface border border-border text-text-strong text-sm rounded-2xl pl-12 pr-4 py-3 outline-none focus:border-accent-400 focus:ring-4 focus:ring-accent-50 transition-all shadow-sm"
        >
        <div class="absolute left-4 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none flex items-center justify-center">
          <SvgIcon name="search" class="w-5 h-5" />
        </div>
      </div>
    </div>

    <!-- НИЖНЯ ПАНЕЛЬ: Список (сітка) транспортних засобів -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 w-full relative z-10">
      <div
          v-for="vehicle in displayedVehicles"
          :key="vehicle.vehicleId"
          @click="handleCardClick(vehicle)"
          class="bg-surface border border-border rounded-2xl p-5 transition-all duration-200 ease-in-out flex items-center gap-4 group relative overflow-hidden"
          :class="isDeleteMode ? 'cursor-pointer hover:border-danger-300 shadow-[0_2px_8px_color-mix(in_srgb,var(--color-danger-500)_2%,transparent)]' : (isAssignRouteMode ? 'cursor-pointer hover:border-accent-300 shadow-[0_2px_8px_color-mix(in_srgb,var(--color-accent-500)_2%,transparent)]' : 'cursor-pointer hover:-translate-y-1 hover:shadow-[0_8px_20px_color-mix(in_srgb,var(--color-glass-ink)_6%,transparent)]')"
      >
        <div class="w-12 h-12 rounded-full bg-ink-cool-50 text-ink-cool-600 flex flex-shrink-0 items-center justify-center font-bold text-sm border border-ink-cool-100 group-hover:bg-accent-50 group-hover:text-accent-600 transition-colors">
          #{{ vehicle.boardNumber }}
        </div>

        <div class="flex-1">
          <h3 class="text-lg font-semibold text-text-strong transition-colors flex items-center gap-2"
              :class="isDeleteMode ? 'group-hover:text-danger-600' : (isAssignRouteMode ? 'group-hover:text-accent-600' : '')">
            {{ vehicle.model }}
            <span class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold border leading-none flex-shrink-0"
                  :class="vehicle.type === 'trolleybus' ? 'bg-warning-50 text-warning-600 border-warning-100' : 'bg-cat-blue-50 text-cat-blue-600 border-cat-blue-100'">
              {{ vehicle.type === 'trolleybus' ? 'Тролейбус' : 'Автобус' }}
            </span>
            <span v-if="vehicle.type === 'trolleybus' && vehicle.hasBatteryAutonomous" class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold border leading-none flex-shrink-0 bg-cat-emerald-50 text-cat-emerald-600 border-cat-emerald-100 flex items-center gap-0.5" title="Має автономний хід від батареї">
              <SvgIcon name="bolt" class="w-2.5 h-2.5 text-cat-emerald-500" />
              АКБ
            </span>
            <div v-if="vehicle.isActive" class="w-2 h-2 bg-success-500 rounded-full shadow-[0_0_4px_var(--color-success-500)]" :title="'На рейсі: ' + vehicle.currentRoute"></div>
          </h3>
          <div class="flex items-center gap-3 text-sm mt-0.5">
             <span class="text-text-muted flex items-center gap-1">
               <SvgIcon name="vehicle" class="w-4 h-4 text-text-subtle" />
               Бортовий: {{ vehicle.boardNumber }}
             </span>
             <span v-if="vehicle.isActive" class="text-xs text-accent-600 font-medium bg-accent-50 px-2 py-0.5 rounded-full border border-accent-100">
               {{ vehicle.currentRoute }}
             </span>
          </div>
        </div>

        <!-- Іконка дії -->
        <div class="ml-auto pr-2">
          <button
              v-if="isDeleteMode"
              @click.stop="triggerDeleteConfirmation(vehicle)"
              class="text-text-subtle hover:text-danger-600 hover:bg-danger-50 p-2 rounded-full transition-colors flex items-center justify-center"
              title="Видалити ТЗ"
          >
            <SvgIcon name="trash" class="w-5 h-5" />
          </button>

          <div v-else-if="isAssignRouteMode" class="flex gap-2">
            <button
                v-if="vehicle.isActive"
                @click.stop="deactivateVehicle(vehicle.vehicleId)"
                class="text-xs font-semibold px-3 py-1.5 bg-danger-50 text-danger-600 hover:bg-danger-100 rounded-full transition-colors"
                title="Зняти з рейсу"
            >
              Зняти
            </button>
            <button
                v-else
                @click.stop="openAssignModal(vehicle)"
                class="text-xs font-semibold px-3 py-1.5 bg-accent-50 text-accent-600 hover:bg-accent-100 rounded-full transition-colors"
                title="Призначити рейс"
            >
              Рейс
            </button>
          </div>

          <div v-else class="text-text-disabled group-hover:text-accent-500 transition-colors">
            <!-- Edit icon as a circle -->
            <button @click.stop="openEditModal(vehicle)" class="w-8 h-8 rounded-full flex items-center justify-center hover:border-accent-300 hover:text-accent-600 hover:bg-accent-50 transition-colors">
              <SvgIcon name="pencil" class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <!-- Пустий стан -->
      <div v-if="displayedVehicles.length === 0" class="col-span-1 md:col-span-2 text-center py-12 text-text-muted">
        За вказаними фільтрами ТЗ не знайдено.
      </div>
    </div>

    <!-- Модальне вікно призначення маршруту -->
    <transition
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isAssignModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink-black/40 backdrop-blur-sm">
        <div class="bg-surface rounded-[2rem] w-full max-w-md p-6 shadow-2xl border border-border-subtle transform transition-all">
          <div class="flex items-start justify-between pb-6 mb-6 border-b border-border-subtle relative">
            <div class="flex items-center gap-4">
              <div class="w-14 h-14 bg-accent-50 text-accent-600 rounded-full flex items-center justify-center border border-accent-100">
                <SvgIcon name="assign-route" class="w-7 h-7" />
              </div>
              <div>
                <h3 class="text-2xl font-semibold text-text-strong">Призначити маршрут</h3>
                <p class="text-sm text-text-muted">ТЗ: <span class="font-medium text-text-body">#{{ selectedVehicle?.boardNumber }} - {{ selectedVehicle?.model }}</span></p>
              </div>
            </div>
            <button @click="closeAssignModal" class="text-text-subtle hover:text-text-secondary transition-colors p-1.5 rounded-full hover:bg-surface-subtle absolute right-0 top-0">
              <SvgIcon name="close" class="w-5 h-5" />
            </button>
          </div>

          <div class="space-y-2 mb-6">
            <label class="text-xs font-semibold text-text-subtle uppercase tracking-wider pl-1">Швидкий вибір рейсу</label>
            <div class="flex flex-wrap gap-2">
              <button 
                  v-for="routeStr in ['Рейс 4B', 'Рейс 7C', 'Рейс 12A', 'Рейс 10']" 
                  :key="routeStr"
                  type="button"
                  @click="selectPresetRoute(routeStr)"
                  class="text-xs px-3 py-1.5 rounded-full border transition-all"
                  :class="inputRouteName === routeStr ? 'border-accent-500 bg-accent-50 text-accent-600 font-medium' : 'border-border text-text-secondary hover:bg-surface-subtle'"
              >
                {{ routeStr }}
              </button>
            </div>
          </div>

          <div class="space-y-1.5 mb-8">
            <label class="text-sm font-medium text-text-body pl-1">Або введіть назву вручну <span class="text-danger-500">*</span></label>
            <input 
                v-model="inputRouteName" 
                type="text" 
                placeholder="Наприклад: Рейс 14"
                class="w-full bg-ink-cool-50 border border-border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent-400 focus:ring-4 focus:ring-accent-50 transition-all"
                required
            >
          </div>

          <div class="pt-6 border-t border-border-subtle flex flex-col sm:flex-row gap-3 justify-end">
            <button
                @click="closeAssignModal"
                class="px-6 py-3 rounded-2xl text-text-secondary bg-surface-subtle hover:bg-surface-hover font-medium transition-colors border border-transparent hover:border-border text-sm"
            >
              Скасувати
            </button>
            <button 
                @click="saveRouteAssignment" 
                :disabled="!inputRouteName.trim()"
                class="px-8 py-3 rounded-2xl text-on-solid bg-accent-600 hover:bg-accent-700 font-medium shadow-[0_8px_16px_color-mix(in_srgb,var(--color-accent-500)_20%,transparent)] hover:shadow-[0_8px_20px_color-mix(in_srgb,var(--color-accent-500)_30%,transparent)] hover:-translate-y-0.5 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-[0_8px_16px_color-mix(in_srgb,var(--color-accent-500)_20%,transparent)]"
            >
              Призначити
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Модальне вікно підтвердження видалення -->
    <transition
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isDeleteConfirmModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink-black/40 backdrop-blur-sm">
        <div class="bg-surface rounded-[2rem] w-full max-w-sm p-6 shadow-2xl border border-border-subtle transform transition-all text-center">
          <div class="w-16 h-16 bg-danger-50 text-danger-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-danger-100">
            <SvgIcon name="trash" class="w-7 h-7" />
          </div>

          <h3 class="text-xl font-bold text-text-strong mb-2">Видалити транспортний засіб?</h3>
          <p class="text-sm text-text-muted mb-6 leading-relaxed">
            Ви дійсно бажаєте видалити ТЗ <span class="font-semibold text-text-body">#{{ selectedVehicleForDelete?.boardNumber }} ({{ selectedVehicleForDelete?.model }})</span>? Цю дію не можна буде скасувати.
          </p>

          <div class="flex gap-3 justify-center">
            <button @click="closeDeleteConfirmModal" class="px-5 py-2.5 rounded-xl text-text-secondary bg-surface-subtle hover:bg-surface-hover font-medium transition-colors text-sm flex-1">
              Скасувати
            </button>
            <button @click="confirmDeleteVehicle" class="px-5 py-2.5 rounded-xl text-on-solid bg-danger-600 hover:bg-danger-700 font-medium transition-colors text-sm flex-1 shadow-sm shadow-danger-200">
              Видалити
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Модальне вікно додавання нового ТЗ -->
    <transition
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isAddVehicleModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink-black/40 backdrop-blur-sm">
        <div class="bg-surface rounded-[2rem] w-full max-w-md p-6 shadow-2xl border border-border-subtle transform transition-all">
          <div class="flex items-start justify-between pb-6 mb-6 border-b border-border-subtle relative">
            <div class="flex items-center gap-4">
              <div class="w-14 h-14 bg-accent-50 text-accent-600 rounded-full flex items-center justify-center border border-accent-100">
                <SvgIcon name="vehicle" class="w-7 h-7" />
              </div>
              <div>
                <h3 class="text-2xl font-semibold text-text-strong">Додати ТЗ</h3>
                <p class="text-sm text-text-muted">Внесіть дані нового транспорту депо</p>
              </div>
            </div>
            <button @click="closeAddVehicleModal" class="text-text-subtle hover:text-text-secondary transition-colors p-1.5 rounded-full hover:bg-surface-subtle absolute right-0 top-0">
              <SvgIcon name="close" class="w-5 h-5" />
            </button>
          </div>

          <form @submit.prevent="saveNewVehicle" class="space-y-5" novalidate>
            
            <div class="space-y-1.5">
              <label class="text-sm font-medium text-text-body pl-1">Бортовий номер <span class="text-danger-500">*</span></label>
              <input
                  v-model="addBoardNumber"
                  type="text"
                  placeholder="Введіть унікальний номер, наприклад: 204"
                  class="w-full bg-ink-cool-50 border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent-400 focus:ring-4 focus:ring-accent-50 transition-all"
                  :class="addValidationErrors.boardNumber ? 'border-danger-400 focus:border-danger-400 focus:ring-danger-50' : 'border-border'"
                  required
              >
              <p v-if="addValidationErrors.boardNumber" class="text-xs text-danger-500 pl-1 mt-1">{{ addValidationErrors.boardNumber }}</p>
            </div>

            <div class="space-y-1.5">
              <label class="text-sm font-medium text-text-body pl-1">Модель <span class="text-danger-500">*</span></label>
              <input
                  v-model="addModel"
                  type="text"
                  placeholder="Наприклад: Bogdan T701"
                  class="w-full bg-ink-cool-50 border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent-400 focus:ring-4 focus:ring-accent-50 transition-all"
                  :class="addValidationErrors.model ? 'border-danger-400 focus:border-danger-400 focus:ring-danger-50' : 'border-border'"
                  required
              >
              <p v-if="addValidationErrors.model" class="text-xs text-danger-500 pl-1 mt-1">{{ addValidationErrors.model }}</p>
            </div>

            <div class="space-y-1.5">
              <label class="text-sm font-medium text-text-body pl-1">Тип транспортного засобу <span class="text-danger-500">*</span></label>
              <div 
                @click="addType = addType === 'bus' ? 'trolleybus' : 'bus'"
                class="relative w-full h-[46px] bg-surface-hover/80 border border-border/50 rounded-2xl p-1 cursor-pointer flex items-center justify-between select-none overflow-hidden transition-all"
              >
                <!-- Sliding capsule slider background -->
                <div 
                  class="absolute top-1 bottom-1 rounded-xl bg-surface shadow-sm border border-border/20 transition-all duration-300 ease-out"
                  :style="{ 
                    left: addType === 'bus' ? '4px' : 'calc(50% + 2px)', 
                    right: addType === 'bus' ? 'calc(50% + 2px)' : '4px' 
                  }"
                ></div>
                
                <!-- Bus side label -->
                <div class="relative z-10 w-1/2 text-center text-xs font-semibold transition-colors duration-200 flex items-center justify-center gap-1.5"
                     :class="addType === 'bus' ? 'text-accent-600' : 'text-text-subtle'">
                  <SvgIcon name="vehicle" class="w-4 h-4" />
                  Автобус
                </div>
                
                <!-- Trolleybus side label -->
                <div class="relative z-10 w-1/2 text-center text-xs font-semibold transition-colors duration-200 flex items-center justify-center gap-1.5"
                     :class="addType === 'trolleybus' ? 'text-warning-600' : 'text-text-subtle'">
                  <SvgIcon name="vehicle" class="w-4 h-4 text-warning-500" />
                  Тролейбус
                </div>
              </div>
            </div>

            <!-- Autonomous battery field for Trolleybus -->
            <transition
              enter-active-class="transition ease-out duration-200"
              enter-from-class="opacity-0 -translate-y-2"
              enter-to-class="opacity-100 translate-y-0"
              leave-active-class="transition ease-in duration-150"
              leave-from-class="opacity-100 translate-y-0"
              leave-to-class="opacity-0 -translate-y-2"
            >
              <div v-if="addType === 'trolleybus'" class="space-y-1.5 mt-3">
                <label class="flex items-center gap-3 cursor-pointer p-3 bg-warning-50/50 border border-warning-100/80 rounded-2xl transition-all hover:bg-warning-50">
                  <input
                    v-model="addHasBatteryAutonomous"
                    type="checkbox"
                    class="w-5 h-5 text-warning-600 border-border-strong rounded focus:ring-warning-500 focus:ring-offset-0 cursor-pointer"
                  >
                  <div class="flex flex-col">
                    <span class="text-sm font-semibold text-text-body">Автономний хід від батареї</span>
                    <span class="text-xs text-text-muted">Чи здатний тролейбус рухатися без контактної мережі</span>
                  </div>
                </label>
              </div>
            </transition>

            <div class="pt-6 border-t border-border-subtle flex flex-col sm:flex-row gap-3 justify-end">
              <button
                  type="button"
                  @click="closeAddVehicleModal"
                  class="px-6 py-3 rounded-2xl text-text-secondary bg-surface-subtle hover:bg-surface-hover font-medium transition-colors border border-transparent hover:border-border text-sm"
              >
                Скасувати
              </button>
              <button
                  type="submit"
                  class="px-8 py-3 rounded-2xl text-on-solid bg-accent-600 hover:bg-accent-700 font-medium transition-all text-sm"
              >
                Створити
              </button>
            </div>

          </form>
        </div>
      </div>
    </transition>

    <!-- Модальне вікно редагування ТЗ -->
    <transition
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isEditModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink-black/40 backdrop-blur-sm">
        <div class="bg-surface rounded-[2rem] w-full max-w-md p-6 shadow-2xl border border-border-subtle transform transition-all">
          <div class="flex items-start justify-between pb-6 mb-6 border-b border-border-subtle relative">
            <div class="flex items-center gap-4">
              <div class="w-14 h-14 bg-accent-50 text-accent-600 rounded-full flex items-center justify-center border border-accent-100">
                <SvgIcon name="vehicle" class="w-7 h-7" />
              </div>
              <div>
                <h3 class="text-2xl font-semibold text-text-strong">Редагувати ТЗ</h3>
                <p class="text-sm text-text-muted">Оновіть інформацію про транспортний засіб</p>
              </div>
            </div>
            <button @click="closeEditModal" class="text-text-subtle hover:text-text-secondary transition-colors p-1.5 rounded-full hover:bg-surface-subtle absolute right-0 top-0">
              <SvgIcon name="close" class="w-5 h-5" />
            </button>
          </div>

          <form @submit.prevent="saveEditedVehicle" class="space-y-5" novalidate>
            
            <div class="space-y-1.5">
              <label class="text-sm font-medium text-text-body pl-1">Бортовий номер <span class="text-danger-500">*</span></label>
              <input
                  v-model="editBoardNumber"
                  type="text"
                  class="w-full bg-ink-cool-50 border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent-400 focus:ring-4 focus:ring-accent-50 transition-all"
                  :class="editValidationErrors.boardNumber ? 'border-danger-400 focus:border-danger-400 focus:ring-danger-50' : 'border-border'"
                  required
              >
              <p v-if="editValidationErrors.boardNumber" class="text-xs text-danger-500 pl-1 mt-1">{{ editValidationErrors.boardNumber }}</p>
            </div>

            <div class="space-y-1.5">
              <label class="text-sm font-medium text-text-body pl-1">Модель <span class="text-danger-500">*</span></label>
              <input
                  v-model="editModel"
                  type="text"
                  class="w-full bg-ink-cool-50 border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent-400 focus:ring-4 focus:ring-accent-50 transition-all"
                  :class="editValidationErrors.model ? 'border-danger-400 focus:border-danger-400 focus:ring-danger-50' : 'border-border'"
                  required
              >
              <p v-if="editValidationErrors.model" class="text-xs text-danger-500 pl-1 mt-1">{{ editValidationErrors.model }}</p>
            </div>

            <div class="space-y-1.5">
              <label class="text-sm font-medium text-text-body pl-1">Тип транспортного засобу <span class="text-danger-500">*</span></label>
              <div 
                @click="editType = editType === 'bus' ? 'trolleybus' : 'bus'"
                class="relative w-full h-[46px] bg-surface-hover/80 border border-border/50 rounded-2xl p-1 cursor-pointer flex items-center justify-between select-none overflow-hidden transition-all"
              >
                <!-- Sliding capsule slider background -->
                <div 
                  class="absolute top-1 bottom-1 rounded-xl bg-surface shadow-sm border border-border/20 transition-all duration-300 ease-out"
                  :style="{ 
                    left: editType === 'bus' ? '4px' : 'calc(50% + 2px)', 
                    right: editType === 'bus' ? 'calc(50% + 2px)' : '4px' 
                  }"
                ></div>
                
                <!-- Bus side label -->
                <div class="relative z-10 w-1/2 text-center text-xs font-semibold transition-colors duration-200 flex items-center justify-center gap-1.5"
                     :class="editType === 'bus' ? 'text-accent-600' : 'text-text-subtle'">
                  <SvgIcon name="vehicle" class="w-4 h-4" />
                  Автобус
                </div>
                
                <!-- Trolleybus side label -->
                <div class="relative z-10 w-1/2 text-center text-xs font-semibold transition-colors duration-200 flex items-center justify-center gap-1.5"
                     :class="editType === 'trolleybus' ? 'text-warning-600' : 'text-text-subtle'">
                  <SvgIcon name="vehicle" class="w-4 h-4 text-warning-500" />
                  Тролейбус
                </div>
              </div>
            </div>

            <!-- Autonomous battery field for Trolleybus (Edit) -->
            <transition
              enter-active-class="transition ease-out duration-200"
              enter-from-class="opacity-0 -translate-y-2"
              enter-to-class="opacity-100 translate-y-0"
              leave-active-class="transition ease-in duration-150"
              leave-from-class="opacity-100 translate-y-0"
              leave-to-class="opacity-0 -translate-y-2"
            >
              <div v-if="editType === 'trolleybus'" class="space-y-1.5 mt-3">
                <label class="flex items-center gap-3 cursor-pointer p-3 bg-warning-50/50 border border-warning-100/80 rounded-2xl transition-all hover:bg-warning-50">
                  <input
                    v-model="editHasBatteryAutonomous"
                    type="checkbox"
                    class="w-5 h-5 text-warning-600 border-border-strong rounded focus:ring-warning-500 focus:ring-offset-0 cursor-pointer"
                  >
                  <div class="flex flex-col">
                    <span class="text-sm font-semibold text-text-body">Автономний хід від батареї</span>
                    <span class="text-xs text-text-muted">Чи здатний тролейбус рухатися без контактної мережі</span>
                  </div>
                </label>
              </div>
            </transition>

            <div class="pt-6 border-t border-border-subtle flex flex-col sm:flex-row gap-3 justify-end">
              <button
                  type="button"
                  @click="closeEditModal"
                  class="px-6 py-3 rounded-2xl text-text-secondary bg-surface-subtle hover:bg-surface-hover font-medium transition-colors border border-transparent hover:border-border text-sm"
              >
                Скасувати
              </button>
              <button
                  type="submit"
                  class="px-8 py-3 rounded-2xl text-on-solid bg-accent-600 hover:bg-accent-700 font-medium shadow-[0_8px_16px_color-mix(in_srgb,var(--color-accent-500)_20%,transparent)] hover:shadow-[0_8px_20px_color-mix(in_srgb,var(--color-accent-500)_30%,transparent)] hover:-translate-y-0.5 transition-all text-sm"
              >
                Зберегти
              </button>
            </div>

          </form>
        </div>
      </div>
    </transition>

  </div>
</template>

<style scoped>
.menu-fade-enter-active,
.menu-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.menu-fade-enter-from,
.menu-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>