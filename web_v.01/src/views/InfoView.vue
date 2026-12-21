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

// Розділив activeClass на activeBgClass та activeTextClass для правильного успадкування кольору іконками
const navLinks = [
  {
    path: '/base/stops',
    label: 'Зупинки',
    activeBgClass: 'bg-teal-50/80 border-teal-400',
    activeTextClass: 'text-teal-700',
    icon: 'stops'
  },
  {
    path: '/base/route',
    label: 'Маршрути',
    activeBgClass: 'bg-slate-50/80 border-slate-400',
    activeTextClass: 'text-slate-700',
    icon: 'route'
  },
  {
    path: '/base/wmode',
    label: 'Режими роботи',
    activeBgClass: 'bg-amber-50/80 border-amber-400',
    activeTextClass: 'text-amber-700',
    icon: 'wmode'
  },
]

const route = useRoute()
const isBaseRoute = computed(() => route.path === '/base' || route.path === '/base/')
const isMapRoute = computed(() => route.path.startsWith('/base/stops'))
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
    activeBgClass: 'bg-green-50/80 border-green-400',
    activeTextClass: 'text-green-700',
    icon: 'plus'
  },
  {
    id: 'delete',
    label: 'Видалити',
    activeBgClass: 'bg-red-50/80 border-red-400',
    activeTextClass: 'text-red-700',
    icon: 'trash'
  },
  {
    id: 'assign-route',
    label: 'Призначити рейс',
    activeBgClass: 'bg-blue-50/80 border-blue-400',
    activeTextClass: 'text-blue-700',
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
  <div class="page-container min-h-screen flex flex-col bg-gray-50/50">

    <!-- Панель користувача: кружечок із літерою, що розширюється вліво (закріплений справа) -->
    <div
      v-if="!isConstructorRoute"
      @mouseenter="openUserTube"
      @mouseleave="scheduleCloseUserTube"
      @focusin="openUserTube"
      @focusout="scheduleCloseUserTube"
      class="fixed top-4 right-4 z-110 flex items-center justify-end h-11 p-[5px] rounded-full bg-white/55 hover:bg-white/75 backdrop-blur-xl border border-[rgb(222,222,227)] shadow-[0_8px_8px_rgba(31,38,135,0.04),_inset_0_1px_1px_rgba(255,255,255,0.6)] transition-colors duration-300 select-none"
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
            <router-link
              v-if="authStore.can(PERMISSIONS.USERS_MANAGE)"
              to="/users"
              title="Користувачі системи"
              class="h-8 px-2.5 rounded-full text-gray-500 hover:text-teal-700 hover:bg-teal-50/90 active:scale-95 transition-all duration-200 flex items-center gap-1.5 text-xs font-medium"
            >
              <SvgIcon name="user-add" class="w-4 h-4 flex-shrink-0" />
              <span>Користувачі</span>
            </router-link>

            <button
              type="button"
              @click="handleLogout"
              title="Вийти з системи"
              class="h-8 px-2.5 rounded-full text-gray-500 hover:text-red-600 hover:bg-red-50/90 active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-1.5 text-xs font-medium"
            >
              <svg class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Вийти</span>
            </button>

            <div class="w-px h-5 bg-gray-200/90 flex-shrink-0"></div>

            <div class="text-right leading-tight">
              <div class="text-xs font-semibold text-gray-800">
                {{ authStore.currentUser?.name || authStore.currentUser?.login || 'Користувач' }}
              </div>
              <div class="text-[10px] text-gray-500">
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
        class="w-8 h-8 rounded-full flex-shrink-0 bg-teal-500/15 text-teal-700 font-semibold flex items-center justify-center text-xs transition-transform duration-200 hover:scale-105 cursor-pointer outline-none"
      >
        {{ userInitial }}
      </button>
    </div>

    <nav v-if="!isConstructorRoute" class="flex flex-wrap justify-center items-center gap-3 p-4 fixed inset-x-0 z-100">

      <router-link
          :to="backDestination"
          class="flex flex-shrink-0 items-center justify-center w-11 h-11 rounded-full bg-white/55 backdrop-blur-xl border border-[rgb(222,222,227)] shadow-[0_8px_8px_rgba(31,38,135,0.04),_inset_0_1px_1px_rgba(255,255,255,0.6)] hover:bg-red-50/70 hover:border-red-300/80 hover:text-red-600 hover:scale-105 active:scale-95 text-gray-700 transition-all duration-300"
      >
        <SvgIcon name="arrow-left" class="w-5 h-5" />
      </router-link>

      <!-- Центральна частина: основне меню навігації -->
      <motion.div
          class="flex flex-wrap items-center justify-center rounded-full backdrop-blur-xl"
          :animate="{
            marginTop: isBaseRoute ? 0 : -2,
            gap: isBaseRoute ? 24 : 4,
            padding: isBaseRoute ? 5 : 6,
            border: isBaseRoute ? '0px solid rgb(222,222,227)' : '1px solid rgb(222,222,227)',
            backgroundColor: isBaseRoute ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,0.55)',
            boxShadow: isBaseRoute
              ? '0 0 0 rgba(0,0,0,0)'
              : '0 8px 8px rgba(31,38,135,0.04), inset 0 1px 1px rgba(255,255,255,0.6)'
          }"
          :transition="liquidSpring"
      >
        <motion.div
            v-for="link in navLinks"
            :key="link.path"
            :while-tap="{ scale: 0.94 }"
            :transition="liquidSpring"
            :style="{
              padding: isBaseRoute ? '2px 4px' : '0 1px'
            }"
        >
          <router-link
              :to="link.path"
              class="relative flex items-center justify-center outline-none overflow-hidden backdrop-blur-md group transition duration-750 "
              :class="[
                route.path.includes(link.path)
                  ? link.activeTextClass
                  : (isBaseRoute ?'text-gray-700 hover:scale-103 shadow-[0_8px_8px_rgba(31,38,135,0.04)]' : 'text-gray-700 hover:scale-107 ' )
              ]"
              :style="{
                borderRadius: isBaseRoute ? '20px' : '9999px'
              }"
          >
            <motion.div
                class="absolute inset-0 border transition duration-600 ease-in-out"
                :class="[
                  route.path.includes(link.path)
                    ? `${link.activeBgClass} shadow-sm`
                    : (isBaseRoute
                        ? 'border-gray-300 bg-white/60 group-hover:bg-gray-200/60'
                        : 'border-transparent bg-transparent group-hover:bg-gray-200/60')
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
          class="flex items-center gap-2 rounded-full backdrop-blur-xl bg-white/55 border border-gray-200 shadow-[0_8px_8px_rgba(31,38,135,0.04)] p-1.5 z-50"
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
                  : 'text-gray-600 hover:text-gray-900 hover:scale-105'
              ]"
          >
            <div
                class="absolute inset-0 border transition-colors duration-500 rounded-full pointer-events-none"
                :class="[
                  (isDeleteMode && btn.id === 'delete') || (isAssignRouteMode && btn.id === 'assign-route')
                    ? `${btn.activeBgClass} shadow-sm border-gray-200`
                    : 'border-transparent bg-transparent group-hover:bg-gray-200/50'
                ]"
            ></div>

            <div class="relative z-10 flex items-center justify-center pointer-events-none">
              <SvgIcon :name="btn.icon" class="w-4 h-4 flex-shrink-0" />
            </div>
          </button>
        </transition-group>
      </div>

    </nav>

    <div :class="isBaseRoute ? 'flex-1 flex flex-col justify-center items-center pb-20 mt-20' : 
                 isMapRoute ? 'relative flex-1 overflow-hidden' : 
                 'flex-1 p-6 flex justify-center mt-[72px]'">

      <template v-if="isBaseRoute">
        <h2 class="text-center text-3xl font-semibold font-sans mb-6">Інформаційна база</h2>
        <p class="text-gray-500 text-sm mb-8 text-center max-w-md">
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