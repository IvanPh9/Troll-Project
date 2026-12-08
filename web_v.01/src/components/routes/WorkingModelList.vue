<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useWorkModesStore } from '@/stores/workModes'
import { useConstraintsStore } from '@/stores/constraints'

const workModesStore = useWorkModesStore()
const constraintsStore = useConstraintsStore()

const { workModes } = storeToRefs(workModesStore)
const { constraints } = storeToRefs(constraintsStore)
</script>

<template>
  <div class="flex-1 flex flex-col p-6 w-full max-w-7xl mx-auto mt-14 pb-20">
    <div class="mb-8 pb-4 border-b border-gray-200">
      <h2 class="text-2xl font-bold text-gray-900">Режими роботи та глобальні константи</h2>
      <p class="text-gray-500 text-sm mt-1">
        Довідник режимів праці водіїв (`workmodes` / `shiftintervals`) та нормативних обмежень підприємства (`globalconstraints`).
      </p>
    </div>

    <!-- Режими роботи -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
      <div
        v-for="mode in workModes"
        :key="mode.id"
        class="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between"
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
              <span class="font-medium text-gray-900">{{ mode.isLunchRequired ? 'Так' : 'Ні' }} ({{ mode.lunchesCount }})</span>
            </div>
            <div class="flex justify-between">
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
  </div>
</template>
