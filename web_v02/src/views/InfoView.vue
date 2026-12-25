<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { motion, AnimatePresence } from 'motion-v'
import SvgIcon from '@/components/ui/SvgIcon.vue'
import { useDriversStore } from '@/stores/drivers'
import { useVehiclesStore } from '@/stores/vehicles'
import { useStopsStore } from '@/stores/stops'
import { useAuthStore } from '@/stores/auth'
import { PERMISSIONS } from '@/auth/permissions'

const router = useRouter()
const authStore = useAuthStore()

const isUserTubeOpen = ref(false)
let userTubeCloseTimer: ReturnType<typeof setTimeout> | null = null

const openUserTube = () => {
  if (userTubeCloseTimer) {
    clearTimeout(userTubeCloseTimer)
    userTubeCloseTimer = null
  }
  isUserTubeOpen.value = true
}

const scheduleCloseUserTube = () => {
  if (userTubeCloseTimer) clearTimeout(userTubeCloseTimer)
  userTubeCloseTimer = setTimeout(() => {
    isUserTubeOpen.value = false
    userTubeCloseTimer = null
  }, 120)
}

onBeforeUnmount(() => {
  if (userTubeCloseTimer) clearTimeout(userTubeCloseTimer)
})

const roleLabels: Record<string, string> = {
  admin: 'Адміністратор',
  dispatcher: 'Диспетчер',
  driver: 'Водій'
}

const userInitial = computed(() =>
  (authStore.currentUser?.name || authStore.currentUser?.login || 'U').trim().charAt(0).toUpperCase()
)

const userRoleLabel = computed(() => {
  const role = authStore.currentUser?.role
  return role ? (roleLabels[role] || role) : 'Користувач'
})

const handleLogout = async () => {
  isUserTubeOpen.value = false
  await authStore.logout()
  router.push('/login')
}

const driversStore = useDriversStore()
const vehiclesStore = useVehiclesStore()
const stopsStore = useStopsStore()

const isStopsPage = computed(() => route.path === '/base/stops' || route.path === '/base/stops/')

const isDeleteMode = computed(() => {
  if (isDriversPage.value) return driversStore.isDeleteMode
  if (isVehiclesPage.value) return vehiclesStore.isDeleteMode
  if (isStopsPage.value) return stopsStore.isDeleteMode
  return false
})
const isAssignRouteMode = computed(() => {
  if (isDriversPage.value) return driversStore.isAssignRouteMode
  if (isVehiclesPage.value) return vehiclesStore.isAssignRouteMode
  return false
})

// section → data-section на вкладці: активна вкладка бере акцент свого розділу з tokens.css
const navLinks = [
  {
    path: '/base/stops',
    section: 'stops',
    label: 'Зупинки',
    icon: 'stops'
  },
  {
    path: '/base/route',
    section: 'routes',
    label: 'Маршрути',
    icon: 'route'
  },
  {
    path: '/base/wmode',
    section: 'wmode',
    label: 'Режими роботи',
    icon: 'wmode'
  },
  {
    path: '/base/users',
    section: 'users',
    label: 'Користувачі',
    icon: 'user-add',
    permission: PERMISSIONS.USERS_MANAGE
  },
]

// Вкладки з permission показуються лише ролям, які мають це право (вкладка «Користувачі» — тільки адмін)
const visibleNavLinks = computed(() =>
  navLinks.filter(link => !link.permission || authStore.can(link.permission))
)

const route = useRoute()
const isBaseRoute = computed(() => route.path === '/base' || route.path === '/base/')
const isMapRoute = computed(() => route.path.startsWith('/base/stops'))
// Розділ поточної сторінки → data-section: з нього tokens.css бере акцентні кольори
// Розділи без вкладки в навігації (відкриваються з головної) — свої акценти теж
const extraSections = [
  { path: '/base/vehicle', section: 'vehicles' },
  { path: '/base/drivers', section: 'drivers' }
]
const currentSection = computed(() =>
  [...navLinks, ...extraSections].find(link => route.path.startsWith(link.path))?.section
)
const isDriversPage = computed(() => route.path.startsWith('/base/drivers'))
const isVehiclesPage = computed(() => route.path.startsWith('/base/vehicle'))
const isConstructorRoute = computed(() => route.path.startsWith('/base/route/create') || route.name === 'route-detail' || (route.path.startsWith('/base/route/') && route.path !== '/base/route'))

const backDestination = computed(() => {
  if (route.name === 'stop-detail' || (route.path.startsWith('/base/stops/') && !isStopsPage.value)) {
    return '/base/stops'
  }
  if (route.name === 'driver-profile' || route.name === 'driver-add' || (route.path.startsWith('/base/drivers/') && route.path !== '/base/drivers')) {
    return '/base/drivers'
  }
  return '/'
})

const showActions = computed(() => isDriversPage.value || isVehiclesPage.value || isStopsPage.value)

const actionButtons = [
  {
    id: 'add',
    label: 'Додати',
    activeBgClass: 'bg-success-soft/80 border-success-strong',
    activeTextClass: 'text-success-text',
    icon: 'plus'
  },
  {
    id: 'delete',
    label: 'Видалити',
    activeBgClass: 'bg-danger-soft/80 border-danger-strong',
    activeTextClass: 'text-danger-text',
    icon: 'trash'
  },
  {
    id: 'assign-route',
    label: 'Призначити рейс',
    activeBgClass: 'bg-info-soft/80 border-info-strong',
    activeTextClass: 'text-info-text',
    icon: 'assign-route'
  }
]

const displayedActionButtons = computed(() => {
  if (isStopsPage.value) {
    return actionButtons.filter(btn => btn.id === 'add' || btn.id === 'delete')
  }
  return actionButtons
})

const handleAction = (btn: any) => {
  if (isDriversPage.value) {
    if (btn.id === 'add') {
      driversStore.isAddDriverModalOpen = true
    } else if (btn.id === 'delete') {
      driversStore.isDeleteMode = !driversStore.isDeleteMode
      driversStore.isAssignRouteMode = false
    } else if (btn.id === 'assign-route') {
      driversStore.isAssignRouteMode = !driversStore.isAssignRouteMode
      driversStore.isDeleteMode = false
    }
  } else if (isVehiclesPage.value) {
    if (btn.id === 'add') {
      vehiclesStore.isAddVehicleModalOpen = true
    } else if (btn.id === 'delete') {
      vehiclesStore.isDeleteMode = !vehiclesStore.isDeleteMode
      vehiclesStore.isAssignRouteMode = false
    } else if (btn.id === 'assign-route') {
      vehiclesStore.isAssignRouteMode = !vehiclesStore.isAssignRouteMode
      vehiclesStore.isDeleteMode = false
    }
  } else if (isStopsPage.value) {
    if (btn.id === 'add') {
      stopsStore.isAddStopModalOpen = true
    } else if (btn.id === 'delete') {
      stopsStore.isDeleteMode = !stopsStore.isDeleteMode
    }
  }
}

const liquidSpring = {
  type: 'spring',
  stiffness: 260,
  damping: 20,
  mass: 0.9
}

const textSpring = {
  type: 'spring',
  stiffness: 300,
  damping: 24,
  mass: 0.6
}
</script>

<template>
  <div class="page-container min-h-screen flex flex-col bg-surface-subtle/50">

    <!-- Панель користувача: кружечок із літерою, що розширюється вліво (закріплений справа) -->
    <div
      v-if="!isConstructorRoute"
      @mouseenter="openUserTube"
      @mouseleave="scheduleCloseUserTube"
      @focusin="openUserTube"
      @focusout="scheduleCloseUserTube"
      class="fixed top-4 right-4 z-110 flex items-center justify-end h-11 p-[5px] rounded-full bg-surface/55 hover:bg-surface/75 backdrop-blur-xl border border-glass-border shadow-glass transition-colors duration-300 select-none"
    >
      <AnimatePresence>
        <motion.div
          v-if="isUserTubeOpen"
          key="user-tube-content"
          class="overflow-hidden flex items-center"
          :initial="{ width: 0, opacity: 0, filter: 'blur(4px)' }"
          :animate="{ width: 'auto', opacity: 1, filter: 'blur(0px)' }"
          :exit="{ width: 0, opacity: 0, filter: 'blur(4px)' }"
          :transition="textSpring"
        >
          <div class="flex items-center gap-2.5 pl-1 pr-2.5 whitespace-nowrap">
            <button
              type="button"
              @click="handleLogout"
              title="Вийти з системи"
              class="h-8 px-2.5 rounded-full text-text-muted hover:text-danger hover:bg-danger-soft/90 active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-1.5 text-xs font-medium"
            >
              <SvgIcon name="logout" class="w-4 h-4 flex-shrink-0" />
              <span>Вийти</span>
            </button>

            <div class="w-px h-5 bg-surface-pressed/90 flex-shrink-0"></div>

            <div class="text-right leading-tight">
              <div class="text-xs font-semibold text-text-strong">
                {{ authStore.currentUser?.name || authStore.currentUser?.login || 'Користувач' }}
              </div>
              <div class="text-[10px] text-text-muted">
                {{ userRoleLabel }}
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      <!-- Закріплений справа кружечок із буковкою -->
      <button
        type="button"
        @click="isUserTubeOpen = !isUserTubeOpen"
        :title="authStore.currentUser?.name || authStore.currentUser?.login || 'Профіль'"
        class="w-8 h-8 rounded-full flex-shrink-0 bg-accent/15 text-accent-text font-semibold flex items-center justify-center text-xs transition-transform duration-200 hover:scale-105 cursor-pointer outline-none"
      >
        {{ userInitial }}
      </button>
    </div>

    <nav v-if="!isConstructorRoute" class="flex flex-wrap justify-center items-center gap-3 p-4 fixed inset-x-0 z-100">

      <router-link
          :to="backDestination"
          class="flex flex-shrink-0 items-center justify-center w-11 h-11 rounded-full bg-surface/55 backdrop-blur-xl border border-glass-border shadow-glass hover:bg-danger-soft/70 hover:border-danger-strong/80 hover:text-danger hover:scale-105 active:scale-95 text-text-body transition-all duration-300"
      >
        <SvgIcon name="arrow-left" class="w-5 h-5" />
      </router-link>

      <!-- Центральна частина: основне меню навігації -->
      <motion.div
          class="flex flex-wrap items-center justify-center rounded-full backdrop-blur-xl border-solid border-glass-border transition-[background-color,box-shadow] duration-500"
          :class="isBaseRoute ? 'bg-transparent shadow-none' : 'bg-surface/55 shadow-glass'"
          :animate="{
            marginTop: isBaseRoute ? 0 : -2,
            gap: isBaseRoute ? 24 : 4,
            padding: isBaseRoute ? 5 : 6,
            borderWidth: isBaseRoute ? 0 : 1
          }"
          :transition="liquidSpring"
      >
        <motion.div
            v-for="link in visibleNavLinks"
            :key="link.path"
            :while-tap="{ scale: 0.94 }"
            :transition="liquidSpring"
            :style="{
              padding: isBaseRoute ? '2px 4px' : '0 1px'
            }"
        >
          <router-link
              :to="link.path"
              :data-section="link.section"
              class="relative flex items-center justify-center outline-none overflow-hidden backdrop-blur-md group transition duration-750 "
              :class="[
                route.path.includes(link.path)
                  ? 'text-accent-text'
                  : (isBaseRoute ?'text-text-body hover:scale-103 shadow-glass-sm' : 'text-text-body hover:scale-107 ' )
              ]"
              :style="{
                borderRadius: isBaseRoute ? '20px' : '9999px'
              }"
          >
            <motion.div
                class="absolute inset-0 border transition duration-600 ease-in-out"
                :class="[
                  route.path.includes(link.path)
                    ? 'bg-accent-soft/80 border-accent-strong shadow-sm'
                    : (isBaseRoute
                        ? 'border-border-strong bg-surface/60 group-hover:bg-surface-pressed/60'
                        : 'border-transparent bg-transparent group-hover:bg-surface-pressed/60')
                ]"
                :animate="{ borderRadius: isBaseRoute ? 30 : 9999 }"
                :transition="liquidSpring"
            />

            <motion.div
                class="relative z-10 flex items-center"
                :animate="{
                  paddingTop: isBaseRoute ? 12 : 12,
                  paddingBottom: isBaseRoute ? 12 : 12,
                  paddingLeft: isBaseRoute ? 32 : 12,
                  paddingRight: isBaseRoute ? 32 : 12
                }"
                :transition="liquidSpring"
            >
              <div class="flex items-center justify-center w-5 h-5 flex-shrink-0">
                <SvgIcon :name="link.icon" class="w-5 h-5 flex-shrink-0" />
              </div>

              <AnimatePresence>
                <motion.span
                    v-if="isBaseRoute"
                    class="whitespace-nowrap text-sm font-medium"
                    :initial="{ opacity: 0, width: 0, marginLeft: 0, filter: 'blur(4px)' }"
                    :animate="{ opacity: 1, width: 'auto', marginLeft: 10, filter: 'blur(0px)' }"
                    :exit="{ opacity: 0, width: 0, marginLeft: 0, filter: 'blur(4px)' }"
                    :transition="textSpring"
                >{{ link.label }}</motion.span>
              </AnimatePresence>
            </motion.div>
          </router-link>
        </motion.div>
      </motion.div>

      <!-- Кнопки швидких дій для водіїв/ТЗ (плавний CSS слайд у центрі) -->
      <div class="actions-wrapper flex-shrink-0" :class="{ 'active': showActions }">
        <transition-group 
          name="btn-list" 
          tag="div" 
          class="flex items-center gap-2 rounded-full backdrop-blur-xl bg-surface/55 border border-border shadow-glass-sm p-1.5 z-50"
        >
          <button
              v-for="btn in displayedActionButtons"
              :key="btn.id"
              @click.stop="handleAction(btn)"
              class="relative flex items-center justify-center w-8 h-8 rounded-full transition-all duration-400 group outline-none overflow-hidden"
              :title="btn.label"
              :class="[
                (isDeleteMode && btn.id === 'delete') || (isAssignRouteMode && btn.id === 'assign-route')
                  ? btn.activeTextClass
                  : 'text-text-secondary hover:text-text hover:scale-105'
              ]"
          >
            <div
                class="absolute inset-0 border transition-colors duration-500 rounded-full pointer-events-none"
                :class="[
                  (isDeleteMode && btn.id === 'delete') || (isAssignRouteMode && btn.id === 'assign-route')
                    ? `${btn.activeBgClass} shadow-sm border-border`
                    : 'border-transparent bg-transparent group-hover:bg-surface-pressed/50'
                ]"
            ></div>

            <div class="relative z-10 flex items-center justify-center pointer-events-none">
              <SvgIcon :name="btn.icon" class="w-4 h-4 flex-shrink-0" />
            </div>
          </button>
        </transition-group>
      </div>

    </nav>

    <div :data-section="currentSection" :class="isBaseRoute ? 'flex-1 flex flex-col justify-center items-center pb-20 mt-20' : 
                 isMapRoute ? 'relative flex-1 overflow-hidden' : 
                 'flex-1 p-6 flex justify-center mt-[72px]'">

      <template v-if="isBaseRoute">
        <h2 class="text-center text-3xl font-semibold font-sans mb-6">Інформаційна база</h2>
        <p class="text-text-muted text-sm mb-8 text-center max-w-md">
          Виберіть потрібний розділ у меню вище для початку роботи з базою даних.
        </p>
      </template>

      <div :class="isBaseRoute || !isMapRoute ? 'inner-content relative w-full max-w-7xl' : 'absolute inset-0'">
        <router-view v-slot="{ Component, route }">
          <transition :name="isConstructorRoute ? '' : 'page-fade'" mode="out-in">
            <component :is="Component" :key="isConstructorRoute ? 'route-constructor-persistent' : route.path" />
          </transition>
        </router-view>
      </div>

    </div>
  </div>
</template>

<style scoped>
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.page-fade-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.page-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.actions-wrapper {
  display: flex;
  align-items: center;
  overflow: hidden;
  max-width: 0;
  opacity: 0;
  width: max-content;
  transform: scale(0.95);
  pointer-events: none;
  transition: max-width 0.4s cubic-bezier(0.25, 1, 0.5, 1),
              opacity 0.3s cubic-bezier(0.25, 1, 0.5, 1),
              transform 0.3s cubic-bezier(0.25, 1, 0.5, 1);
}

.actions-wrapper.active {
  max-width: 180px;
  opacity: 1;
  transform: scale(1);
  pointer-events: auto !important;
}

/* Animations for TransitionGroup buttons */
.btn-list-move,
.btn-list-enter-active,
.btn-list-leave-active {
  transition: all 0.4s cubic-bezier(0.25, 1, 0.5, 1);
}
.btn-list-enter-from,
.btn-list-leave-to {
  opacity: 0;
  transform: scale(0.5) translateX(-20px);
  width: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
}
.btn-list-leave-active {
  position: absolute;
}
</style>