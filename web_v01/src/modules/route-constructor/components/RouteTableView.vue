<template>
  <div class="w-full h-full select-none flex flex-col overflow-hidden"
       :class="isViewMode ? 'bg-white' : 'bg-white/55 backdrop-blur-[6px]'"
       style="font-family:'Inter',sans-serif;">

    <!-- ════════════════════════════════════════
         VIEW MODE HEADER (Modal Only)
    ════════════════════════════════════════ -->
    <div v-if="isViewMode"
         class="px-6 py-3 border-b border-gray-200 flex items-center justify-between gap-4 shrink-0 bg-white z-30">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-9 h-9 rounded-lg border-[1.5px] flex items-center justify-center font-bold text-sm tracking-tight bg-white shrink-0"
             :style="{
               borderColor: routeColor,
               color: routeColor,
               backgroundImage: `linear-gradient(${routeColor}16 1px, transparent 1px), linear-gradient(90deg, ${routeColor}16 1px, transparent 1px)`,
               backgroundSize: '6px 6px'
             }">
          {{ routeNumber || '1' }}{{ routeLetter }}
        </div>
        <div class="min-w-0">
          <h2 class="text-sm font-bold text-gray-900 leading-tight">Табличний вигляд маршруту</h2>
          <p class="text-[11px] text-gray-500 whitespace-normal break-words leading-snug">{{ routeSummaryLabel }}</p>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button type="button"
                @click="toggleLocalShowTree"
                class="relative w-7 h-7 rounded-full border flex items-center justify-center transition-[background-color,border-color,color,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shadow-2xs"
                :class="!localShowTree ? 'text-white border-transparent' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'"
                :style="!localShowTree ? { backgroundColor: routeColor } : undefined"
                :title="localShowTree ? 'Сховати схемку' : 'Показати схемку'">
          <span class="absolute inset-0 flex items-center justify-center transition-all duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                :class="!localShowTree ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 rotate-12 pointer-events-none'">
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
              <line x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
          </span>
          <span class="absolute inset-0 flex items-center justify-center transition-all duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                :class="localShowTree ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 -rotate-12 pointer-events-none'">
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
          </span>
        </button>
        <div class="inline-flex items-center bg-white border border-gray-200/90 rounded-full p-0.5 shadow-2xs gap-0.5 mr-1">
          <button type="button"
                  @click="stepLocalScale(0.1)"
                  :disabled="effectiveScale >= 1.499"
                  class="w-6 h-6 rounded-full flex items-center justify-center transition cursor-pointer"
                  :class="effectiveScale >= 1.499 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100'"
                  title="Збільшити масштаб таблиці">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <button type="button"
                  @click="stepLocalScale(-0.1)"
                  :disabled="effectiveScale <= 0.701"
                  class="w-6 h-6 rounded-full flex items-center justify-center transition cursor-pointer"
                  :class="effectiveScale <= 0.701 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100'"
                  title="Зменшити масштаб таблиці">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
              <path d="M5 12h14" />
            </svg>
          </button>
          <button type="button"
                  @click="resetLocalScale"
                  class="h-6 px-2 rounded-full text-[11px] font-bold tabular-nums leading-none flex items-center justify-center transition cursor-pointer"
                  :class="effectiveScalePct !== 100 ? 'bg-gray-100 text-gray-900 hover:bg-gray-200' : 'text-gray-600 hover:bg-gray-100'"
                  title="Скинути масштаб на 100%">
            {{ effectiveScalePct }}%
          </button>
        </div>
        <button type="button"
                @click="$emit('edit-route')"
                class="px-3.5 py-1.5 rounded-xl text-xs font-bold text-gray-900 bg-[#FDE067] hover:bg-[#fcd642] transition cursor-pointer">
          Редагувати
        </button>
        <button type="button"
                @click="$emit('close')"
                class="w-8 h-8 rounded-full border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-100 flex items-center justify-center transition cursor-pointer"
                title="Закрити таблицю">
          ✕
        </button>
      </div>
    </div>

    <!-- ════════════════════════════════════════
         PINNED TOP HEADER BAND (Always stays at top: Deck Switcher + Title + Period Pills)
    ════════════════════════════════════════ -->
    <div class="flex items-end w-full shrink-0 relative z-20"
         :class="isViewMode ? 'px-6 pt-3 bg-white' : 'pl-[24px] pr-2.5 pt-[16px] bg-transparent'"
         :style="bodyScrollbarW > 0 ? { paddingRight: ((isViewMode ? 24 : 10) + bodyScrollbarW) + 'px' } : undefined">

      <!-- Zone 1 Top: Switcher Pill (`[Час]` / `[Інтервали]` + arrow) -->
      <div class="shrink-0 flex items-end justify-end"
           :style="{ minHeight: isViewMode ? '68px' : '98px' }">
        <div class="w-[376px] flex items-end justify-end pr-[2px] pb-[4px]"
             :style="{ zoom: effectiveScale !== 1 ? effectiveScale : undefined }">
          <button type="button"
                  @click="toggleTableDeck"
                  class="group relative flex items-end justify-end gap-[2px] cursor-pointer"
                  :title="activeTableTab === 'intervals' ? 'Перемкнути на «Час проходження»' : 'Перемкнути на «Інтервали»'">
            <span class="inline-grid items-start mb-[10px]">
              <span class="col-start-1 row-start-1 justify-self-end relative -left-[3.5px] -top-[3.5px] pointer-events-none z-[1]">
                <span class="h-[25px] px-2.5 rounded-[11px] border border-[#BDBDBD] bg-[#F1F3F5] text-[12.5px] font-semibold inline-flex items-center whitespace-nowrap transition-colors group-hover:border-gray-500"
                      :class="{ 'deck-mini-back-settle': isDeckSwitching }">
                  <span class="opacity-0 select-none">{{ activeTableTab === 'intervals' ? 'Інтервали' : 'Час' }}</span>
                </span>
              </span>
              <span v-if="isDeckSwitching"
                    class="deck-mini-discard pointer-events-none col-start-1 row-start-1 justify-self-end h-[25px] px-2.5 rounded-[11px] border border-[#BDBDBD] bg-white text-[12.5px] font-semibold inline-flex items-center whitespace-nowrap z-[2]">
                <span class="opacity-0 select-none">{{ activeTableTab === 'intervals' ? 'Інтервали' : 'Час' }}</span>
              </span>
              <span class="relative col-start-1 row-start-1 justify-self-end h-[25px] px-2.5 rounded-[11px] border border-[#BDBDBD] bg-white text-[12.5px] font-semibold text-[#111827] inline-flex items-center justify-center group-hover:border-gray-500 transition-colors whitespace-nowrap shadow-2xs"
                    :class="isDeckSwitching ? 'deck-mini-deal z-[3]' : 'z-[2]'">
                {{ activeTableTab === 'intervals' ? 'Час' : 'Інтервали' }}
              </span>
            </span>
            <svg width="17" height="17" viewBox="269 106 13 13" fill="none"
                 class="shrink-0 transition-transform duration-200 group-hover:translate-y-[1px]"
                 :class="isDeckSwitching ? 'scale-90 opacity-60' : 'scale-100 opacity-100'">
              <path d="M273.526 106C270.793 106 269 107.784 269 110.808L269 112.449C269 112.903 269.341 113.215 269.757 113.215C270.173 113.215 270.513 112.903 270.513 112.449L270.513 110.862C270.513 108.692 271.809 107.492 273.581 107.492C275.353 107.492 276.594 108.692 276.594 110.862L276.594 115.155L276.662 116.721L275.66 115.535L273.97 113.812C273.833 113.677 273.67 113.595 273.445 113.595C273.015 113.595 272.708 113.887 272.708 114.334C272.708 114.517 272.797 114.728 272.94 114.877L276.792 118.763C276.942 118.919 277.146 119 277.351 119C277.562 119 277.767 118.919 277.917 118.763L281.768 114.877C281.911 114.728 282 114.517 282 114.334C282 113.887 281.693 113.595 281.264 113.595C281.039 113.595 280.868 113.677 280.739 113.812L279.048 115.535L278.039 116.721L278.114 115.155L278.114 110.896C278.114 107.824 276.24 106 273.526 106Z" fill="#9F9F9F"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- Zone 2 Top: Pinned Title + Synchronized Horizontally-Scrollable Period Pills -->
      <div class="flex-1 min-w-0 flex flex-col">
        <div class="flex items-end gap-2.5 pb-[7px] shrink-0"
             :style="{ paddingLeft: Math.round(8 * effectiveScale) + 'px' }"
             :class="isViewMode ? 'h-[26px]' : 'h-[56px]'">
          <Transition name="deck-chip" mode="out-in">
            <span :key="activeTableTab" class="text-[15.5px] font-bold text-[#111827] leading-none tracking-tight inline-block">
              {{ activeTableTab === 'intervals' ? 'Інтервали' : 'Час проходження' }}
            </span>
          </Transition>
          <button v-if="editable && hasIdenticalAdjacentCols"
                  type="button"
                  @click="editingPeriodCol = null; $emit('coalesce-schedule-periods', currentScheduleKind)"
                  class="px-2.5 py-0.5 rounded-full border border-blue-200 bg-blue-50/90 hover:bg-blue-100 text-[12px] font-semibold text-blue-700 leading-none inline-flex items-center gap-1 cursor-pointer transition -mb-[1px]"
                  title="Склеїти суміжні колонки з однаковими даними (у БД проміжки лишаться об'єднаними)">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <span>Склеїти однакові</span>
          </button>
          <div v-if="hasDeckOverflow" class="inline-flex items-center gap-1 -mb-[2px]">
            <button type="button"
                    @click="scrollDeckByCols(-1)"
                    :disabled="!canScrollLeft"
                    class="w-6 h-6 rounded-full border border-[#BDBDBD] bg-white flex items-center justify-center transition cursor-pointer disabled:opacity-35 disabled:cursor-default"
                    :class="canScrollLeft ? 'text-gray-700 hover:bg-gray-100 hover:border-gray-500' : 'text-gray-300'"
                    title="Прокрутити проміжки ліворуч">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button type="button"
                    @click="scrollDeckByCols(1)"
                    :disabled="!canScrollRight"
                    class="w-6 h-6 rounded-full border border-[#BDBDBD] bg-white flex items-center justify-center transition cursor-pointer disabled:opacity-35 disabled:cursor-default"
                    :class="canScrollRight ? 'text-gray-700 hover:bg-gray-100 hover:border-gray-500' : 'text-gray-300'"
                    title="Прокрутити проміжки праворуч">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        <div class="relative w-full">
          <div ref="headerScrollRef"
               class="w-full overflow-hidden pb-[4px]"
               @scroll="onHeaderFocusScroll"
               @wheel="onDeckHeaderWheel">
            <div ref="headerTransformRef" class="w-max will-change-transform">
              <div class="w-max flex items-end pl-[8px]"
                   @mouseleave="hoveredPeriodCol = null"
                   :class="[
                     editable ? 'pr-[8px]' : 'pr-[6px]',
                     { 'deck-pills-shuffle': isDeckSwitching }
                   ]"
                   :style="{ zoom: effectiveScale !== 1 ? effectiveScale : undefined }">
              <div v-for="(col, colIdx) in activeColumns" :key="'hdr-' + (col.id || colIdx)"
                   @mouseenter="hoveredPeriodCol = colIdx"
                   :style="{ width: colTrackPx + 'px' }"
                   class="shrink-0 pr-[8px] relative group/colhdr">
                <div data-period-pill="true"
                     @click="focusColumnPeriod(colIdx)"
                     class="w-full h-[38px] rounded-[11px] border bg-white px-2.5 flex items-center justify-between gap-1 transition cursor-pointer group/pill"
                     :class="[
                       editable && editingPeriodCol === colIdx
                         ? 'border-blue-500 ring-2 ring-blue-100'
                         : columnHasError(colIdx)
                           ? 'border-red-400 bg-red-50/20'
                           : hoveredPeriodCol === colIdx
                             ? 'border-emerald-500 bg-emerald-50/35 shadow-2xs'
                             : (isColumnActive(colIdx) ? 'border-gray-600' : 'border-[#BDBDBD] hover:border-gray-500')
                     ]">

                  <button v-if="editable"
                          type="button"
                          @click.stop="e => openPeriodEditor(colIdx, e)"
                          class="text-[14px] font-bold text-[#111827] hover:text-blue-700 tabular-nums tracking-tight whitespace-nowrap cursor-pointer flex items-center gap-1.5 min-w-0"
                          title="Змінити час проміжку">
                    <span v-if="columnHasError(colIdx)" class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
                    <span>{{ formatCompactRange(col.period) }}</span>
                  </button>
                  <span v-else class="text-[14px] font-bold text-[#111827] tabular-nums tracking-tight whitespace-nowrap flex items-center gap-1.5 mx-auto">
                    <span v-if="columnHasError(colIdx)" class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
                    <span>{{ formatCompactRange(col.period) }}</span>
                  </span>

                  <div v-if="editable" class="flex items-center gap-1 shrink-0" @click.stop>
                    <button type="button"
                            @click="editingPeriodCol = null; $emit('split-schedule-period', currentScheduleKind, colIdx, null)"
                            class="w-5 h-5 rounded text-gray-600 hover:text-black flex items-center justify-center transition cursor-pointer"
                            title="Поділити проміжок">
                      <SvgIcon name="split" class="w-3.5 h-3.5" />
                    </button>
                    <button v-if="activeColumns.length > 1"
                            type="button"
                            @click="editingPeriodCol = null; $emit('remove-schedule-period', currentScheduleKind, colIdx)"
                            class="w-4 h-5 rounded text-gray-300 opacity-0 group-hover/pill:opacity-100 hover:text-red-600 flex items-center justify-center transition text-[12px] leading-none cursor-pointer"
                            title="Видалити проміжок">
                      ✕
                    </button>
                  </div>
                </div>

                <!-- Glue Seam Button Between Adjacent Columns -->
                <button v-if="editable && colIdx < activeColumns.length - 1"
                        type="button"
                        @click.stop="editingPeriodCol = null; $emit('merge-schedule-periods', currentScheduleKind, colIdx)"
                        class="absolute right-[-5.5px] top-1/2 -translate-y-1/2 w-[19px] h-[19px] rounded-full border flex items-center justify-center z-20 transition cursor-pointer shadow-2xs"
                        :class="areColsIdentical(colIdx)
                          ? 'bg-blue-50 border-blue-300 text-blue-600 hover:bg-blue-100 opacity-100'
                          : 'bg-white border-[#BDBDBD] text-gray-500 hover:text-blue-600 hover:border-blue-400 opacity-0 group-hover/colhdr:opacity-100'"
                        :title="areColsIdentical(colIdx) ? 'Склеїти однакові проміжки' : 'Склеїти з наступним проміжком'">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </button>
              </div>

              <!-- (+) Circular Button -->
              <div v-if="editable" class="shrink-0 pl-[2.5px]">
                <button type="button"
                        @click="onAddPeriodClick"
                        class="w-[38px] h-[38px] rounded-full border border-[#BDBDBD] bg-white text-[#706E6E] hover:text-black hover:border-gray-500 flex items-center justify-center transition cursor-pointer"
                        title="Додати проміжок часу">
                  <svg width="14" height="14" viewBox="0 0 11 11" fill="none">
                    <path d="M0.748 6.248H4.752V10.252C4.752 10.659 5.087 11 5.5 11C5.913 11 6.248 10.659 6.248 10.252V6.248H10.252C10.659 6.248 11 5.9135 11 5.5C11 5.0865 10.659 4.7518 10.252 4.7518H6.248V0.7482C6.248 0.3413 5.913 0 5.5 0C5.087 0 4.752 0.3413 4.752 0.7482V4.7518H0.748C0.341 4.7518 0 5.0865 0 5.5C0 5.9135 0.341 6.248 0.748 6.248Z" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>
            </div>
          </div>

          <div class="deck-edge-blur-left pointer-events-none absolute top-0 bottom-[4px] left-0 w-[20px] z-[24] transition-opacity duration-150"
               :class="canScrollLeft ? 'opacity-100' : 'opacity-0'"></div>
          <div class="deck-edge-fade-left pointer-events-none absolute top-0 bottom-[4px] left-0 w-[20px] z-[25] transition-opacity duration-150"
               :class="canScrollLeft ? 'opacity-100' : 'opacity-0'"></div>
          <div class="deck-edge-blur-right pointer-events-none absolute top-0 bottom-[4px] right-0 w-[18px] z-[24] transition-opacity duration-150"
               :class="canScrollRight ? 'opacity-100' : 'opacity-0'"></div>
          <div class="deck-edge-fade-right pointer-events-none absolute top-0 bottom-[4px] right-0 w-[18px] z-[25] transition-opacity duration-150"
               :class="canScrollRight ? 'opacity-100' : 'opacity-0'"></div>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════
         SCROLLABLE TABLE BODY (Rows slide cleanly behind Top Mist Fade under Pinned Header)
    ════════════════════════════════════════ -->
    <div class="relative flex-1 min-h-0 w-full">
      <!-- Top Frosted Mist Fade (dissolves vertically scrolled rows smoothly right under the pinned header!) -->
      <div class="deck-edge-blur-top pointer-events-none absolute top-0 left-0 right-0 h-[20px] z-[24] transition-opacity duration-150"
           :class="canScrollUp ? 'opacity-100' : 'opacity-0'"></div>
      <div class="deck-edge-fade-top pointer-events-none absolute top-0 left-0 right-0 h-[20px] z-[25] transition-opacity duration-150"
           :class="canScrollUp ? 'opacity-100' : 'opacity-0'"></div>

      <div ref="bodyScrollRef"
           @scroll="onBodyScroll"
           class="table-body-y-scroll w-full h-full overflow-y-auto overflow-x-hidden">
        <div class="flex items-start pb-20 w-full"
             :class="isViewMode ? 'px-6' : 'pl-[24px] pr-2.5'">

      <!-- ══════════════════════════════════════
           ZONE 1: FIXED LEFT SPINE BODY (Gutter + Route Spine Card + Bridge)
      ═══════════════════════════════════════ -->
      <div class="shrink-0 flex flex-col w-[376px] pt-[8px]"
           :style="{ zoom: effectiveScale !== 1 ? effectiveScale : undefined }">

        <!-- Spine Rows (Gutter 26px + Spine Card 334px + Bridge 16px) -->
        <div v-for="(row, rIdx) in renderedRows" :key="'sp-' + row.rowKey"
             :ref="el => setSpineRowRef(row.rowKey, el)"
             class="flex items-stretch box-border">

          <!-- Left Gutter Pill (26px) — anchored at top, expands smoothly downward without opacity fade -->
          <div class="w-[26px] shrink-0 pr-[6px] flex items-stretch justify-end py-[4px]">
            <template v-if="editable && row.kind === 'segment'">
              <div :ref="el => setGutterPillRef(row.rowKey, el)"
                   class="w-[19px] min-h-[34px] rounded-full border border-[#BDBDBD] bg-white flex flex-col items-center justify-between py-[4px] overflow-hidden"
                   :class="expandedStopKeys.has(row.rowKey) ? 'h-full' : 'h-[34px]'">
                <button type="button"
                        @click="toggleStopsRow(row.rowKey)"
                        class="w-full h-[9px] flex items-center justify-center text-[#52525B] hover:text-[#111827] transition-colors cursor-pointer shrink-0"
                        :title="expandedStopKeys.has(row.rowKey) ? 'Згорнути зупинки' : `Розгорнути зупинки (${row.stops.length})`">
                  <svg width="8.5" height="5" viewBox="0 0 6 4" fill="currentColor"
                       class="transition-transform duration-200 ease-out"
                       :class="expandedStopKeys.has(row.rowKey) ? 'rotate-180' : 'rotate-0'">
                    <path d="M3 4C3.118 3.996 3.227 3.945 3.314 3.836L5.885 0.791C5.959 0.705 6 0.595 6 0.466C6 0.207 5.824 0 5.601 0C5.493 0 5.388 0.051 5.31 0.141L3.003 2.885L0.69 0.141C0.612 0.055 0.511 0 0.399 0C0.176 0 0 0.207 0 0.466C0 0.595 0.041 0.705 0.115 0.791L2.689 3.836C2.78 3.945 2.882 4 3 4Z"/>
                  </svg>
                </button>

                <div class="w-full flex flex-col items-center shrink-0">
                  <div class="w-full overflow-hidden transition-[height,margin] duration-200 ease-out flex items-center justify-center"
                       :class="expandedStopKeys.has(row.rowKey) ? 'h-[14px] mb-[5px]' : 'h-0 mb-0'">
                    <button type="button"
                            @click="row.isBranch
                              ? $emit('add-branch', null, row.branchId, row.sectionIdx > 0 ? row.sectionStartNodeId : null, null)
                              : $emit('add-branch', row.segIdx, null, null, null)"
                            class="w-full flex items-center justify-center text-[#526078] hover:text-[#111827] transition-colors cursor-pointer"
                            :title="row.isBranch ? 'Створити субальтернативу' : 'Створити альтернативу'">
                      <SvgIcon name="branch" class="w-[11.5px] h-[11px]" />
                    </button>
                  </div>
                  <div class="w-full overflow-hidden transition-[height,margin] duration-200 ease-out flex items-center justify-center"
                       :class="expandedStopKeys.has(row.rowKey) ? 'h-[16px] mb-[5px]' : 'h-0 mb-0'">
                    <button type="button"
                            @click="$emit('add-stop', row.segId, row.isBranch, -1, null, row.branchId)"
                            class="w-full flex items-center justify-center text-[#526078] hover:text-[#111827] transition-colors cursor-pointer"
                            title="Додати зупинку">
                      <svg width="9" height="14.5" viewBox="0 0 14 28" fill="currentColor">
                        <path d="M5.78869 27.4289C6.5345 27.4289 7.07691 26.9543 7.07691 26.0616V17.3943C7.07691 17.0101 7.25772 16.7841 7.56282 16.7841C7.86793 16.7841 8.06003 17.0101 8.06003 17.3943V26.0616C8.06003 26.9543 8.60244 27.4289 9.34826 27.4289ZM10.0828 27.4289 10.6252 26.9543 10.6252 26.0616V11.4165C10.6252 11.1114 10.7721 10.9306 11.0207 10.9306C11.258 10.9306 11.4162 11.1114 11.4162 11.4165V17.4282C11.4162 18.2305 11.8908 18.6825 12.5688 18.6825C13.2468 18.6825 13.7101 18.2305 13.7101 17.4282V11.5521C13.7101 7.9699 11.6874 7.04328 7.67583 7.04328H5.93559C5.15588 7.04328 4.76037 6.93027 4.13885 6.47827L2.64723 5.42735L2.37602 1.20106C2.31952 0.387446 1.79971 -0.0419624 1.1217 0.00323846C0.432382 0.0371391 -0.0422274 0.534349 0.00297345 1.33666L0.274179 5.52905C0.33068 6.44437 0.692287 6.97548 1.2573 7.39358L3.96935 9.37112C4.36486 9.65363 4.50046 10.0039 4.50046 10.4559V26.0616C4.50046 26.9543 5.05417 27.4289 5.78869 27.4289ZM7.67583 5.91325C9.17875 5.91325 10.3879 4.67023 10.3879 3.2125C10.3879 1.70957 9.17875 0.489148 7.67583 0.489148C6.16159 0.489148 4.97507 1.70957 4.97507 3.2125C4.97507 4.69283 6.16159 5.91325 7.67583 5.91325Z"/>
                      </svg>
                    </button>
                  </div>
                  <button type="button"
                          @click="row.isBranch ? $emit('add-branch-node', row.branchId, row.sectionIdx, 'after') : $emit('add-node', row.side, row.segIdx, 'before', -1, null)"
                          class="w-full h-[11px] flex items-center justify-center text-[#706E6E] hover:text-[#111827] transition-colors cursor-pointer shrink-0"
                          title="Додати контрольну точку">
                    <svg width="9" height="9" viewBox="0 0 7 7" fill="currentColor">
                      <path d="M3.976 6.524V3.976H6.524C6.783 3.976 7 3.763 7 3.5C7 3.237 6.783 3.024 6.524 3.024H3.976V0.476C3.976 0.217 3.763 0 3.5 0C3.237 0 3.024 0.217 3.024 0.476V3.024H0.476C0.217 3.024 0 3.237 0 3.5C0 3.763 0.217 3.976 0.476 3.976H3.024V6.524C3.024 6.783 3.237 7 3.5 7C3.763 7 3.976 6.783 3.976 6.524Z"/>
                    </svg>
                  </button>
                </div>
              </div>
            </template>
          </div>

          <!-- Left Spine Card Cell (334px) -->
          <div class="w-[334px] shrink-0 relative flex flex-col border-l border-r border-[#BDBDBD] bg-white group/row"
               :class="[
                 rIdx === 0 ? 'border-t border-t-[#BDBDBD] rounded-t-[16px]' : '',
                 !hasActiveTail && rIdx === renderedRows.length - 1 ? 'border-b border-b-[#BDBDBD] rounded-b-[16px]' : ''
               ]">
            <!-- Horizontal Row Separator rendered BEHIND the diagram (`z-[1]`, real CSS border prevents subpixel double-height fill) -->
            <div v-if="!(!hasActiveTail && rIdx === renderedRows.length - 1)"
                 class="absolute left-0 right-0 bottom-0 h-0 border-b border-b-[#C6C6C6] z-[1] pointer-events-none"></div>

            <!-- SEGMENT ROW -->
            <template v-if="row.kind === 'segment'">
              <div class="relative flex-1 min-h-[42px]">
                <Transition name="tree-rails-fade">
                <div v-if="localShowTree" class="absolute inset-0 pointer-events-none">
                <!-- Pass-through Ancestor & Merging Branch Vertical Guide Rails (all SVG-aligned at left: 0px) -->
                <div v-for="anc in renderedRowRails[rIdx]?.passThroughCols || []"
                     :key="'anc-' + row.rowKey + '-' + anc.col"
                     class="absolute left-0 right-0 top-0 bottom-0 overflow-hidden pointer-events-none"
                     :class="anc.zClass">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="anc.leftPx" y="0" :width="anc.widthPx" height="100%"
                          :fill="anc.color" :fill-opacity="anc.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(anc.leftPx, anc.widthPx)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>
                <div v-for="mRail in renderedRowRails[rIdx]?.passThroughMergeCols || []"
                     :key="'mrail-' + row.rowKey + '-' + mRail.col"
                     class="absolute left-0 right-0 top-0 overflow-hidden pointer-events-none"
                     :class="mRail.zClass"
                     :style="{ bottom: mRail.bottomPx + 'px' }">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="mRail.leftPx" y="0" :width="mRail.widthPx" height="100%"
                          :fill="mRail.color" :fill-opacity="mRail.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(mRail.leftPx, mRail.widthPx)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>

                <!-- Top Continuation Stem (when resuming a column after sub-rows) -->
                <div v-if="renderedRowRails[rIdx]?.continuesFromAboveRail"
                     class="absolute left-0 right-0 top-0 h-[21px] overflow-hidden pointer-events-none"
                     :class="renderedRowRails[rIdx].continuesFromAboveVis.zClass">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="renderedRowRails[rIdx].guideLeftPx" y="0" :width="renderedRowRails[rIdx].barWidth" height="21"
                          :fill="renderedRowRails[rIdx].continuesFromAboveVis.color"
                          :fill-opacity="renderedRowRails[rIdx].continuesFromAboveVis.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(renderedRowRails[rIdx].guideLeftPx, renderedRowRails[rIdx].barWidth)" y="0" :width="BUS_CORE_WIDTH" height="21" fill="#ffffff" />
                  </svg>
                </div>

                <!-- Bottom Continuation Stem (when column branches before continuing or forking below) -->
                <div v-if="renderedRowRails[rIdx]?.continuesBelowRail"
                     class="absolute left-0 right-0 top-[21px] bottom-0 overflow-hidden pointer-events-none"
                     :class="renderedRowRails[rIdx].continuesBelowVis.zClass">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="renderedRowRails[rIdx].guideLeftPx" y="0" :width="renderedRowRails[rIdx].barWidth" height="100%"
                          :fill="renderedRowRails[rIdx].continuesBelowVis.color"
                          :fill-opacity="renderedRowRails[rIdx].continuesBelowVis.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(renderedRowRails[rIdx].guideLeftPx, renderedRowRails[rIdx].barWidth)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>

                <!-- Merge Stem (bridges branch end dot down to merge curve or next row pass-through rail) -->
                <div v-if="renderedRowRails[rIdx]?.hasPaleMergeStem"
                     class="absolute left-0 right-0 top-[21px] overflow-hidden pointer-events-none"
                     :class="renderedRowRails[rIdx].paleMergeStemVis.zClass"
                     :style="{ bottom: renderedRowRails[rIdx].paleMergeStemBottomPx + 'px' }">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="renderedRowRails[rIdx].guideLeftPx" y="0" :width="renderedRowRails[rIdx].barWidth" height="100%"
                          :fill="renderedRowRails[rIdx].paleMergeStemVis.color"
                          :fill-opacity="renderedRowRails[rIdx].paleMergeStemVis.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(renderedRowRails[rIdx].guideLeftPx, renderedRowRails[rIdx].barWidth)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>

                <!-- Smooth Fork Curve (ONLY on first section of a branch/sub-branch) -->
                <svg v-if="renderedRowRails[rIdx]?.forkCurve"
                     class="absolute pointer-events-none overflow-visible"
                     :class="renderedRowRails[rIdx].forkCurve.zClass"
                     style="left: 0px; top: 0px;"
                     :width="renderedRowRails[rIdx].forkCurve.svgWidth"
                     height="25"
                     :viewBox="'0 0 ' + renderedRowRails[rIdx].forkCurve.svgWidth + ' 25'">
                  <path :d="renderedRowRails[rIdx].forkCurve.path"
                        :fill="renderedRowRails[rIdx].forkCurve.color"
                        :fill-opacity="renderedRowRails[rIdx].forkCurve.opacity" />
                  <path v-if="isBusRoute && renderedRowRails[rIdx].forkCurve.corePath"
                        :d="renderedRowRails[rIdx].forkCurve.corePath"
                        fill="none"
                        stroke="#ffffff"
                        :stroke-width="BUS_CORE_WIDTH"
                        stroke-linecap="butt"
                        stroke-linejoin="round" />
                </svg>

                <!-- Smooth Incoming Merge Curves -->
                <svg v-for="(mCurve, mIdx) in renderedRowRails[rIdx]?.incomingMergeCurves || []"
                     :key="'mcurve-' + row.rowKey + '-' + mIdx"
                     class="absolute pointer-events-none overflow-visible"
                     :class="mCurve.zClass"
                     style="left: 0px; top: 0px;"
                     :width="mCurve.svgWidth"
                     :height="mCurve.svgHeight || 25"
                     :viewBox="'0 0 ' + mCurve.svgWidth + ' ' + (mCurve.svgHeight || 25)">
                  <path :d="mCurve.path"
                        :fill="mCurve.color"
                        :fill-opacity="mCurve.opacity" />
                  <path v-if="isBusRoute && mCurve.corePath"
                        :d="mCurve.corePath"
                        fill="none"
                        stroke="#ffffff"
                        :stroke-width="BUS_CORE_WIDTH"
                        stroke-linecap="butt"
                        stroke-linejoin="round" />
                </svg>

                <!-- Outgoing Merge Curve (jump past a sibling branch below) -->
                <svg v-if="renderedRowRails[rIdx]?.outgoingMergeCurve"
                     class="absolute pointer-events-none overflow-visible"
                     :class="renderedRowRails[rIdx].outgoingMergeCurve.zClass"
                     style="left: 0px; top: 0px;"
                     :width="renderedRowRails[rIdx].outgoingMergeCurve.svgWidth"
                     :height="renderedRowRails[rIdx].outgoingMergeCurve.svgHeight"
                     :viewBox="'0 0 ' + renderedRowRails[rIdx].outgoingMergeCurve.svgWidth + ' ' + renderedRowRails[rIdx].outgoingMergeCurve.svgHeight">
                  <path :d="renderedRowRails[rIdx].outgoingMergeCurve.path"
                        :fill="renderedRowRails[rIdx].outgoingMergeCurve.color"
                        :fill-opacity="renderedRowRails[rIdx].outgoingMergeCurve.opacity" />
                  <path v-if="isBusRoute && renderedRowRails[rIdx].outgoingMergeCurve.corePath"
                        :d="renderedRowRails[rIdx].outgoingMergeCurve.corePath"
                        fill="none"
                        stroke="#ffffff"
                        :stroke-width="BUS_CORE_WIDTH"
                        stroke-linecap="butt"
                        stroke-linejoin="round" />
                </svg>

                <!-- Active Column Vertical Route Stripe (`z-[10]` when active, `z-[8]` when dimmed in preview, SVG-aligned) -->
                <template v-if="renderedRowRails[rIdx]">
                  <div v-if="renderedRowRails[rIdx].heightPx !== null && renderedRowRails[rIdx].heightPx !== undefined"
                       class="absolute left-0 right-0 overflow-hidden pointer-events-none"
                       :class="renderedRowRails[rIdx].activeStripeZClass || 'z-[10]'"
                       :style="{ top: renderedRowRails[rIdx].topPx + 'px', height: renderedRowRails[rIdx].heightPx + 'px' }">
                    <svg class="block w-full h-full pointer-events-none">
                      <g :opacity="renderedRowRails[rIdx].activeStripeOpacity ?? 1">
                        <circle v-if="renderedRowRails[rIdx].roundTop"
                                :cx="renderedRowRails[rIdx].cx" :cy="renderedRowRails[rIdx].barRadius" :r="renderedRowRails[rIdx].barRadius"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                style="transition: fill 150ms;" />
                        <rect :x="renderedRowRails[rIdx].barLeft"
                              :y="getActiveLeafBodyRectY(renderedRowRails[rIdx])"
                              :width="renderedRowRails[rIdx].barWidth"
                              :height="getActiveLeafBodyRectHeight(renderedRowRails[rIdx])"
                              :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                              style="transition: fill 150ms;" />
                        <circle v-if="renderedRowRails[rIdx].roundBottom"
                                :cx="renderedRowRails[rIdx].cx"
                                :cy="renderedRowRails[rIdx].heightPx - renderedRowRails[rIdx].barRadius"
                                :r="renderedRowRails[rIdx].barRadius"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                style="transition: fill 150ms;" />
                      </g>
                      <rect v-if="isBusRoute && getActiveLeafBusCoreHeight(renderedRowRails[rIdx]) > 0"
                            :x="getBusCoreX(renderedRowRails[rIdx].barLeft, renderedRowRails[rIdx].barWidth)"
                            :y="getActiveLeafBodyRectY(renderedRowRails[rIdx])"
                            :width="BUS_CORE_WIDTH"
                            :height="getActiveLeafBusCoreHeight(renderedRowRails[rIdx])"
                            fill="#ffffff" />
                    </svg>
                  </div>
                  <template v-else>
                    <div class="absolute left-0 right-0 overflow-hidden pointer-events-none"
                         :class="renderedRowRails[rIdx].activeStripeZClass || 'z-[10]'"
                         :style="getActiveStripeBodyBoxStyle(renderedRowRails[rIdx])">
                      <svg class="block w-full h-full pointer-events-none">
                        <g :opacity="renderedRowRails[rIdx].activeStripeOpacity ?? 1">
                          <circle v-if="renderedRowRails[rIdx].roundTop"
                                  :cx="renderedRowRails[rIdx].cx" :cy="renderedRowRails[rIdx].barRadius" :r="renderedRowRails[rIdx].barRadius"
                                  :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                  style="transition: fill 150ms;" />
                          <rect :x="renderedRowRails[rIdx].barLeft"
                                :y="renderedRowRails[rIdx].roundTop ? renderedRowRails[rIdx].barRadius : 0"
                                :width="renderedRowRails[rIdx].barWidth" height="100%"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                style="transition: fill 150ms;" />
                        </g>
                        <rect v-if="isBusRoute"
                              :x="getBusCoreX(renderedRowRails[rIdx].barLeft, renderedRowRails[rIdx].barWidth)"
                              :y="renderedRowRails[rIdx].roundTop ? renderedRowRails[rIdx].barRadius : 0"
                              :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                      </svg>
                    </div>
                    <div v-if="renderedRowRails[rIdx].roundBottom"
                         class="absolute left-0 right-0 overflow-hidden pointer-events-none"
                         :class="renderedRowRails[rIdx].activeStripeZClass || 'z-[10]'"
                         :style="{ bottom: renderedRowRails[rIdx].bottomPx + 'px', height: (renderedRowRails[rIdx].barRadius * 2) + 'px' }">
                      <svg class="block w-full h-full pointer-events-none">
                        <circle :cx="renderedRowRails[rIdx].cx" :cy="renderedRowRails[rIdx].barRadius" :r="renderedRowRails[rIdx].barRadius"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                :fill-opacity="renderedRowRails[rIdx].activeStripeOpacity ?? 1"
                                style="transition: fill 150ms;" />
                        <rect v-if="isBusRoute && (renderedRowRails[rIdx].hasPaleMergeStem || renderedRowRails[rIdx].continuesBelowRail)"
                              :x="getBusCoreX(renderedRowRails[rIdx].barLeft, renderedRowRails[rIdx].barWidth)"
                              y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                      </svg>
                    </div>
                  </template>
                </template>

                <!-- Node Dot inside Stripe (hidden on disabled rows during period hover preview) -->
                <template v-if="!renderedRowRails[rIdx]?.dimmedContent">
                <div v-if="row.fromNodeId && nodeById.get(String(row.fromNodeId))?.isTerminus"
                     class="absolute w-[12px] h-[12px] rounded-full bg-white border-[2.4px] z-[12] pointer-events-none transition-colors duration-150"
                     :class="renderedRowRails[rIdx]?.dimmedDotBorder ? 'border-neutral-400' : 'border-black'"
                     :style="{
                       left: renderedRowRails[rIdx].terminusDotLeftPx + 'px',
                       top: '15px'
                     }"></div>
                <div v-else
                     class="absolute w-[7px] h-[7px] rounded-full bg-white z-[12] pointer-events-none"
                     :style="{
                       left: renderedRowRails[rIdx].controlDotLeftPx + 'px',
                       top: '17.5px'
                     }"></div>
                </template>
                </div>
                </Transition>

                <!-- Content Column -->
                <div class="py-[9px] pr-3 flex flex-col transition-[padding] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                     :style="{ paddingLeft: (localShowTree ? renderedRowRails[rIdx].contentPaddingLeftPx : 14) + 'px' }">

                  <div class="flex items-start justify-between gap-1.5 min-h-[24px]">
                    <div @click="toggleStopsRow(row.rowKey)"
                         class="flex items-start gap-1.5 min-w-0 flex-1 cursor-pointer transition-opacity duration-150"
                         :class="renderedRowRails[rIdx]?.dimmedContent ? 'opacity-40' : ''">
                      <SvgIcon v-if="activeTableTab === 'intervals' && row.fromNodeId && nodeById.get(String(row.fromNodeId))?.isTerminus"
                               name="bed"
                               class="w-[17px] h-[14px] text-black shrink-0 mt-[3px]" />

                      <span class="text-[14.5px] font-bold leading-[18px] text-[#111827] whitespace-normal break-words min-w-0"
                            :title="row.toLabel ? (row.targetHint ? `${row.fromLabel} → ${row.toLabel} (${row.targetHint})` : `${row.fromLabel} → ${row.toLabel}`) : (row.targetHint ? `${row.fromLabel} (${row.targetHint})` : row.fromLabel)">
                        <template v-if="expandedStopKeys.has(row.rowKey)">
                          {{ row.fromLabel }} <span class="text-gray-400 font-semibold">↓</span>
                        </template>
                        <template v-else-if="row.toLabel">
                          {{ row.fromLabel }} <span class="text-gray-400 font-medium">→</span> {{ row.toLabel }}
                        </template>
                        <template v-else>
                          {{ row.fromLabel }}
                        </template>
                        <span v-if="getRowSeverityDotClass(row)"
                              class="inline-block w-[7px] h-[7px] rounded-full align-middle ml-1.5 -mt-[2px]"
                              :class="getRowSeverityDotClass(row)"
                              title="Помилка / незавершене налаштування"></span>
                      </span>
                    </div>

                    <!-- Edit & Delete Controls (float on hover so invisible icons never steal line width) -->
                    <div v-if="editable"
                         class="flex items-center gap-0.5 shrink-0 transition-opacity"
                         :class="(editingRowKey === row.rowKey || (row.isBranch && !row.branch?.finished))
                           ? 'opacity-100'
                           : 'absolute right-2 top-[7px] z-[15] bg-white/95 rounded-full px-1 py-0.5 shadow-xs border border-gray-200/90 opacity-0 pointer-events-none group-hover/row:opacity-100 group-hover/row:pointer-events-auto'">
                      <button v-if="row.isBranch && !row.branch?.finished"
                              type="button"
                              @click.stop="$emit('finish-branch', row.branchId)"
                              class="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-bold hover:bg-blue-700 cursor-pointer"
                              title="Завершити гілку">
                        Злиття
                      </button>
                      <button type="button"
                              @click.stop="toggleEditRow(row.rowKey)"
                              class="w-6 h-6 rounded-full flex items-center justify-center transition cursor-pointer"
                              :class="editingRowKey === row.rowKey ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:text-blue-600 hover:bg-blue-50/70'"
                              title="Редагувати вузли / гілки">
                        <SvgIcon name="pencil" class="w-3.5 h-3.5" />
                      </button>
                      <button type="button"
                              @click.stop="$emit('delete-segment', row.segId, null)"
                              class="w-6 h-6 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50/70 flex items-center justify-center transition cursor-pointer"
                              title="Видалити ділянку або точку">
                        <SvgIcon name="trash" class="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <!-- Expanded Stops Directly on Route Line -->
                  <Transition :css="false"
                              @before-enter="onDrawerBeforeEnter"
                              @enter="onDrawerEnter"
                              @after-enter="onDrawerAfterEnter"
                              @before-leave="onDrawerBeforeLeave"
                              @leave="onDrawerLeave"
                              @after-leave="onDrawerAfterLeave">
                  <div v-if="expandedStopKeys.has(row.rowKey)"
                       :data-row-key="row.rowKey"
                       data-drawer-kind="stops">
                  <div class="pt-2 pb-0.5 flex flex-col gap-2 relative">
                    <div v-if="row.stops.length === 0"
                         class="text-[13px] text-gray-400 italic flex items-center gap-2 py-0.5 transition-opacity duration-150"
                         :class="renderedRowRails[rIdx]?.dimmedContent ? 'opacity-40' : ''">
                      <span>Без зупинок</span>
                      <button v-if="editable"
                              type="button"
                              @click.stop="$emit('add-stop', row.segId, row.isBranch, -1, null, row.branchId)"
                              class="px-2 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-[12px] text-gray-600 hover:text-blue-700 cursor-pointer not-italic">
                        + Зупинка
                      </button>
                    </div>

                    <div v-for="(st, stIdx) in row.stops" :key="'st-tick-' + row.rowKey + '-' + st.id + '-' + stIdx"
                         class="relative flex items-start justify-between gap-1.5 group/stop min-h-[23px]">
                      <span v-if="localShowTree"
                            class="absolute pointer-events-none z-[5] transition-colors duration-150"
                            :style="{
                              left: -(renderedRowRails[rIdx].contentPaddingLeftPx - renderedRowRails[rIdx].cx) + 'px',
                              top: '9.5px',
                              width: Math.max(13, renderedRowRails[rIdx].contentPaddingLeftPx - renderedRowRails[rIdx].cx - 4) + 'px',
                              height: '4px',
                              backgroundColor: renderedRowRails[rIdx]?.activeStripeColor || routeColor
                            }"></span>

                      <div class="flex-1 min-w-0 pl-1 transition-opacity duration-150"
                           :class="renderedRowRails[rIdx]?.dimmedContent ? 'opacity-40' : ''">
                        <Transition name="fade-scale" mode="out-in" @after-enter="measureAllSpineHeights" @after-leave="measureAllSpineHeights">
                        <div v-if="editable && activeStopEditorId === (row.rowKey + ':' + st.id)"
                             key="stop-editor"
                             class="bg-white rounded border border-blue-200 p-0.5 shadow-xs"
                             @click.stop>
                          <StopSelector
                            :model-value="routeGraph?.stops?.[st.id]?.realId ?? st.realId"
                            :stops="availableStops"
                            @create="name => { $emit('create-stop', st.id, name); activeStopEditorId = null; }"
                            @update:modelValue="id => { $emit('assign-stop', st.id, id); activeStopEditorId = null; }"
                          />
                        </div>
                        <button v-else
                                key="stop-label"
                                type="button"
                                @click.stop="editable && toggleStopEditor(row.rowKey + ':' + st.id)"
                                class="text-left text-[13px] font-medium leading-[16px] whitespace-normal break-words block w-full py-[2px]"
                                :class="[
                                  st._isSharedStop ? 'text-gray-500 italic' : 'text-[#111827]',
                                  validationIssues?.stopIssues?.[st.id] === 'yellow' ? 'underline decoration-amber-400/70 underline-offset-2' : '',
                                  editable ? 'hover:text-blue-700 cursor-pointer' : 'cursor-default'
                                ]"
                                :title="st._isSharedStop ? `${st.name} (спільна після з'єднання)` : (editable ? `${st.name} (клік — прив’язати)` : st.name)">
                          {{ st.name }}
                        </button>
                        </Transition>
                      </div>

                      <div v-if="editable && !st._isSharedStop"
                           class="absolute right-0 top-0 z-10 bg-white/95 rounded-full px-1 py-0.5 shadow-2xs border border-gray-200/90 flex items-center gap-0.5 shrink-0 opacity-0 pointer-events-none group-hover/stop:opacity-100 group-hover/stop:pointer-events-auto transition-opacity">
                        <button v-if="!row.isBranch"
                                type="button"
                                @click.stop="$emit('add-node', row.side, row.segIdx, 'before', stIdx + 1, st.id)"
                                class="w-5 h-5 rounded-full text-gray-400 hover:text-blue-600 hover:bg-blue-50/70 flex items-center justify-center cursor-pointer"
                                title="Вставити КТ після зупинки">
                          <SvgIcon name="plus" class="w-3 h-3" />
                        </button>
                        <button type="button"
                                @click.stop="toggleStopEditor(row.rowKey + ':' + st.id)"
                                class="w-5 h-5 rounded-full text-gray-400 hover:text-blue-600 hover:bg-blue-50/70 flex items-center justify-center cursor-pointer">
                          <SvgIcon name="pencil" class="w-3 h-3" />
                        </button>
                        <button type="button"
                                @click.stop="$emit('remove-stop', row.segId, st.id, row.isBranch)"
                                class="w-5 h-5 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50/70 flex items-center justify-center cursor-pointer">
                          <SvgIcon name="trash" class="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <!-- Bottom Arrival Node -->
                    <div v-if="row.toId || row.toLabel"
                         class="pt-1 flex items-start gap-1.5 text-[14px] font-bold leading-[18px] text-[#111827] relative min-h-[22px]">
                      <template v-if="localShowTree && !renderedRowRails[rIdx]?.hasPaleMergeStem && !renderedRowRails[rIdx]?.dimmedContent">
                      <span v-if="row.toNodeId && nodeById.get(String(row.toNodeId))?.isTerminus"
                            class="absolute w-[12px] h-[12px] rounded-full bg-white border-[2.4px] z-[12] pointer-events-none transition-colors duration-150"
                            :class="renderedRowRails[rIdx]?.dimmedDotBorder ? 'border-neutral-400' : 'border-black'"
                            :style="{ left: -(renderedRowRails[rIdx].contentPaddingLeftPx - renderedRowRails[rIdx].terminusDotLeftPx) + 'px', top: '8px' }"></span>
                      <span v-else
                            class="absolute w-[7px] h-[7px] rounded-full bg-white z-[12] pointer-events-none"
                            :style="{ left: -(renderedRowRails[rIdx].contentPaddingLeftPx - renderedRowRails[rIdx].controlDotLeftPx) + 'px', top: '10.5px' }"></span>
                      </template>
                      <span class="flex items-start gap-1.5 min-w-0 transition-opacity duration-150"
                            :class="renderedRowRails[rIdx]?.dimmedContent ? 'opacity-40' : ''">
                        <span v-if="renderedRowRails[rIdx]?.hasPaleMergeStem"
                              class="text-gray-400 font-semibold leading-[18px] shrink-0">↳</span>
                        <SvgIcon v-if="activeTableTab === 'intervals' && row.toNodeId && nodeById.get(String(row.toNodeId))?.isTerminus"
                                 name="bed"
                                 class="w-[17px] h-[14px] text-black shrink-0 mt-[2px]" />
                        <span class="whitespace-normal break-words min-w-0">{{ row.toLabel }}</span>
                      </span>
                    </div>
                  </div>
                  </div>
                  </Transition>

                  <!-- Inline Edit Drawer (Pencil Toggle) -->
                  <Transition :css="false"
                              @before-enter="onDrawerBeforeEnter"
                              @enter="onDrawerEnter"
                              @after-enter="onDrawerAfterEnter"
                              @before-leave="onDrawerBeforeLeave"
                              @leave="onDrawerLeave"
                              @after-leave="onDrawerAfterLeave">
                  <div v-if="editable && editingRowKey === row.rowKey"
                       :data-row-key="row.rowKey"
                       @click.stop>
                  <div class="mt-2 p-2.5 rounded-lg border border-gray-200 bg-gray-50 flex flex-col gap-2">
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-[11px] font-bold text-gray-400 uppercase">Вузли ділянки</span>
                      <button type="button"
                              @click="$emit('focus-in-diagram', row.segId)"
                              class="text-[11.5px] font-semibold text-blue-600 hover:underline cursor-pointer">
                        На схемі →
                      </button>
                    </div>

                    <div v-for="epNode in getRowEndpointNodes(row)" :key="'ep-' + epNode.id"
                         class="p-2 rounded border border-gray-200 bg-white flex flex-col gap-1.5">
                      <div class="flex items-start justify-between gap-1.5">
                        <span class="text-[12.5px] font-semibold text-gray-800 whitespace-normal break-words leading-tight min-w-0">{{ epNode.name }}</span>
                        <div class="flex items-center gap-1 shrink-0">
                          <button v-if="canToggleTerminus(epNode)"
                                  type="button"
                                  :disabled="epNode.isTerminus && endNodesCount <= 1"
                                  @click="$emit('toggle-terminus', epNode.id)"
                                  class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold transition"
                                  :class="[
                                    epNode.isTerminus
                                      ? 'bg-gray-900 text-white border-gray-900 hover:bg-gray-700'
                                      : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400',
                                    (epNode.isTerminus && endNodesCount <= 1) ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                                  ]"
                                  :title="(epNode.isTerminus && endNodesCount <= 1) ? 'На маршруті має залишатися хоча б одна кінцева' : (epNode.isTerminus ? 'Зняти статус кінцевої' : 'Зробити кінцевою')">
                            Кінцева
                          </button>
                          <button v-if="isNodeDeletable(epNode)"
                                  type="button"
                                  @click="$emit('delete-segment', row.segId, epNode.id)"
                                  class="p-1 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                  title="Видалити точку">
                            <SvgIcon name="trash" class="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div v-if="routeGraph?.nodes?.[epNode.id]" class="flex items-center gap-1.5">
                        <div class="flex-1 min-w-0">
                          <StopSelector :model-value="routeGraph.nodes[epNode.id]?.realId"
                                        :stops="availableStops"
                                        @create="name => $emit('create-node-stop', epNode.id, name)"
                                        @update:modelValue="id => $emit('assign-node', epNode.id, id)" />
                        </div>
                        <button v-if="routeGraph.nodes[epNode.id]?.realId"
                                type="button"
                                @click="$emit('edit-stop', routeGraph.nodes[epNode.id].realId)"
                                class="shrink-0 p-1.5 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50 transition-colors cursor-pointer"
                                title="Редагувати зупинку в конструкторі (координати, напрямок)">
                          <SvgIcon name="pencil" class="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div class="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-gray-200/60">
                      <button v-if="!row.isBranch"
                              type="button"
                              @click="$emit('add-branch', row.segIdx, null, null, null)"
                              class="px-2.5 py-0.5 rounded border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 text-[11.5px] font-semibold cursor-pointer">
                        + Гілка
                      </button>
                      <template v-else>
                        <button type="button"
                                @click="$emit('finish-branch', row.branchId)"
                                class="px-2.5 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11.5px] font-semibold cursor-pointer">
                          {{ row.branch?.finished ? 'Злиття' : 'Завершити' }}
                        </button>
                        <button type="button"
                                @click="$emit('add-branch', null, row.branchId, row.sectionIdx > 0 ? row.sectionStartNodeId : null, null)"
                                class="px-2.5 py-0.5 rounded border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 text-[11.5px] font-semibold cursor-pointer">
                          + Підгілка
                        </button>
                        <button type="button"
                                @click="$emit('delete-branch', row.branch)"
                                class="px-2.5 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-[11.5px] font-semibold cursor-pointer ml-auto">
                          Видалити
                        </button>
                      </template>
                    </div>
                  </div>
                  </div>
                  </Transition>
                </div>
              </div>
            </template>

            <!-- TERMINUS REST ROW (`Час проходження` tab) -->
            <template v-else-if="row.kind === 'terminus_rest'">
              <div class="row-reveal group/row relative flex-1 min-h-[42px] flex flex-col justify-center py-[10px] pr-3 transition-[padding] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                   :style="{ paddingLeft: (localShowTree ? renderedRowRails[rIdx].contentPaddingLeftPx : 14) + 'px' }">
                <Transition name="tree-rails-fade">
                <div v-if="localShowTree" class="absolute inset-0 pointer-events-none">
                <div v-for="anc in renderedRowRails[rIdx]?.passThroughCols || []"
                     :key="'anc-rest-' + row.rowKey + '-' + anc.col"
                     class="absolute left-0 right-0 top-0 bottom-0 overflow-hidden pointer-events-none"
                     :class="anc.zClass">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="anc.leftPx" y="0" :width="anc.widthPx" height="100%"
                          :fill="anc.color" :fill-opacity="anc.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(anc.leftPx, anc.widthPx)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>
                <div v-for="mRail in renderedRowRails[rIdx]?.passThroughMergeCols || []"
                     :key="'mrail-rest-' + row.rowKey + '-' + mRail.col"
                     class="absolute left-0 right-0 top-0 overflow-hidden pointer-events-none"
                     :class="mRail.zClass"
                     :style="{ bottom: mRail.bottomPx + 'px' }">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="mRail.leftPx" y="0" :width="mRail.widthPx" height="100%"
                          :fill="mRail.color" :fill-opacity="mRail.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(mRail.leftPx, mRail.widthPx)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>
                <div v-if="renderedRowRails[rIdx]?.continuesFromAboveRail"
                     class="absolute left-0 right-0 top-0 h-[21px] overflow-hidden pointer-events-none"
                     :class="renderedRowRails[rIdx].continuesFromAboveVis.zClass">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="renderedRowRails[rIdx].guideLeftPx" y="0" :width="renderedRowRails[rIdx].barWidth" height="21"
                          :fill="renderedRowRails[rIdx].continuesFromAboveVis.color"
                          :fill-opacity="renderedRowRails[rIdx].continuesFromAboveVis.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(renderedRowRails[rIdx].guideLeftPx, renderedRowRails[rIdx].barWidth)" y="0" :width="BUS_CORE_WIDTH" height="21" fill="#ffffff" />
                  </svg>
                </div>
                <div v-if="renderedRowRails[rIdx]?.continuesBelowRail"
                     class="absolute left-0 right-0 top-[21px] bottom-0 overflow-hidden pointer-events-none"
                     :class="renderedRowRails[rIdx].continuesBelowVis.zClass">
                  <svg class="block w-full h-full pointer-events-none">
                    <rect :x="renderedRowRails[rIdx].guideLeftPx" y="0" :width="renderedRowRails[rIdx].barWidth" height="100%"
                          :fill="renderedRowRails[rIdx].continuesBelowVis.color"
                          :fill-opacity="renderedRowRails[rIdx].continuesBelowVis.opacity"
                          style="transition: fill 150ms, fill-opacity 150ms;" />
                    <rect v-if="isBusRoute" :x="getBusCoreX(renderedRowRails[rIdx].guideLeftPx, renderedRowRails[rIdx].barWidth)" y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                  </svg>
                </div>
                <svg v-for="(mCurve, mIdx) in renderedRowRails[rIdx]?.incomingMergeCurves || []"
                     :key="'mcurve-rest-' + row.rowKey + '-' + mIdx"
                     class="absolute pointer-events-none overflow-visible"
                     :class="mCurve.zClass"
                     style="left: 0px; top: 0px;"
                     :width="mCurve.svgWidth"
                     :height="mCurve.svgHeight || 25"
                     :viewBox="'0 0 ' + mCurve.svgWidth + ' ' + (mCurve.svgHeight || 25)">
                  <path :d="mCurve.path"
                        :fill="mCurve.color"
                        :fill-opacity="mCurve.opacity" />
                  <path v-if="isBusRoute && mCurve.corePath"
                        :d="mCurve.corePath"
                        fill="none"
                        stroke="#ffffff"
                        :stroke-width="BUS_CORE_WIDTH"
                        stroke-linecap="butt"
                        stroke-linejoin="round" />
                </svg>
                <template v-if="renderedRowRails[rIdx]">
                  <div v-if="renderedRowRails[rIdx].heightPx !== null && renderedRowRails[rIdx].heightPx !== undefined"
                       class="absolute left-0 right-0 overflow-hidden pointer-events-none"
                       :class="renderedRowRails[rIdx].activeStripeZClass || 'z-[10]'"
                       :style="{ top: renderedRowRails[rIdx].topPx + 'px', height: renderedRowRails[rIdx].heightPx + 'px' }">
                    <svg class="block w-full h-full pointer-events-none">
                      <g :opacity="renderedRowRails[rIdx].activeStripeOpacity ?? 1">
                        <circle v-if="renderedRowRails[rIdx].roundTop"
                                :cx="renderedRowRails[rIdx].cx" :cy="renderedRowRails[rIdx].barRadius" :r="renderedRowRails[rIdx].barRadius"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                style="transition: fill 150ms;" />
                        <rect :x="renderedRowRails[rIdx].barLeft"
                              :y="getActiveLeafBodyRectY(renderedRowRails[rIdx])"
                              :width="renderedRowRails[rIdx].barWidth"
                              :height="getActiveLeafBodyRectHeight(renderedRowRails[rIdx])"
                              :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                              style="transition: fill 150ms;" />
                        <circle v-if="renderedRowRails[rIdx].roundBottom"
                                :cx="renderedRowRails[rIdx].cx"
                                :cy="renderedRowRails[rIdx].heightPx - renderedRowRails[rIdx].barRadius"
                                :r="renderedRowRails[rIdx].barRadius"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                style="transition: fill 150ms;" />
                      </g>
                      <rect v-if="isBusRoute && getActiveLeafBusCoreHeight(renderedRowRails[rIdx]) > 0"
                            :x="getBusCoreX(renderedRowRails[rIdx].barLeft, renderedRowRails[rIdx].barWidth)"
                            :y="getActiveLeafBodyRectY(renderedRowRails[rIdx])"
                            :width="BUS_CORE_WIDTH"
                            :height="getActiveLeafBusCoreHeight(renderedRowRails[rIdx])"
                            fill="#ffffff" />
                    </svg>
                  </div>
                  <template v-else>
                    <div class="absolute left-0 right-0 overflow-hidden pointer-events-none"
                         :class="renderedRowRails[rIdx].activeStripeZClass || 'z-[10]'"
                         :style="getActiveStripeBodyBoxStyle(renderedRowRails[rIdx])">
                      <svg class="block w-full h-full pointer-events-none">
                        <g :opacity="renderedRowRails[rIdx].activeStripeOpacity ?? 1">
                          <circle v-if="renderedRowRails[rIdx].roundTop"
                                  :cx="renderedRowRails[rIdx].cx" :cy="renderedRowRails[rIdx].barRadius" :r="renderedRowRails[rIdx].barRadius"
                                  :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                  style="transition: fill 150ms;" />
                          <rect :x="renderedRowRails[rIdx].barLeft"
                                :y="renderedRowRails[rIdx].roundTop ? renderedRowRails[rIdx].barRadius : 0"
                                :width="renderedRowRails[rIdx].barWidth" height="100%"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                style="transition: fill 150ms;" />
                        </g>
                        <rect v-if="isBusRoute"
                              :x="getBusCoreX(renderedRowRails[rIdx].barLeft, renderedRowRails[rIdx].barWidth)"
                              :y="renderedRowRails[rIdx].roundTop ? renderedRowRails[rIdx].barRadius : 0"
                              :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                      </svg>
                    </div>
                    <div v-if="renderedRowRails[rIdx].roundBottom"
                         class="absolute left-0 right-0 overflow-hidden pointer-events-none"
                         :class="renderedRowRails[rIdx].activeStripeZClass || 'z-[10]'"
                         :style="{ bottom: renderedRowRails[rIdx].bottomPx + 'px', height: (renderedRowRails[rIdx].barRadius * 2) + 'px' }">
                      <svg class="block w-full h-full pointer-events-none">
                        <circle :cx="renderedRowRails[rIdx].cx" :cy="renderedRowRails[rIdx].barRadius" :r="renderedRowRails[rIdx].barRadius"
                                :fill="renderedRowRails[rIdx].activeStripeColor || routeColor"
                                :fill-opacity="renderedRowRails[rIdx].activeStripeOpacity ?? 1"
                                style="transition: fill 150ms;" />
                        <rect v-if="isBusRoute && (renderedRowRails[rIdx].hasPaleMergeStem || renderedRowRails[rIdx].continuesBelowRail)"
                              :x="getBusCoreX(renderedRowRails[rIdx].barLeft, renderedRowRails[rIdx].barWidth)"
                              y="0" :width="BUS_CORE_WIDTH" height="100%" fill="#ffffff" />
                      </svg>
                    </div>
                  </template>
                </template>
                <div v-if="!renderedRowRails[rIdx]?.dimmedContent"
                     class="absolute w-[12px] h-[12px] rounded-full border-[2.4px] bg-white z-[12] pointer-events-none transition-colors duration-150"
                     :class="renderedRowRails[rIdx]?.dimmedDotBorder ? 'border-neutral-400' : 'border-black'"
                     :style="{ left: renderedRowRails[rIdx].terminusDotLeftPx + 'px', top: '15px' }"></div>
                </div>
                </Transition>

                <div class="flex items-start justify-between gap-2 transition-opacity duration-150"
                     :class="renderedRowRails[rIdx]?.dimmedContent ? 'opacity-40' : ''">
                  <div class="flex items-start gap-1.5 min-w-0 flex-1">
                    <SvgIcon name="bed" class="w-[17px] h-[14px] text-black shrink-0 mt-[2px]" />
                    <span class="text-[14px] font-bold leading-[18px] text-[#111827] whitespace-normal break-words min-w-0">
                      <span class="font-semibold text-gray-500">Відстій:</span> {{ row.node.terminusStop || row.node.name }}
                    </span>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    <div v-if="row.node.canLunch"
                         class="flex items-center gap-2 mt-[1px]"
                         :class="editable && editingRowKey !== row.rowKey ? 'group-hover/row:mr-9 transition-[margin] duration-150' : ''">
                      <span class="inline-flex items-center justify-center text-[#111827]"
                            title="Обід на кінцевій">
                        <SvgIcon name="lunch" class="w-[10.5px] h-[15px]" />
                      </span>
                    </div>

                    <div v-if="editable"
                         class="flex items-center gap-0.5 shrink-0 transition-opacity"
                         :class="editingRowKey === row.rowKey
                           ? 'opacity-100'
                           : 'absolute right-2 top-[7px] z-[15] bg-white/95 rounded-full px-1 py-0.5 shadow-xs border border-gray-200/90 opacity-0 pointer-events-none group-hover/row:opacity-100 group-hover/row:pointer-events-auto'">
                      <button type="button"
                              @click.stop="toggleEditRow(row.rowKey)"
                              class="w-6 h-6 rounded-full flex items-center justify-center transition cursor-pointer"
                              :class="editingRowKey === row.rowKey ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:text-gray-900 hover:bg-gray-100'"
                              title="Редагувати кінцеву (призначення, обід)">
                        <SvgIcon name="pencil" class="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <!-- ACCORDION: Terminus Rest Edit Drawer (Призначення, Обід) -->
                <Transition :css="false"
                            @before-enter="onDrawerBeforeEnter"
                            @enter="onDrawerEnter"
                            @after-enter="onDrawerAfterEnter"
                            @before-leave="onDrawerBeforeLeave"
                            @leave="onDrawerLeave"
                            @after-leave="onDrawerAfterLeave">
                  <div v-if="editable && editingRowKey === row.rowKey"
                       :data-row-key="row.rowKey"
                       @click.stop>
                    <div class="mt-2 p-2.5 rounded-lg border border-gray-200 bg-gray-50 flex flex-col gap-2">
                      <div v-if="routeGraph?.nodes?.[row.node.id]"
                           class="p-2 rounded border border-gray-200 bg-white flex flex-col gap-1.5">
                        <div class="flex items-center justify-between gap-1.5">
                          <span class="text-[11px] font-bold text-gray-400 uppercase tracking-wide">Призначення</span>
                          <span class="text-[10.5px] font-medium text-gray-400">Прив’язка до бази</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                          <div class="flex-1 min-w-0">
                            <StopSelector
                              :model-value="routeGraph.nodes[row.node.id]?.realId"
                              :stops="availableStops"
                              @create="name => updateTerminusNodeStop(row, 'create-node-stop', name)"
                              @update:modelValue="id => updateTerminusNodeStop(row, 'assign-node', id)" />
                          </div>
                          <button v-if="routeGraph.nodes[row.node.id]?.realId"
                                  type="button"
                                  @click="$emit('edit-stop', routeGraph.nodes[row.node.id].realId)"
                                  class="shrink-0 p-1.5 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50 transition-colors cursor-pointer"
                                  title="Редагувати зупинку в конструкторі (координати, напрямок)">
                            <SvgIcon name="pencil" class="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <button type="button"
                              @click="$emit('toggle-node-lunch', row.node.id)"
                              class="w-full px-2.5 py-1.5 rounded-md border text-[11.5px] font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                              :class="row.node.canLunch
                                ? 'bg-white border-gray-800 text-gray-900 shadow-2xs'
                                : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-800'"
                              title="Чи дозволено обід на цій кінцевій">
                        <span class="flex items-center gap-2 min-w-0">
                          <SvgIcon name="lunch" class="w-[10px] h-[14px] shrink-0" :class="row.node.canLunch ? 'text-gray-900' : 'text-gray-400'" />
                          <span class="truncate">Обід</span>
                        </span>
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0"
                              :class="row.node.canLunch ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-400'">
                          {{ row.node.canLunch ? 'Увімкнено' : 'Вимкнено' }}
                        </span>
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>
            </template>
          </div>

          <!-- Bridge Spacer (`16px`, compact separation between left card and time table) -->
          <div class="w-[16px] shrink-0 pointer-events-none"></div>
        </div>

        <!-- Left Spine Card Tail -->
        <div v-if="hasActiveTail"
             :ref="setSpineTailRef"
             class="flex items-stretch box-border">
          <div class="w-[26px] shrink-0"></div>
          <div :style="{ minHeight: tailMinHeight }"
               class="w-[334px] shrink-0 border-l border-r border-b border-[#BDBDBD] rounded-b-[16px] bg-white flex flex-col"
               :class="[
                 renderedRows.length === 0 ? 'border-t border-t-[#BDBDBD] rounded-t-[16px]' : '',
                 activeTableTab === 'travel' ? 'justify-center' : 'justify-end'
               ]">
            <div v-if="activeTableTab === 'travel'"
                 class="px-3.5 py-2.5 text-[12.5px] font-bold text-gray-700 uppercase tracking-wider leading-none">
              Час на оборотний рейс
            </div>
          </div>
          <div class="w-[16px] shrink-0"></div>
        </div>
      </div>

      <!-- ══════════════════════════════════════
           ZONE 2: RIGHT MATRIX DECK BODY (Scrolls horizontally in sync with pinned period pills)
      ═══════════════════════════════════════ -->
      <div class="flex-1 min-w-0 flex flex-col">

        <!-- SCROLLABLE TIME-PERIOD MATRIX CONTAINER (ONLY THIS PART SCROLLS HORIZONTALLY!) -->
        <div class="relative w-full">
          <div ref="deckScrollRef"
               class="time-deck-scroll w-full overflow-x-auto pb-3.5"
               @scroll="onDeckScroll"
               @wheel="onDeckBodyWheel">
          <div ref="deckContentRef"
               class="w-max flex flex-col pl-[8px] pt-[8px]"
               :class="editable ? 'pr-[49px]' : 'pr-[10px]'"
               :style="{ zoom: effectiveScale !== 1 ? effectiveScale : undefined }">

            <!-- Matrix Card Stack (Peeking Background Deck + Foreground Matrix Card) -->
            <div class="relative shrink-0"
                 :style="{
                   minWidth: matrixStackMinWidthPx + 'px',
                   minHeight: matrixStackMinHeightPx + 'px'
                 }">
              <!-- Background Deck Card (Actual size, columns, and height of the inactive tab, offset -6px left, -6px top) -->
              <div v-if="inactiveColumns.length > 0"
                   @click="toggleTableDeck"
                   class="backcard-shell group/backcard absolute -left-[6px] -top-[6px] flex flex-col rounded-tl-[22px] rounded-tr-[16px] rounded-bl-[16px] rounded-br-[16px] overflow-hidden bg-white cursor-pointer z-[1]"
                   :class="{ 'deck-back-settle': isDeckSwitching }"
                   :style="{ width: inactiveCardWidthPx + 'px' }"
                   :title="activeTableTab === 'intervals' ? 'Клікніть, щоб відкрити «Час проходження»' : 'Клікніть, щоб відкрити «Інтервали»'">
                <div v-for="(row, rIdx) in inactiveRows" :key="'bg-' + row.rowKey"
                     :ref="el => setBackgroundRowRef(row.rowKey, el)"
                     :style="{ height: getBackgroundRowHeightPx(row.rowKey) + 'px', minHeight: '42px' }"
                     class="flex items-stretch box-border">
                  <div v-for="(col, colIdx) in inactiveColumns" :key="'bg-' + row.rowKey + '-c-' + colIdx"
                       :style="{ width: inactiveColTrackPx + 'px' }"
                       class="shrink-0 px-2.5 py-1.5 flex items-center justify-center transition-colors box-border pointer-events-none select-none"
                       :class="[
                         getMatrixCellBorderClass(rIdx, colIdx, false, inactiveRows.length, inactiveColumns.length, true, hasInactiveTail),
                         getMatrixCellBgClass(row, colIdx, inactiveTab)
                       ]">
                    <template v-if="row.kind === 'segment' && inactiveTab === 'intervals'">
                      <span v-if="isRowDisabledInIntervalCol(row, colIdx)"
                            class="backcard-ghost-data text-[13.5px]">—</span>
                      <span v-else
                            class="backcard-ghost-data text-[13.5px] font-semibold tabular-nums">
                        {{ formatIntervalDoc(getSegIntervalForCol(row.segId, colIdx)) }}
                      </span>
                    </template>
                    <template v-else-if="row.kind === 'segment' && inactiveTab === 'travel'">
                      <span v-if="isRowDisabledInTravelCol(row, colIdx)"
                            class="backcard-ghost-data text-[13.5px]">—</span>
                      <span v-else
                            class="backcard-ghost-data text-[13.5px] font-semibold tabular-nums">
                        {{ getSegTravelForCol(row.segId, colIdx) }} хв
                      </span>
                    </template>
                    <template v-else-if="row.kind === 'terminus_rest'">
                      <span v-if="isNodeDisabledInTravelCol(row.node.id, colIdx)"
                            class="backcard-ghost-data text-[13.5px]">—</span>
                      <span v-else
                            class="backcard-ghost-data inline-flex items-center gap-1.5 text-[13.5px] font-semibold tabular-nums">
                        <span>{{ formatRestDoc(getNodeWaitForTravelCol(row.node, colIdx)) }}</span>
                        <SvgIcon v-if="getDepotStateInTravelCol(row.node.id, colIdx) !== 'off'"
                                 name="depot"
                                 class="w-[12.5px] h-[10.5px]" />
                      </span>
                    </template>
                  </div>
                </div>

                <!-- Background Card Tail -->
                <div v-if="hasInactiveTail"
                     :style="{ height: inactiveTailHeightPx + 'px', minHeight: inactiveTailHeightPx + 'px' }"
                     class="flex items-stretch box-border">
                  <div v-for="(col, colIdx) in inactiveColumns" :key="'bg-tail-' + colIdx"
                       :style="{ width: inactiveColTrackPx + 'px' }"
                       class="shrink-0 flex flex-col transition-colors box-border pointer-events-none select-none"
                       :class="[
                         getMatrixCellBorderClass(inactiveRows.length, colIdx, true, inactiveRows.length, inactiveColumns.length, true),
                         isColumnActive(colIdx, inactiveTab) ? 'bg-[#FAFBFD]' : 'bg-white',
                         inactiveTab === 'travel' ? 'justify-center' : 'justify-end'
                       ]">
                    <div v-if="inactiveTab === 'travel'"
                         class="backcard-ghost-data w-full py-2.5 text-center text-[13.5px] font-bold tabular-nums leading-none">
                      {{ getTotalTurnaroundDisplayForTravelCol(colIdx) }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- Outgoing Card Silhouette (slides smoothly behind incoming card on swap) -->
              <div v-if="inactiveColumns.length > 0 && isDeckSwitching"
                   :style="{ width: inactiveCardWidthPx + 'px', height: inactiveCardHeightPx + 'px' }"
                   class="deck-card-discard pointer-events-none absolute top-0 left-0 rounded-[16px] border border-[#BDBDBD] bg-white z-[2]">
              </div>

              <!-- Foreground Matrix Card (`border-[#BDBDBD]`, synced row heights!) -->
              <div class="relative w-max flex flex-col rounded-[16px] bg-white"
                   @mouseleave="hoveredPeriodCol = null"
                   :class="isDeckSwitching ? 'deck-card-deal z-[3]' : 'z-[2]'">
                <div v-for="(row, rIdx) in renderedRows" :key="'mx-' + row.rowKey"
                     :ref="el => setMatrixRowRef(row.rowKey, el)"
                     :style="{ height: (rowHeights[row.rowKey] ? rowHeights[row.rowKey] + 'px' : undefined), minHeight: '42px' }"
                     class="flex items-stretch box-border">

                  <div v-for="(col, colIdx) in activeColumns" :key="row.rowKey + '-m-' + colIdx"
                       @mouseenter="hoveredPeriodCol = colIdx"
                       :style="{ width: colTrackPx + 'px' }"
                       class="shrink-0 px-2.5 py-1.5 flex items-center justify-center transition-colors box-border"
                       :class="[
                         getMatrixCellBorderClass(rIdx, colIdx, false, renderedRows.length, activeColumns.length, false, hasActiveTail),
                         getMatrixCellBgClass(row, colIdx)
                       ]">

                    <template v-if="row.kind === 'segment' && activeTableTab === 'intervals'">
                      <template v-if="isRowDisabledInIntervalCol(row, colIdx)">
                        <div class="flex items-center justify-center gap-1.5">
                          <span class="text-[14.5px] text-gray-400 select-none">—</span>
                          <button v-if="editable && row.hasAlternative"
                                  type="button"
                                  @click="$emit('toggle-chain-in-period', 'interval', colIdx, row.toggleId)"
                                  class="px-2 py-0.5 rounded border border-gray-200 bg-white text-[11px] font-semibold text-gray-500 hover:text-emerald-700 cursor-pointer">
                            Увімк.
                          </button>
                        </div>
                      </template>
                      <template v-else>
                        <div v-if="editable" class="inline-flex items-center gap-1 group/cell">
                          <input type="text"
                                 :value="getSegIntervalForCol(row.segId, colIdx).interval"
                                 @change="e => $emit('update-segment-interval', currentScheduleKind, colIdx, row.segId, 'interval', e.target.value)"
                                 class="w-10 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[14.5px] font-bold text-[#111827] bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-gray-400 font-semibold text-[13px]">–</span>
                          <input type="text"
                                 :value="getSegIntervalForCol(row.segId, colIdx).intervalMax"
                                 @change="e => $emit('update-segment-interval', currentScheduleKind, colIdx, row.segId, 'intervalMax', e.target.value)"
                                 class="w-10 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[14.5px] font-bold text-[#111827] bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <button v-if="row.hasAlternative"
                                  type="button"
                                  @click="$emit('toggle-chain-in-period', 'interval', colIdx, row.toggleId)"
                                  class="w-4 h-4 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 opacity-50 group-hover/cell:opacity-100 flex items-center justify-center cursor-pointer shrink-0 ml-0.5"
                                  title="Вимкнути у проміжку">
                            <svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M5.636 5.636a9 9 0 1012.728 0M12 3v9" />
                            </svg>
                          </button>
                        </div>
                        <span v-else class="text-[14.5px] font-bold text-[#111827] tabular-nums">
                          {{ formatIntervalDoc(getSegIntervalForCol(row.segId, colIdx)) }}
                        </span>
                      </template>
                    </template>

                    <template v-else-if="row.kind === 'segment' && activeTableTab === 'travel'">
                      <template v-if="isRowDisabledInTravelCol(row, colIdx)">
                        <span class="text-[14.5px] text-gray-400 select-none">—</span>
                      </template>
                      <template v-else>
                        <div v-if="editable" class="inline-flex items-center gap-1">
                          <input type="number"
                                 min="1"
                                 :value="getSegTravelForCol(row.segId, colIdx)"
                                 @change="e => $emit('update-segment-travel', currentScheduleKind, colIdx, row.segId, Math.max(1, Number(e.target.value) || 1))"
                                 class="w-12 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[14.5px] font-bold text-[#111827] bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-[12px] font-semibold text-gray-400">хв</span>
                        </div>
                        <span v-else class="text-[14.5px] font-bold text-[#111827] tabular-nums">
                          {{ getSegTravelForCol(row.segId, colIdx) }}
                        </span>
                      </template>
                    </template>

                    <template v-else-if="row.kind === 'terminus_rest'">
                      <template v-if="isNodeDisabledInTravelCol(row.node.id, colIdx)">
                        <span class="text-[14.5px] text-gray-400 select-none">—</span>
                      </template>
                      <template v-else>
                        <div v-if="editable" class="inline-flex items-center gap-1 group/cell">
                          <input type="number"
                                 min="0"
                                 :value="getNodeWaitForTravelCol(row.node, colIdx).waitMin"
                                 @change="e => $emit('update-node-wait', currentScheduleKind, colIdx, row.node.id, Math.max(0, Number(e.target.value) || 0), null)"
                                 class="w-9 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[14.5px] font-bold text-[#111827] bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-gray-400 font-medium text-[12px]">(</span>
                          <input type="number"
                                 min="0"
                                 :value="getNodeWaitForTravelCol(row.node, colIdx).waitMax"
                                 @change="e => $emit('update-node-wait', currentScheduleKind, colIdx, row.node.id, null, Math.max(0, Number(e.target.value) || 0))"
                                 class="w-9 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[14.5px] font-semibold text-gray-600 bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-gray-400 font-medium text-[12px]">)</span>
                          <button type="button"
                                  @click.stop="$emit('toggle-node-depot', currentScheduleKind, colIdx, row.node.id)"
                                  class="ml-1 w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                  :class="getDepotStateInTravelCol(row.node.id, colIdx) === 'on'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600 shadow-2xs hover:bg-emerald-100/70 hover:border-emerald-300'
                                    : (getDepotStateInTravelCol(row.node.id, colIdx) === 'partial'
                                        ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-500 opacity-80 hover:opacity-100'
                                        : 'bg-white border-gray-200/80 text-gray-300 hover:border-gray-300 hover:text-gray-500')"
                                  :title="getDepotCellTitle(row.node.id, colIdx, true)">
                            <SvgIcon name="depot" class="w-[13.5px] h-[11.5px]" />
                          </button>
                        </div>
                        <div v-else class="inline-flex items-center gap-1.5">
                          <span class="text-[14.5px] font-bold text-[#111827] tabular-nums">
                            {{ formatRestDoc(getNodeWaitForTravelCol(row.node, colIdx)) }}
                          </span>
                          <span v-if="getDepotStateInTravelCol(row.node.id, colIdx) !== 'off'"
                                class="inline-flex items-center justify-center"
                                :class="getDepotStateInTravelCol(row.node.id, colIdx) === 'partial' ? 'text-emerald-500 opacity-75' : 'text-emerald-600'"
                                :title="getDepotCellTitle(row.node.id, colIdx, false)">
                            <SvgIcon name="depot" class="w-[13.5px] h-[11.5px]" />
                          </span>
                        </div>
                      </template>
                    </template>
                  </div>
                </div>

                <!-- Matrix Card Tail (exact synced height with Spine Tail!) -->
                <div v-if="hasActiveTail"
                     :style="{ height: (tailHeight ? tailHeight + 'px' : undefined), minHeight: tailMinHeight }"
                     class="flex items-stretch box-border">
                  <div v-for="(col, colIdx) in activeColumns" :key="'tail-' + colIdx"
                       @mouseenter="hoveredPeriodCol = colIdx"
                       :style="{ width: colTrackPx + 'px' }"
                       class="shrink-0 flex flex-col transition-colors box-border"
                       :class="[
                         getMatrixCellBorderClass(renderedRows.length, colIdx, true),
                         hoveredPeriodCol === colIdx ? 'bg-emerald-50/40' : (isColumnActive(colIdx) ? 'bg-[#FAFBFD]' : 'bg-white'),
                         activeTableTab === 'travel' ? 'justify-center' : 'justify-end'
                       ]">
                    <div v-if="activeTableTab === 'travel'"
                         class="w-full py-2.5 text-center text-[14.5px] font-extrabold tabular-nums leading-none"
                         :class="columnHasError(colIdx) ? 'text-red-700' : 'text-gray-900'">
                      {{ getTotalTurnaroundDisplayForTravelCol(colIdx) }}
                    </div>
                  </div>
                </div>

              </div>
            </div>

          </div>
          </div>

          <!-- Soft Frosted Mist Edge Fades (replace harsh vertical cut when scrolled horizontally) -->
          <div class="deck-edge-blur-left pointer-events-none absolute top-0 bottom-3.5 left-0 w-[20px] z-[24] transition-opacity duration-150"
               :class="canScrollLeft ? 'opacity-100' : 'opacity-0'"></div>
          <div class="deck-edge-fade-left pointer-events-none absolute top-0 bottom-3.5 left-0 w-[20px] z-[25] transition-opacity duration-150"
               :class="canScrollLeft ? 'opacity-100' : 'opacity-0'"></div>
          <div class="deck-edge-blur-right pointer-events-none absolute top-0 bottom-3.5 right-0 w-[18px] z-[24] transition-opacity duration-150"
               :class="canScrollRight ? 'opacity-100' : 'opacity-0'"></div>
          <div class="deck-edge-fade-right pointer-events-none absolute top-0 bottom-3.5 right-0 w-[18px] z-[25] transition-opacity duration-150"
               :class="canScrollRight ? 'opacity-100' : 'opacity-0'"></div>
        </div>

      </div>
        </div>
      </div>

      <!-- Sleek Frosted-Glass Horizontal Scroll Capsule (pinned cleanly at bottom edge, level with sibling pills) -->
      <div v-if="hasDeckOverflow"
           class="pointer-events-none absolute left-0 right-0 z-30 flex items-center"
           :class="isViewMode ? 'bottom-4 pl-6' : 'bottom-5 pl-[24px]'"
           :style="{ paddingRight: bottomScrollbarRightInsetPx + 'px' }">
        <div class="shrink-0" :style="{ width: (376 * effectiveScale) + 'px' }"></div>
        <div class="flex-1 min-w-0 flex items-center"
             :style="{ paddingLeft: (8 * effectiveScale) + 'px' }"
             :class="isViewMode ? '' : 'h-[34px]'">
          <div @wheel.prevent="onDeckHeaderWheel"
               class="pointer-events-auto w-full rounded-full bg-white/75 backdrop-blur-md border border-gray-300/60 shadow-[0_4px_16px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.75)] px-2 py-[5px]">
            <div ref="bottomTrackRef"
                 @mousedown="onTrackMouseDown"
                 class="relative w-full h-[8px] rounded-full bg-slate-900/[0.06] cursor-pointer select-none overflow-hidden">
              <div ref="bottomThumbRef"
                   @mousedown.stop="onThumbMouseDown"
                   class="absolute top-0 bottom-0 rounded-full transition-colors cursor-grab active:cursor-grabbing"
                   :class="isDraggingScrollThumb ? 'bg-slate-500/75' : 'bg-slate-400/55 hover:bg-slate-500/70'"
                   :style="{ width: thumbWidthPct + '%' }"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Clean Floating Popover for Editing Period Boundaries -->
    <Teleport to="body">
      <Transition name="popover-fade">
      <div v-if="editable && editingPeriodCol !== null && activeColumns[editingPeriodCol]"
           class="fixed inset-0 z-[240]"
           style="font-family:'Inter',sans-serif;"
           @click="editingPeriodCol = null">
        <div class="popover-card fixed w-[248px] rounded-xl border border-[#BDBDBD] bg-white shadow-xl p-3 flex flex-col gap-2.5"
             :style="{ left: periodEditorAnchor.left + 'px', top: periodEditorAnchor.top + 'px' }"
             @click.stop>
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-semibold text-gray-700">
              {{ activeTableTab === 'intervals' ? 'Проміжок інтервалів' : 'Проміжок часу ходу' }}
            </span>
            <button type="button"
                    @click="editingPeriodCol = null"
                    class="px-2 py-0.5 rounded-md bg-gray-100 hover:bg-gray-200 text-[11px] font-semibold text-gray-700 cursor-pointer transition">
              Готово
            </button>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <label class="flex flex-col gap-1">
              <span class="text-[10px] font-medium text-gray-500">Від</span>
              <input type="time"
                     :value="getColStartStr(activeColumns[editingPeriodCol])"
                     @change="e => onColBoundaryChange(editingPeriodCol, 'start', e.target.value, e.target)"
                     @keydown.enter="editingPeriodCol = null"
                     @keydown.escape="editingPeriodCol = null"
                     class="w-full h-[30px] border border-gray-200 rounded-lg px-2 text-[12px] font-medium text-gray-900 bg-gray-50 focus:bg-white focus:outline-none focus:border-blue-500 tabular-nums" />
            </label>
            <label class="flex flex-col gap-1">
              <span class="text-[10px] font-medium text-gray-500">До</span>
              <input type="time"
                     :value="getColEndStr(activeColumns[editingPeriodCol])"
                     @change="e => onColBoundaryChange(editingPeriodCol, 'end', e.target.value, e.target)"
                     @keydown.enter="editingPeriodCol = null"
                     @keydown.escape="editingPeriodCol = null"
                     class="w-full h-[30px] border border-gray-200 rounded-lg px-2 text-[12px] font-medium text-gray-900 bg-gray-50 focus:bg-white focus:outline-none focus:border-blue-500 tabular-nums" />
            </label>
          </div>
        </div>
      </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import StopSelector from './StopSelector.vue';
import SvgIcon from '@/components/ui/SvgIcon.vue';
import {
  analyzeGraphForPeriod,
  areIntervalPeriodsEqual,
  areTravelPeriodsEqual
} from '../utils/schedulePeriods.js';

const props = defineProps({
  routeGraph: { type: Object, required: true },
  nodes: { type: Array, default: () => [] },
  segments: { type: Array, default: () => [] },
  branches: { type: Array, default: () => [] },
  availableStops: { type: Array, default: () => [] },
  validationIssues: { type: Object, default: () => ({ redErrors: [], yellowWarnings: [], conflictWarnings: [], nodeIssues: {}, stopIssues: {}, segmentIssues: {}, totalCount: 0 }) },
  routePeriods: { type: Array, default: () => [] },
  periodChainAnalyses: { type: Array, default: () => [] },
  selectedPeriodIdx: { type: Number, default: 0 },
  isSeparateSchedules: { type: Boolean, default: false },
  intervalPeriods: { type: Array, default: () => [] },
  travelPeriods: { type: Array, default: () => [] },
  routeColor: { type: String, default: '#1D43EF' },
  routeNumber: { type: [String, Number], default: '1' },
  routeLetter: { type: String, default: '' },
  routeTransportType: { type: String, default: 'trolleybus' },
  editable: { type: Boolean, default: true },
  canUndo: { type: Boolean, default: false },
  canRedo: { type: Boolean, default: false },
  isRotated180: { type: Boolean, default: false },
  activeChainAnalysis: { type: Object, default: null },
  firstTerminus: { type: Object, default: null },
  allRouteControlNodes: { type: Array, default: () => [] },
  isViewMode: { type: Boolean, default: false },
  validationPillWidth: { type: Number, default: 0 },
  tableScale: { type: Number, default: 1 },
  showTree: { type: Boolean, default: true }
});

const emit = defineEmits([
  'close', 'edit-route', 'undo', 'redo', 'rotate', 'open-errors', 'update:table-scale', 'update:show-tree',
  'select-period', 'toggle-separate-schedules',
  'add-schedule-period', 'remove-schedule-period', 'split-schedule-period',
  'merge-schedule-periods', 'coalesce-schedule-periods', 'update-schedule-boundary',
  'update-segment-interval', 'update-segment-travel',
  'update-node-wait', 'toggle-node-lunch', 'toggle-node-depot',
  'toggle-chain-in-period',
  'add-node', 'delete-segment',
  'add-stop', 'remove-stop', 'assign-stop', 'create-stop', 'edit-stop',
  'assign-node', 'create-node-stop', 'toggle-terminus',
  'add-branch', 'add-branch-node', 'finish-branch', 'delete-branch',
  'focus-in-diagram'
]);

const activeTableTab = ref('intervals'); // 'intervals' | 'travel'
const expandedStopKeys = ref(new Set());
const editingRowKey = ref(null);
const activeStopEditorId = ref(null);
const editingPeriodCol = ref(null);
const hoveredPeriodCol = ref(null);
const periodEditorAnchor = ref({ left: 16, top: 80 });

function clampScale(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0.7, Math.min(1.5, Math.round(n * 10) / 10));
}

const localTableScale = ref(clampScale(props.tableScale));
watch(() => props.tableScale, (v) => {
  localTableScale.value = clampScale(v);
});
const effectiveScale = computed(() => clampScale(localTableScale.value));
const effectiveScalePct = computed(() => Math.round(effectiveScale.value * 100));

function stepLocalScale(delta) {
  const next = clampScale(effectiveScale.value + delta);
  localTableScale.value = next;
  emit('update:table-scale', next);
}

function resetLocalScale() {
  localTableScale.value = 1;
  emit('update:table-scale', 1);
}

const localShowTree = ref(props.showTree !== false);
watch(() => props.showTree, (v) => {
  localShowTree.value = v !== false;
});
watch(localShowTree, () => {
  nextTick(measureAllSpineHeights);
});

function toggleLocalShowTree() {
  const next = !localShowTree.value;
  localShowTree.value = next;
  emit('update:show-tree', next);
}

/* ─── Pixel-locked Row Height Sync (Fixed Left Spine -> Horizontally Scrolling Right Deck) ─── */
const spineRowEls = new Map();
const mxRowEls = new Map();
const bgRowEls = new Map();
const gutterPillEls = new Map();
const elToKey = new WeakMap();
const rowHeights = ref({});
const cachedRestRowHeights = ref({});
const tailElRef = ref(null);
const tailHeight = ref(0);
const animatingRowCounts = new Map();
let rowObserver = null;

function setMatrixRowRef(key, el) {
  if (el) mxRowEls.set(key, el);
  else mxRowEls.delete(key);
}

function setBackgroundRowRef(key, el) {
  if (el) bgRowEls.set(key, el);
  else bgRowEls.delete(key);
}

function setGutterPillRef(key, el) {
  if (el) gutterPillEls.set(key, el);
  else gutterPillEls.delete(key);
}

function beginRowAnimation(el) {
  const key = el?.dataset?.rowKey;
  if (key) animatingRowCounts.set(key, (animatingRowCounts.get(key) || 0) + 1);
}

function endRowAnimation(el) {
  const key = el?.dataset?.rowKey;
  if (!key) return;
  const next = (animatingRowCounts.get(key) || 1) - 1;
  if (next <= 0) animatingRowCounts.delete(key);
  else animatingRowCounts.set(key, next);
}

function applyDrawerClip(el) {
  el.style.paddingLeft = '36px';
  el.style.marginLeft = '-36px';
  el.style.paddingRight = '4px';
  el.style.marginRight = '-4px';
  el.style.overflow = 'hidden';
}

function resetDrawerStyles(el) {
  el.style.transition = '';
  el.style.height = '';
  el.style.opacity = '';
  el.style.overflow = '';
  el.style.paddingLeft = '';
  el.style.marginLeft = '';
  el.style.paddingRight = '';
  el.style.marginRight = '';
}

function finishTransition(el, timeoutMs, done) {
  let called = false;
  let timer = null;
  const finish = () => {
    if (called) return;
    called = true;
    el.removeEventListener('transitionend', onEnd);
    if (timer) clearTimeout(timer);
    done();
  };
  const onEnd = (ev) => {
    if (ev.target === el && ev.propertyName === 'height') finish();
  };
  el.addEventListener('transitionend', onEnd);
  timer = setTimeout(finish, timeoutMs);
}

function onDrawerBeforeEnter(el) {
  beginRowAnimation(el);
  applyDrawerClip(el);
  el.style.height = '0px';
  el.style.opacity = '0';
  if (el.dataset.drawerKind === 'stops') {
    const pill = gutterPillEls.get(el.dataset.rowKey);
    if (pill) {
      pill.style.transition = '';
      pill.style.height = '34px';
    }
  }
}

function onDrawerEnter(el, done) {
  const targetH = el.scrollHeight;
  const spEl = spineRowEls.get(el.dataset.rowKey);
  const scale = effectiveScale.value || 1;
  const baseRowH = spEl ? (spEl.getBoundingClientRect().height / scale) : 42;
  void el.offsetHeight;
  el.style.transition = 'height 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out';
  el.style.height = targetH + 'px';
  el.style.opacity = '1';
  if (el.dataset.drawerKind === 'stops') {
    const pill = gutterPillEls.get(el.dataset.rowKey);
    if (pill) {
      const targetPillH = Math.max(34, baseRowH + targetH - 8);
      pill.style.transition = 'height 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      pill.style.height = targetPillH + 'px';
    }
  }
  finishTransition(el, 260, done);
}

function onDrawerAfterEnter(el) {
  resetDrawerStyles(el);
  if (el.dataset.drawerKind === 'stops') {
    const pill = gutterPillEls.get(el.dataset.rowKey);
    if (pill) {
      pill.style.transition = '';
      pill.style.height = '';
    }
  }
  endRowAnimation(el);
  measureAllSpineHeights();
}

function onDrawerBeforeLeave(el) {
  beginRowAnimation(el);
  const currentH = el.offsetHeight;
  applyDrawerClip(el);
  el.style.height = currentH + 'px';
  el.style.opacity = '1';
  if (el.dataset.drawerKind === 'stops') {
    const pill = gutterPillEls.get(el.dataset.rowKey);
    if (pill) {
      const spEl = spineRowEls.get(el.dataset.rowKey);
      const scale = effectiveScale.value || 1;
      const fullRowH = spEl ? (spEl.getBoundingClientRect().height / scale) : 42;
      pill.style.transition = '';
      pill.style.height = Math.max(34, fullRowH - 8) + 'px';
    }
  }
}

function onDrawerLeave(el, done) {
  void el.offsetHeight;
  el.style.transition = 'height 180ms cubic-bezier(0.4, 0, 0.2, 1), opacity 140ms ease-in';
  el.style.height = '0px';
  el.style.opacity = '0';
  if (el.dataset.drawerKind === 'stops') {
    const pill = gutterPillEls.get(el.dataset.rowKey);
    if (pill) {
      void pill.offsetHeight;
      pill.style.transition = 'height 180ms cubic-bezier(0.4, 0, 0.2, 1)';
      pill.style.height = '34px';
    }
  }
  finishTransition(el, 220, done);
}

function onDrawerAfterLeave(el) {
  resetDrawerStyles(el);
  if (el.dataset.drawerKind === 'stops') {
    const pill = gutterPillEls.get(el.dataset.rowKey);
    if (pill) {
      pill.style.transition = '';
      pill.style.height = '';
    }
  }
  endRowAnimation(el);
  measureAllSpineHeights();
}

function measureAllSpineHeights() {
  const scale = effectiveScale.value || 1;
  const next = {};
  const nextCachedRest = { ...cachedRestRowHeights.value };
  let restUpdated = false;
  spineRowEls.forEach((el, key) => {
    if (el) {
      const h = el.getBoundingClientRect().height / scale;
      next[key] = h;
      if (key.startsWith('rest-') && Math.abs((nextCachedRest[key] || 0) - h) > 0.25) {
        nextCachedRest[key] = h;
        restUpdated = true;
      }
    }
  });
  rowHeights.value = next;
  if (restUpdated) cachedRestRowHeights.value = nextCachedRest;
  if (tailElRef.value) {
    tailHeight.value = tailElRef.value.getBoundingClientRect().height / scale;
  } else {
    tailHeight.value = 0;
  }
}

function setSpineRowRef(key, el) {
  const prev = spineRowEls.get(key);
  if (prev && prev !== el && rowObserver) {
    rowObserver.unobserve(prev);
  }
  if (el) {
    spineRowEls.set(key, el);
    elToKey.set(el, key);
    if (rowObserver) rowObserver.observe(el);
    const scale = effectiveScale.value || 1;
    rowHeights.value[key] = el.getBoundingClientRect().height / scale;
  } else {
    spineRowEls.delete(key);
  }
}

function setSpineTailRef(el) {
  if (tailElRef.value && tailElRef.value !== el && rowObserver) {
    rowObserver.unobserve(tailElRef.value);
  }
  tailElRef.value = el || null;
  if (el) {
    elToKey.set(el, '__tail__');
    if (rowObserver) rowObserver.observe(el);
    const scale = effectiveScale.value || 1;
    tailHeight.value = el.getBoundingClientRect().height / scale;
  } else {
    tailHeight.value = 0;
  }
}

/* ─── Horizontal & Vertical Scroll Sync + Frosted-Glass Scroll Capsule ─── */
const bodyScrollRef = ref(null);
const headerScrollRef = ref(null);
const headerTransformRef = ref(null);
const deckScrollRef = ref(null);
const deckContentRef = ref(null);
const bottomTrackRef = ref(null);
const bottomThumbRef = ref(null);
const deckScrollWidth = ref(0);
const deckClientWidth = ref(0);
const bodyScrollbarW = ref(0);
const isDraggingScrollThumb = ref(false);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
const canScrollUp = ref(false);
let deckObserver = null;
let stopDragListeners = null;
let deckAnimRaf = null;
let deckAnimTargetLeft = null;

const hasDeckOverflow = computed(() => deckScrollWidth.value > deckClientWidth.value + 2);
const bottomScrollbarRightInsetPx = computed(() => {
  if (props.isViewMode) return 24 + bodyScrollbarW.value;
  if (props.validationPillWidth > 0) return 20 + props.validationPillWidth + 12;
  return 172;
});

const thumbWidthPct = computed(() => {
  if (!hasDeckOverflow.value || deckScrollWidth.value <= 0) return 100;
  const raw = (deckClientWidth.value / deckScrollWidth.value) * 100;
  return Math.max(12, Math.min(92, raw));
});

function syncScrollVisuals(scrollLeft) {
  const maxDeckScroll = Math.max(0, deckScrollWidth.value - deckClientWidth.value);
  const clamped = Math.max(0, Math.min(maxDeckScroll, scrollLeft));
  const nextLeft = clamped > 2;
  const nextRight = maxDeckScroll > 2 && clamped < maxDeckScroll - 2;
  if (canScrollLeft.value !== nextLeft) canScrollLeft.value = nextLeft;
  if (canScrollRight.value !== nextRight) canScrollRight.value = nextRight;

  if (headerTransformRef.value) {
    headerTransformRef.value.style.transform = `translate3d(${-clamped}px, 0, 0)`;
  }
  if (bottomThumbRef.value) {
    const progress = maxDeckScroll > 0 ? Math.max(0, Math.min(1, clamped / maxDeckScroll)) : 0;
    const wPct = thumbWidthPct.value;
    bottomThumbRef.value.style.left = (progress * (100 - wPct)) + '%';
    bottomThumbRef.value.style.width = wPct + '%';
  }
}

watch(bottomThumbRef, (el) => {
  if (el) syncScrollVisuals(deckScrollRef.value?.scrollLeft || 0);
});

function cancelDeckAnim() {
  if (deckAnimRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(deckAnimRaf);
  }
  deckAnimRaf = null;
  deckAnimTargetLeft = null;
}

function animateDeckScrollTo(targetLeft, durationMs = 220) {
  const el = deckScrollRef.value;
  if (!el) return;
  const maxDeckScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  const goal = Math.max(0, Math.min(maxDeckScroll, targetLeft));
  if (typeof requestAnimationFrame === 'undefined') {
    el.scrollLeft = goal;
    syncScrollVisuals(el.scrollLeft);
    return;
  }
  if (deckAnimRaf !== null) {
    cancelAnimationFrame(deckAnimRaf);
    deckAnimRaf = null;
  }
  const startLeft = el.scrollLeft;
  const dist = goal - startLeft;
  if (Math.abs(dist) < 0.5) {
    el.scrollLeft = goal;
    syncScrollVisuals(goal);
    deckAnimTargetLeft = null;
    return;
  }
  deckAnimTargetLeft = goal;
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const step = (now) => {
    const elapsed = (typeof performance !== 'undefined' ? now : Date.now()) - startTime;
    const t = Math.min(1, elapsed / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    const next = startLeft + dist * eased;
    el.scrollLeft = next;
    syncScrollVisuals(el.scrollLeft);
    if (t < 1 && deckAnimTargetLeft === goal) {
      deckAnimRaf = requestAnimationFrame(step);
    } else {
      deckAnimRaf = null;
      deckAnimTargetLeft = null;
    }
  };
  deckAnimRaf = requestAnimationFrame(step);
}

function updateDeckScrollMetrics() {
  const el = deckScrollRef.value;
  if (!el) return;
  deckScrollWidth.value = el.scrollWidth;
  deckClientWidth.value = el.clientWidth;
  const body = bodyScrollRef.value;
  if (body) {
    const nextUp = body.scrollTop > 2;
    if (canScrollUp.value !== nextUp) canScrollUp.value = nextUp;
    const nextSbW = Math.max(0, body.offsetWidth - body.clientWidth);
    if (bodyScrollbarW.value !== nextSbW) bodyScrollbarW.value = nextSbW;
  }
  syncScrollVisuals(el.scrollLeft);
}

function onBodyScroll() {
  if (editingPeriodCol.value !== null) editingPeriodCol.value = null;
  const body = bodyScrollRef.value;
  if (!body) return;
  const nextUp = body.scrollTop > 2;
  if (canScrollUp.value !== nextUp) canScrollUp.value = nextUp;
}

function onDeckScroll() {
  if (editingPeriodCol.value !== null) editingPeriodCol.value = null;
  const el = deckScrollRef.value;
  if (!el) return;
  syncScrollVisuals(el.scrollLeft);
}

function onHeaderFocusScroll() {
  const hdr = headerScrollRef.value;
  const el = deckScrollRef.value;
  if (!hdr || hdr.scrollLeft === 0) return;
  const extra = hdr.scrollLeft;
  hdr.scrollLeft = 0;
  if (el) {
    cancelDeckAnim();
    el.scrollLeft += extra;
    syncScrollVisuals(el.scrollLeft);
  }
}

function onThumbMouseDown(e) {
  if (e.button !== 0) return;
  const track = bottomTrackRef.value;
  const deck = deckScrollRef.value;
  if (!track || !deck) return;
  e.preventDefault();
  cancelDeckAnim();

  const trackW = track.getBoundingClientRect().width;
  const usableTrackPx = Math.max(1, trackW * (1 - thumbWidthPct.value / 100));
  const maxDeckScroll = Math.max(0, deck.scrollWidth - deck.clientWidth);
  const startX = e.clientX;
  const startScrollLeft = deck.scrollLeft;
  isDraggingScrollThumb.value = true;

  const onMove = (mv) => {
    const dx = mv.clientX - startX;
    const nextScroll = startScrollLeft + (dx / usableTrackPx) * maxDeckScroll;
    const clamped = Math.max(0, Math.min(maxDeckScroll, nextScroll));
    deck.scrollLeft = clamped;
    syncScrollVisuals(deck.scrollLeft);
  };
  const cleanup = () => {
    isDraggingScrollThumb.value = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', cleanup);
    }
    stopDragListeners = null;
  };
  stopDragListeners = cleanup;
  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', cleanup);
  }
}

function onTrackMouseDown(e) {
  if (e.button !== 0) return;
  const track = bottomTrackRef.value;
  const deck = deckScrollRef.value;
  if (!track || !deck) return;
  const rect = track.getBoundingClientRect();
  const thumbW = rect.width * (thumbWidthPct.value / 100);
  const usableTrackPx = Math.max(1, rect.width - thumbW);
  const maxDeckScroll = Math.max(0, deck.scrollWidth - deck.clientWidth);
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - thumbW / 2) / usableTrackPx));
  animateDeckScrollTo(ratio * maxDeckScroll, 200);
}

function getTileSnapStops(stepPx, maxDeckScroll) {
  const stops = [0];
  let pos = stepPx;
  while (pos < maxDeckScroll - 24) {
    stops.push(pos);
    pos += stepPx;
  }
  if (maxDeckScroll > 2) stops.push(maxDeckScroll);
  return stops;
}

function scrollDeckByCols(dir) {
  const el = deckScrollRef.value;
  if (!el) return;
  const stepPx = Math.max(1, colTrackPx.value * effectiveScale.value);
  const maxDeckScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  if (maxDeckScroll <= 0) return;

  const baseLeft = deckAnimTargetLeft !== null ? deckAnimTargetLeft : el.scrollLeft;
  const stops = getTileSnapStops(stepPx, maxDeckScroll);

  let target = baseLeft;
  if (dir > 0) {
    const nextStop = stops.find(s => s > baseLeft + 4);
    target = nextStop !== undefined ? nextStop : maxDeckScroll;
  } else {
    for (let i = stops.length - 1; i >= 0; i--) {
      if (stops[i] < baseLeft - 4) {
        target = stops[i];
        break;
      }
    }
  }
  animateDeckScrollTo(target, 220);
}

function getFrontEndScrollOffsetPx() {
  const scale = effectiveScale.value || 1;
  const rightPad = props.editable ? 49 : 10;
  return (8 + activeCardWidthPx.value + rightPad) * scale;
}

function onAddPeriodClick() {
  const el = deckScrollRef.value;
  const frontEnd = getFrontEndScrollOffsetPx();
  const wasNearEnd = el && (frontEnd - el.clientWidth - el.scrollLeft <= 64);
  emit('add-schedule-period', currentScheduleKind.value);
  if (wasNearEnd) {
    nextTick(() => {
      updateDeckScrollMetrics();
      const d = deckScrollRef.value;
      if (d) {
        const nextFrontEnd = getFrontEndScrollOffsetPx();
        const maxLeft = Math.max(0, d.scrollWidth - d.clientWidth);
        animateDeckScrollTo(Math.max(0, Math.min(maxLeft, nextFrontEnd - d.clientWidth)), 220);
      }
    });
  }
}

watch(effectiveScale, () => {
  if (editingPeriodCol.value !== null) editingPeriodCol.value = null;
  cancelDeckAnim();
  nextTick(() => {
    measureAllSpineHeights();
    updateDeckScrollMetrics();
  });
});

function applyWheelHorizontalDelta(e, delta) {
  const el = deckScrollRef.value;
  if (!el || !delta) return;
  const isDiscreteTick = e.deltaMode !== 0 || (Math.abs(delta) >= 40 && e.deltaX === 0);
  if (isDiscreteTick) {
    const maxDeckScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const base = deckAnimTargetLeft !== null ? deckAnimTargetLeft : el.scrollLeft;
    animateDeckScrollTo(Math.max(0, Math.min(maxDeckScroll, base + delta)), 140);
  } else {
    cancelDeckAnim();
    el.scrollLeft += delta;
    syncScrollVisuals(el.scrollLeft);
  }
}

function onDeckHeaderWheel(e) {
  if (!hasDeckOverflow.value || !deckScrollRef.value) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (delta) {
    e.preventDefault();
    applyWheelHorizontalDelta(e, delta);
  }
}

function onDeckBodyWheel(e) {
  if (!hasDeckOverflow.value || !deckScrollRef.value) return;
  if (Math.abs(e.deltaX) > 0) {
    cancelDeckAnim();
    return;
  }
  if (e.shiftKey && e.deltaY) {
    e.preventDefault();
    applyWheelHorizontalDelta(e, e.deltaY);
  }
}

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    rowObserver = new ResizeObserver((entries) => {
      const scale = effectiveScale.value || 1;
      let updated = false;
      entries.forEach((entry) => {
        const key = elToKey.get(entry.target);
        const h = entry.target.getBoundingClientRect().height / scale;
        if (key === '__tail__') {
          if (Math.abs(tailHeight.value - h) > 0.25) tailHeight.value = h;
        } else if (key) {
          const mxEl = mxRowEls.get(key);
          if (mxEl) mxEl.style.height = h + 'px';
          const bgEl = bgRowEls.get(key);
          if (bgEl) bgEl.style.height = h + 'px';
          if (!animatingRowCounts.has(key) && Math.abs((rowHeights.value[key] || 0) - h) > 0.25) {
            rowHeights.value[key] = h;
            if (key.startsWith('rest-')) {
              cachedRestRowHeights.value[key] = h;
            }
            updated = true;
          }
        }
      });
      if (updated) rowHeights.value = { ...rowHeights.value };
    });
    spineRowEls.forEach((el) => rowObserver.observe(el));
    if (tailElRef.value) rowObserver.observe(tailElRef.value);

    deckObserver = new ResizeObserver(() => {
      updateDeckScrollMetrics();
    });
    if (bodyScrollRef.value) deckObserver.observe(bodyScrollRef.value);
    if (headerScrollRef.value) deckObserver.observe(headerScrollRef.value);
    if (deckScrollRef.value) deckObserver.observe(deckScrollRef.value);
    if (deckContentRef.value) deckObserver.observe(deckContentRef.value);
  }
  nextTick(() => {
    measureAllSpineHeights();
    updateDeckScrollMetrics();
  });
});

onBeforeUnmount(() => {
  cancelDeckAnim();
  if (deckSwitchTimer) {
    clearTimeout(deckSwitchTimer);
    deckSwitchTimer = null;
  }
  if (stopDragListeners) stopDragListeners();
  if (rowObserver) {
    rowObserver.disconnect();
    rowObserver = null;
  }
  if (deckObserver) {
    deckObserver.disconnect();
    deckObserver = null;
  }
});

const isDeckSwitching = ref(false);
let deckSwitchTimer = null;

function toggleTableDeck() {
  activeTableTab.value = activeTableTab.value === 'intervals' ? 'travel' : 'intervals';
  editingPeriodCol.value = null;
  hoveredPeriodCol.value = null;
  isDeckSwitching.value = false;
  if (deckSwitchTimer) clearTimeout(deckSwitchTimer);
  nextTick(() => {
    isDeckSwitching.value = true;
    measureAllSpineHeights();
    updateDeckScrollMetrics();
    const el = deckScrollRef.value;
    if (el) {
      const maxFrontLeft = Math.max(0, getFrontEndScrollOffsetPx() - el.clientWidth);
      if (el.scrollLeft > maxFrontLeft + 4) {
        animateDeckScrollTo(maxFrontLeft, 220);
      }
    }
    deckSwitchTimer = setTimeout(() => {
      isDeckSwitching.value = false;
      deckSwitchTimer = null;
    }, 340);
  });
}

const currentScheduleKind = computed(() => {
  return activeTableTab.value === 'intervals' ? 'interval' : 'travel';
});

const inactiveTab = computed(() => {
  return activeTableTab.value === 'intervals' ? 'travel' : 'intervals';
});

const effectiveIntervalColumns = computed(() => {
  return props.intervalPeriods.length ? props.intervalPeriods : props.routePeriods;
});

const effectiveTravelColumns = computed(() => {
  return props.travelPeriods.length ? props.travelPeriods : props.routePeriods;
});

const activeColumns = computed(() => {
  return activeTableTab.value === 'intervals'
    ? effectiveIntervalColumns.value
    : effectiveTravelColumns.value;
});

const inactiveColumns = computed(() => {
  return inactiveTab.value === 'intervals'
    ? effectiveIntervalColumns.value
    : effectiveTravelColumns.value;
});

watch([() => props.intervalPeriods, () => props.travelPeriods, () => props.routePeriods, activeTableTab], () => {
  nextTick(updateDeckScrollMetrics);
}, { deep: true });

function getColTrackPx(count) {
  if (count <= 1) return 192;
  if (count <= 3) return 172;
  return 166;
}

const colTrackPx = computed(() => getColTrackPx(activeColumns.value.length));
const inactiveColTrackPx = computed(() => getColTrackPx(inactiveColumns.value.length));
const activeCardWidthPx = computed(() => activeColumns.value.length * colTrackPx.value);
const inactiveCardWidthPx = computed(() => inactiveColumns.value.length * inactiveColTrackPx.value);

const inactiveRows = computed(() => {
  return tableRows.value.filter(r => {
    if (r.kind === 'terminus_rest' && inactiveTab.value !== 'travel') return false;
    return true;
  });
});

function getBackgroundRowHeightPx(key) {
  return rowHeights.value[key] || cachedRestRowHeights.value[key] || 42;
}

function getTailHeightForTabPx(tab, rowsCount) {
  return tab === 'travel' || rowsCount === 0 ? 44 : 0;
}

const hasActiveTail = computed(() => activeTableTab.value === 'travel' || renderedRows.value.length === 0);
const hasInactiveTail = computed(() => inactiveTab.value === 'travel' || inactiveRows.value.length === 0);

const inactiveTailHeightPx = computed(() => {
  return getTailHeightForTabPx(inactiveTab.value, inactiveRows.value.length);
});

const inactiveCardHeightPx = computed(() => {
  if (inactiveColumns.value.length === 0) return 0;
  const rowsSum = inactiveRows.value.reduce((acc, r) => acc + getBackgroundRowHeightPx(r.rowKey), 0);
  return rowsSum + inactiveTailHeightPx.value;
});

const matrixStackMinWidthPx = computed(() => {
  const backRight = inactiveColumns.value.length > 0 ? Math.max(0, inactiveCardWidthPx.value - 6) : 0;
  return Math.max(activeCardWidthPx.value, backRight);
});

const matrixStackMinHeightPx = computed(() => {
  if (inactiveColumns.value.length === 0) return 0;
  return Math.max(0, inactiveCardHeightPx.value - 6);
});

const tailMinHeight = computed(() => {
  return `${getTailHeightForTabPx(activeTableTab.value, renderedRows.value.length)}px`;
});

const routeSummaryLabel = computed(() => {
  const termini = (props.allRouteControlNodes || []).filter(n => n.isTerminus);
  if (termini.length === 0) return 'Маршрут';
  if (termini.length === 1) return `${termini[0].terminusStop || termini[0].name} (Кільцевий)`;
  return termini.map(n => n.terminusStop || n.name).join(' ⇄ ');
});

const nodeById = computed(() => {
  const map = new Map();
  (props.allRouteControlNodes || []).forEach(n => map.set(String(n.id), n));
  Object.values(props.routeGraph?.nodes || {}).forEach(n => {
    if (n && !map.has(String(n.id))) map.set(String(n.id), n);
  });
  return map;
});

function nodeDisplayName(nodeOrId) {
  const node = typeof nodeOrId === 'object' ? nodeOrId : nodeById.value.get(String(nodeOrId));
  if (!node) return 'Контрольна';
  return (node.type === 'end' || node.isTerminus) && node.terminusStop
    ? node.terminusStop
    : (node.name || 'Контрольна');
}

const endNodesCount = computed(() => (props.allRouteControlNodes || []).filter(n => n.isTerminus).length);

const branchById = computed(() => {
  const map = new Map();
  (props.branches || []).forEach(br => {
    if (br) map.set(String(br.id), br);
  });
  return map;
});

function getTurnaroundNodeForSide(side) {
  const gNodes = Object.values(props.routeGraph?.nodes || {});
  if (side === 'left') {
    return gNodes.find(n => n?.side === 'top')
      || (props.routeGraph?.startNodeId ? nodeById.value.get(String(props.routeGraph.startNodeId)) : null)
      || props.nodes?.[0]
      || null;
  }
  const bottomFromGraph = gNodes.find(n => n?.side === 'bottom');
  if (bottomFromGraph) return bottomFromGraph;
  const rightSegs = (props.segments || []).filter(s => !s.side || s.side === 'right');
  const lastRightNextId = rightSegs[rightSegs.length - 1]?.nextNodeId;
  return (lastRightNextId ? nodeById.value.get(String(lastRightNextId)) : null) || null;
}

function getStopNameById(stopId) {
  if (stopId === null || stopId === undefined) return null;
  const key = String(stopId);
  if (props.routeGraph?.stops?.[stopId]?.name) return props.routeGraph.stops[stopId].name;
  for (const s of (props.segments || [])) {
    const hit = (s.stops || []).find(st => String(st.id) === key);
    if (hit?.name) return hit.name;
  }
  for (const br of (props.branches || [])) {
    for (const sec of (br?.sections || [])) {
      const hit = (sec.stops || []).find(st => String(st.id) === key);
      if (hit?.name) return hit.name;
    }
  }
  return null;
}

function getBranchAncestors(br) {
  const chain = [];
  const visited = new Set();
  let curr = br;
  while (curr && !visited.has(String(curr.id))) {
    visited.add(String(curr.id));
    chain.unshift(String(curr.id));
    curr = curr.parentBranchId ? branchById.value.get(String(curr.parentBranchId)) : null;
  }
  return chain;
}

function resolveRootBranchOrigin(br, hostMainSeg = null) {
  let curr = br;
  const visited = new Set();
  while (curr && curr.parentBranchId && !curr.parentNodeId && !visited.has(String(curr.id))) {
    visited.add(String(curr.id));
    const p = branchById.value.get(String(curr.parentBranchId));
    if (!p) break;
    curr = p;
  }
  const rootSeg = (!curr?.parentBranchId && curr?.segIdx !== undefined)
    ? (props.segments?.[curr.segIdx] || hostMainSeg)
    : hostMainSeg;

  let preStops = [];
  if (!curr?.parentBranchId && curr?.startAfterStopId && rootSeg?.stops?.length) {
    const spIdx = rootSeg.stops.findIndex(s => String(s.id) === String(curr.startAfterStopId));
    if (spIdx !== -1) {
      preStops = rootSeg.stops.slice(0, spIdx + 1).map(st => ({ ...st, _isSharedStop: true }));
    }
  }

  const nodeId = curr?.parentBranchId
    ? (curr.parentNodeId || curr.startNodeId || rootSeg?.fromNodeId)
    : (curr?.startNodeId || rootSeg?.fromNodeId);
  return {
    fromNodeId: nodeId || null,
    fromLabel: nodeId ? nodeDisplayName(nodeId) : (br?.name || 'Альтернатива'),
    preStops
  };
}

function appendUniqueStops(targetList, extraStops) {
  const seen = new Set(targetList.map(s => String(s.id)));
  (extraStops || []).forEach(st => {
    if (st && !seen.has(String(st.id))) {
      seen.add(String(st.id));
      targetList.push(st);
    }
  });
}

function resolveBranchEndTarget(br, hostMainSeg = null, visited = new Set()) {
  if (!br || visited.has(String(br.id))) {
    return { toId: null, toLabel: '', targetHint: '', postStops: [] };
  }
  visited.add(String(br.id));

  if (!br.finished) {
    return { toId: null, toLabel: '', targetHint: 'Оберіть точку злиття', postStops: [] };
  }

  if (br.targetType === 'bottom_arc') {
    const turnNode = getTurnaroundNodeForSide(br.side || 'right');
    const label = turnNode ? nodeDisplayName(turnNode) : 'Кінцева';
    return {
      toId: turnNode?.id || null,
      toLabel: label,
      targetHint: '',
      postStops: []
    };
  }

  const isExplicitNodeTarget = br.targetType === 'node' || br.targetType === 'main_node';
  if (br.targetStopId && !isExplicitNodeTarget) {
    const targetStopKey = String(br.targetStopId);
    const targetMainSeg = (props.segments || []).find(
      s => s.stops && s.stops.some(st => String(st.id) === targetStopKey)
    );
    if (targetMainSeg) {
      const mIdx = targetMainSeg.stops.findIndex(st => String(st.id) === targetStopKey);
      const postStops = mIdx !== -1
        ? targetMainSeg.stops.slice(mIdx).map(st => ({ ...st, _isSharedStop: true }))
        : [];
      const toId = targetMainSeg.nextNodeId || null;
      return {
        toId,
        toLabel: toId ? nodeDisplayName(toId) : 'Контрольна',
        targetHint: '',
        postStops
      };
    }

    const parentBr = br.parentBranchId ? branchById.value.get(String(br.parentBranchId)) : null;
    if (parentBr) {
      const pValidNodes = (parentBr.nodes || []).filter(n => n && n.name && n.name !== 'Контрольна (альтернатива)');
      const pSecs = parentBr.sections || [];
      const pSecIdx = pSecs.findIndex(
        s => s.stops && s.stops.some(st => String(st.id) === targetStopKey)
      );
      if (pSecIdx !== -1) {
        const pSec = pSecs[pSecIdx];
        const mIdx = pSec.stops.findIndex(st => String(st.id) === targetStopKey);
        const directPost = mIdx !== -1
          ? pSec.stops.slice(mIdx).map(st => ({ ...st, _isSharedStop: true }))
          : [];
        if (pSecIdx < pValidNodes.length) {
          const nextPNode = pValidNodes[pSecIdx];
          return {
            toId: nextPNode.id,
            toLabel: nodeDisplayName(nextPNode),
            targetHint: '',
            postStops: directPost
          };
        }
        const parentEnd = resolveBranchEndTarget(parentBr, hostMainSeg, visited);
        const combined = [...directPost];
        appendUniqueStops(combined, parentEnd.postStops);
        return {
          toId: parentEnd.toId,
          toLabel: parentEnd.toLabel,
          targetHint: '',
          postStops: combined
        };
      }
    }
  }

  if (br.parentBranchId && br.targetType === 'parent_end') {
    const parentBr = branchById.value.get(String(br.parentBranchId));
    if (parentBr) {
      const parentEnd = resolveBranchEndTarget(parentBr, hostMainSeg, visited);
      return {
        toId: parentEnd.toId,
        toLabel: parentBr.finished ? parentEnd.toLabel : '',
        targetHint: '',
        postStops: parentEnd.postStops ? [...parentEnd.postStops] : []
      };
    }
  }

  if (br.parentBranchId && br.targetType === 'current') {
    const parentBr = branchById.value.get(String(br.parentBranchId));
    if (parentBr) {
      const pValidNodes = (parentBr.nodes || []).filter(n => n && n.name && n.name !== 'Контрольна (альтернатива)');
      const startSecIdx = br.parentNodeId
        ? (pValidNodes.findIndex(n => String(n.id) === String(br.parentNodeId)) + 1)
        : 0;
      if (startSecIdx < pValidNodes.length) {
        const nextPNode = pValidNodes[startSecIdx];
        return { toId: nextPNode.id, toLabel: nodeDisplayName(nextPNode), targetHint: '', postStops: [] };
      }
      return resolveBranchEndTarget(parentBr, hostMainSeg, visited);
    }
  }

  if (br.targetNodeId) {
    return {
      toId: br.targetNodeId,
      toLabel: nodeDisplayName(br.targetNodeId),
      targetHint: '',
      postStops: []
    };
  }

  if (!br.parentBranchId && hostMainSeg?.nextNodeId) {
    return {
      toId: hostMainSeg.nextNodeId,
      toLabel: nodeDisplayName(hostMainSeg.nextNodeId),
      targetHint: '',
      postStops: []
    };
  }

  const parentBr = br.parentBranchId ? branchById.value.get(String(br.parentBranchId)) : null;
  if (parentBr) {
    return resolveBranchEndTarget(parentBr, hostMainSeg, visited);
  }
  return { toId: null, toLabel: '', targetHint: '', postStops: [] };
}

function appendBranchRowsRecursive(rows, br, depth, hostMainSeg, parentChainAnalysis, emittedRestIds) {
  if (!br) return;
  const brName = br.name || 'Альтернатива';
  const validBrNodes = (br.nodes || []).filter(n => n && n.name && n.name !== 'Контрольна (альтернатива)');
  const sections = br.sections || [];
  const branchAncestors = getBranchAncestors(br);

  const origin = (br.parentBranchId && br.parentNodeId)
    ? { fromNodeId: br.parentNodeId, fromLabel: nodeDisplayName(br.parentNodeId), preStops: [] }
    : resolveRootBranchOrigin(br, hostMainSeg);

  const endTarget = resolveBranchEndTarget(br, hostMainSeg);

  for (let si = 0; si < sections.length; si++) {
    const sec = sections[si];
    if (!sec) continue;
    const fromId = si === 0 ? origin.fromNodeId : validBrNodes[si - 1]?.id;
    const fromLabel = si === 0 ? origin.fromLabel : nodeDisplayName(validBrNodes[si - 1]);

    const toId = si < validBrNodes.length ? validBrNodes[si]?.id : endTarget.toId;
    const toLabel = si < validBrNodes.length ? nodeDisplayName(validBrNodes[si]) : endTarget.toLabel;

    const mergedStops = [];
    if (si === 0 && origin.preStops?.length) {
      appendUniqueStops(mergedStops, origin.preStops);
    }
    appendUniqueStops(mergedStops, (sec.stops || []).map(st => ({ ...st, _isSharedStop: false })));
    if (si === sections.length - 1 && endTarget.postStops?.length) {
      appendUniqueStops(mergedStops, endTarget.postStops);
    }

    rows.push({
      kind: 'segment',
      rowKey: `brsec-${br.id}-${sec.id}`,
      segId: String(sec.id),
      toggleId: String(sec.id),
      toggleSubIds: [String(sec.id)],
      segIdx: -1,
      side: br.side || 'right',
      fromLabel,
      toLabel,
      targetHint: si === sections.length - 1 ? endTarget.targetHint : '',
      isBranch: true,
      isSubBranch: Boolean(br.parentBranchId),
      branchId: String(br.id),
      branchAncestors,
      forkFromDepth: si === 0 ? Math.max(0, depth - 1) : null,
      branchName: brName,
      branch: br,
      sectionIdx: si,
      sectionStartNodeId: fromId,
      fromNodeId: fromId,
      toNodeId: toId,
      depth,
      stops: mergedStops,
      hasAlternative: Boolean(br.finished)
    });

    if (si === 0) {
      const topKids = (props.branches || []).filter(
        sb => sb && String(sb.parentBranchId) === String(br.id) && !sb.parentNodeId
      );
      topKids.forEach(kid => appendBranchRowsRecursive(rows, kid, depth + 1, hostMainSeg, parentChainAnalysis, emittedRestIds));
    }

    if (si < validBrNodes.length) {
      const bNode = validBrNodes[si];
      if (bNode.isTerminus && !emittedRestIds.has(String(bNode.id))) {
        emittedRestIds.add(String(bNode.id));
        rows.push({
          kind: 'terminus_rest',
          rowKey: `rest-${bNode.id}`,
          node: bNode,
          depth,
          branchId: String(br.id),
          branchAncestors,
          forkFromDepth: null,
          isOriginExcluded: props.firstTerminus && String(bNode.id) === String(props.firstTerminus.id) && endNodesCount.value > 1
        });
      }
      const nodeKids = (props.branches || []).filter(
        sb => sb && String(sb.parentBranchId) === String(br.id) && sb.parentNodeId && String(sb.parentNodeId) === String(bNode.id)
      );
      nodeKids.forEach(kid => appendBranchRowsRecursive(rows, kid, depth + 1, hostMainSeg, parentChainAnalysis, emittedRestIds));
    }
  }
}

const tableRows = computed(() => {
  const rows = [];
  const allSegs = props.segments || [];
  const emittedRestIds = new Set();
  const structuralAnalysis = props.activeChainAnalysis || props.periodChainAnalyses?.[0] || null;

  const buildSide = (sideSegs, sideName) => {
    sideSegs.forEach((seg) => {
      const segIdx = allSegs.indexOf(seg);
      const fromId = seg.fromNodeId || Object.keys(props.routeGraph?.nodes || {}).find(id => String(props.routeGraph.nodes[id]?.nextSegId) === String(seg.id));
      const toId = seg.nextNodeId;
      const fromLabel = nodeDisplayName(fromId);
      const toLabel = nodeDisplayName(toId);
      const subParts = structuralAnalysis?.subSegsByParentSegId?.get(String(seg.id)) || [];
      const bypassedParts = subParts.filter(p => p.isBypassedMain);
      const primaryPart = bypassedParts[0] || subParts[0];
      const toggleId = String(primaryPart?.id || seg.id);
      const toggleSubIds = bypassedParts.length > 0
        ? bypassedParts.map(p => String(p.id))
        : (subParts.length > 0 ? subParts.map(p => String(p.id)) : [String(seg.id)]);
      const ch = structuralAnalysis?.chainByLookupId?.get(toggleId);

      rows.push({
        kind: 'segment',
        rowKey: `main-${seg.id}`,
        segId: String(seg.id),
        toggleId,
        toggleSubIds,
        segIdx,
        side: sideName,
        fromLabel,
        toLabel,
        isBranch: false,
        isSubBranch: false,
        branchId: null,
        branchAncestors: [],
        forkFromDepth: null,
        depth: 0,
        fromNodeId: fromId,
        toNodeId: toId,
        stops: seg.stops || [],
        hasAlternative: Boolean(bypassedParts.length > 0 || ch?.isBypassedMain)
      });

      const segBranches = (props.branches || []).filter(br => br && !br.parentBranchId && br.segIdx === segIdx);
      segBranches.forEach(br => appendBranchRowsRecursive(rows, br, 1, seg, structuralAnalysis, emittedRestIds));

      const toNode = toId ? nodeById.value.get(String(toId)) : null;
      if (toNode && toNode.isTerminus && !emittedRestIds.has(String(toNode.id))) {
        emittedRestIds.add(String(toNode.id));
        rows.push({
          kind: 'terminus_rest',
          rowKey: `rest-${toNode.id}`,
          node: toNode,
          depth: 0,
          branchId: null,
          branchAncestors: [],
          forkFromDepth: null,
          isOriginExcluded: props.firstTerminus && String(toNode.id) === String(props.firstTerminus.id) && endNodesCount.value > 1
        });
      }
    });
  };

  const rightSegs = allSegs.filter(s => s.side === 'right' || !s.side);
  const leftSegs = [...allSegs.filter(s => s.side === 'left')].reverse();

  buildSide(rightSegs, 'right');
  buildSide(leftSegs, 'left');

  return rows;
});

const renderedRows = computed(() => {
  return tableRows.value.filter(r => {
    if (r.kind === 'terminus_rest' && activeTableTab.value !== 'travel') return false;
    return true;
  });
});

const BASE_RAIL_X = 18;
const RAIL_STEP_X = 17;

function getRailCenterX(col) {
  return BASE_RAIL_X + Math.max(0, Number(col) || 0) * RAIL_STEP_X;
}

function getRowContentPaddingLeft(depth) {
  return 35 + Math.max(0, Number(depth) || 0) * RAIL_STEP_X;
}

const BUS_CORE_WIDTH = 3;
const isBusRoute = computed(() => props.routeTransportType === 'bus');

function getBusCoreX(leftPx, widthPx) {
  return Math.max(0, Number(leftPx || 0) + (Number(widthPx || 10) - BUS_CORE_WIDTH) / 2);
}

function getActiveLeafBodyRectY(rail) {
  if (!rail) return 0;
  return rail.roundTop ? rail.barRadius : 0;
}

function getActiveLeafBodyRectHeight(rail) {
  if (!rail || rail.heightPx === null || rail.heightPx === undefined) return 0;
  const topTrim = rail.roundTop ? rail.barRadius : 0;
  const bottomTrim = rail.roundBottom ? rail.barRadius : 0;
  return Math.max(0, rail.heightPx - topTrim - bottomTrim);
}

function getActiveLeafBusCoreHeight(rail) {
  if (!rail || rail.heightPx === null || rail.heightPx === undefined) return 0;
  const topTrim = rail.roundTop ? rail.barRadius : 0;
  const bottomTrim = (rail.roundBottom && !rail.hasPaleMergeStem && !rail.continuesBelowRail) ? rail.barRadius : 0;
  return Math.max(0, rail.heightPx - topTrim - bottomTrim);
}

function getActiveStripeBodyBoxStyle(rail) {
  if (!rail) return {};
  return {
    top: rail.topPx + 'px',
    bottom: ((rail.roundBottom ? rail.barRadius : 0) + Number(rail.bottomPx || 0)) + 'px'
  };
}

const paleRailAppearance = computed(() => {
  const raw = String(props.routeColor || '').trim();
  const m6 = raw.match(/^#?([0-9a-f]{6})$/i);
  const m3 = raw.match(/^#?([0-9a-f]{3})$/i);
  let hex = m6 ? m6[1] : null;
  if (!hex && m3) {
    hex = m3[1].split('').map(c => c + c).join('');
  }
  if (hex) {
    const n = parseInt(hex, 16);
    const a = 0.3;
    const r = Math.round(((n >> 16) & 255) * a + 255 * (1 - a));
    const g = Math.round(((n >> 8) & 255) * a + 255 * (1 - a));
    const b = Math.round((n & 255) * a + 255 * (1 - a));
    return { color: `rgb(${r}, ${g}, ${b})`, opacity: 1 };
  }
  return { color: raw, opacity: 0.3 };
});

const renderedRowRails = computed(() => {
  const rows = renderedRows.value;

  const getRailBarWidth = (col) => (col === 0 ? 12 : 10);

  const cubicVal = (t, p0, p1, p2, p3) => {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  };

  const cubicDeriv = (t, p0, p1, p2, p3) => {
    const u = 1 - t;
    return 3 * u * u * (p1 - p0) + 6 * u * t * (p2 - p1) + 3 * t * t * (p3 - p2);
  };

  const sampleRibbonSegment = (
    x0, y0, x1, y1, x2, y2, x3, y3,
    hwAt, steps, startIdx = 0,
    rightPts, leftPts
  ) => {
    for (let i = startIdx; i <= steps; i++) {
      const t = i / steps;
      const cx = cubicVal(t, x0, x1, x2, x3);
      const cy = cubicVal(t, y0, y1, y2, y3);
      const tx = cubicDeriv(t, x0, x1, x2, x3);
      const ty = cubicDeriv(t, y0, y1, y2, y3);
      const len = Math.hypot(tx, ty) || 1;
      const nx = ty / len;
      const ny = -tx / len;
      const hw = hwAt(t);
      rightPts.push(`${(cx + nx * hw).toFixed(2)} ${(cy + ny * hw).toFixed(2)}`);
      leftPts.push(`${(cx - nx * hw).toFixed(2)} ${(cy - ny * hw).toFixed(2)}`);
    }
  };

  const buildMergeRibbonGeometry = (xTop, topHalf, yStart, xBot, botHalf, yEnd, k1 = 0.48, k2 = 0.48, yTailEnd = yEnd) => {
    const dy = Math.max(1, yEnd - yStart);
    const y1 = yStart + dy * k1;
    const y2 = yEnd - dy * k2;
    const rightPts = [];
    const leftPts = [];
    sampleRibbonSegment(
      xTop, yStart, xTop, y1, xBot, y2, xBot, yEnd,
      (t) => topHalf + (botHalf - topHalf) * (t * t * (3 - 2 * t)),
      20, 0, rightPts, leftPts
    );
    const topAnchor = (yStart - 2).toFixed(2);
    const tailExt = yTailEnd > yEnd
      ? ` L ${(xBot + botHalf).toFixed(2)} ${yTailEnd.toFixed(2)} L ${(xBot - botHalf).toFixed(2)} ${yTailEnd.toFixed(2)}`
      : '';
    const path = `M ${(xTop + topHalf).toFixed(2)} ${topAnchor} L ${rightPts.join(' L ')}${tailExt} L ${leftPts.reverse().join(' L ')} L ${(xTop - topHalf).toFixed(2)} ${topAnchor} Z`;
    const coreTail = yTailEnd > yEnd ? ` L ${xBot.toFixed(2)} ${yTailEnd.toFixed(2)}` : '';
    const corePath = `M ${xTop.toFixed(2)} ${topAnchor} L ${xTop.toFixed(2)} ${yStart.toFixed(2)} C ${xTop.toFixed(2)} ${y1.toFixed(2)}, ${xBot.toFixed(2)} ${y2.toFixed(2)}, ${xBot.toFixed(2)} ${yEnd.toFixed(2)}${coreTail}`;
    return { path, corePath };
  };

  // Builds a crisp vertical-to-45deg-straight merge ribbon (smooth rounded corner + straight ramp into toCx, yEnd)
  // so outer and inner cascade rails align cleanly along one straight diagonal line without S-bend bulges.
  const buildStraightMergeGeometry = (fromCx, hw, yTop, yStart, toCx, yEnd, dCorner = 12) => {
    const dx = fromCx - toCx;
    if (Math.abs(dx) < 0.5) {
      return {
        path: `M ${(fromCx + hw).toFixed(2)} ${yTop.toFixed(2)} L ${(fromCx + hw).toFixed(2)} ${yEnd.toFixed(2)} L ${(fromCx - hw).toFixed(2)} ${yEnd.toFixed(2)} L ${(fromCx - hw).toFixed(2)} ${yTop.toFixed(2)} Z`,
        corePath: `M ${fromCx.toFixed(2)} ${yTop.toFixed(2)} L ${fromCx.toFixed(2)} ${yEnd.toFixed(2)}`
      };
    }
    const yCorner = Math.max(yStart + 6, yEnd - Math.abs(dx));
    const vx = toCx - fromCx;
    const vy = yEnd - yCorner;
    const segLen = Math.hypot(vx, vy) || 1;
    const ux = vx / segLen;
    const uy = vy / segLen;
    const d = Math.min(dCorner, Math.max(4, yCorner - yStart), segLen * 0.45);

    const p0x = fromCx;
    const p0y = yCorner - d;
    const p2x = fromCx + ux * d;
    const p2y = yCorner + uy * d;
    const q1x = p0x + (fromCx - p0x) * (2 / 3);
    const q1y = p0y + (yCorner - p0y) * (2 / 3);
    const q2x = p2x + (fromCx - p2x) * (2 / 3);
    const q2y = p2y + (yCorner - p2y) * (2 / 3);

    const rightPts = [];
    const leftPts = [];
    sampleRibbonSegment(
      p0x, p0y, q1x, q1y, q2x, q2y, p2x, p2y,
      () => hw, 18, 0, rightPts, leftPts
    );
    const nx = uy;
    const ny = -ux;
    rightPts.push(`${(toCx + nx * hw).toFixed(2)} ${(yEnd + ny * hw).toFixed(2)}`);
    leftPts.push(`${(toCx - nx * hw).toFixed(2)} ${(yEnd - ny * hw).toFixed(2)}`);
    const path = `M ${(fromCx + hw).toFixed(2)} ${yTop.toFixed(2)} L ${rightPts.join(' L ')} L ${leftPts.reverse().join(' L ')} L ${(fromCx - hw).toFixed(2)} ${yTop.toFixed(2)} Z`;
    const corePath = `M ${fromCx.toFixed(2)} ${yTop.toFixed(2)} L ${p0x.toFixed(2)} ${p0y.toFixed(2)} C ${q1x.toFixed(2)} ${q1y.toFixed(2)}, ${q2x.toFixed(2)} ${q2y.toFixed(2)}, ${p2x.toFixed(2)} ${p2y.toFixed(2)} L ${toCx.toFixed(2)} ${yEnd.toFixed(2)}`;
    return { path, corePath };
  };

  // Straight-diagonal cascade merge path from (fromCx, -28) down-left into (toCx, 21)
  const buildCascadeMergeGeometry = (fromCx, fromHalf, _innerCx, _innerHalf, toCx, _toHalf) => {
    return buildStraightMergeGeometry(fromCx, fromHalf, -30, -28, toCx, 21, 15);
  };

  const previewCol = hoveredPeriodCol.value;
  const isPreviewMode = previewCol !== null && Boolean(activeColumns.value[previewCol]);
  const activeVis = { color: props.routeColor, opacity: 1, zClass: 'z-[10]' };
  const paleVis = { color: paleRailAppearance.value.color, opacity: paleRailAppearance.value.opacity, zClass: 'z-[8]' };
  const pickSecondaryVis = (isActive) => (isPreviewMode ? (isActive ? activeVis : paleVis) : paleVis);
  const pickPrimaryVis = (isActive) => (isPreviewMode ? (isActive ? activeVis : paleVis) : activeVis);

  const rowActive = rows.map((row) => {
    if (!isPreviewMode) return true;
    if (row.kind === 'terminus_rest') {
      return !isNodeDisabledInTravelCol(row.node.id, previewCol);
    }
    return activeTableTab.value === 'intervals'
      ? !isRowDisabledInIntervalCol(row, previewCol)
      : !isRowDisabledInTravelCol(row, previewCol);
  });

  // Collect branch intervals & resolve where each finished branch truly merges (including
  // end-of-side `toNodeId` when terminus_rest rows are hidden in the Intervals tab),
  // then assign non-overlapping visual columns from inner/later siblings outward.
  const branchesInOrder = [];
  const branchMetaById = new Map();
  rows.forEach((row, rIdx) => {
    if (!row.branchId) return;
    const brId = String(row.branchId);
    let meta = branchMetaById.get(brId);
    if (!meta) {
      meta = {
        id: brId,
        parentId: row.branch?.parentBranchId ? String(row.branch.parentBranchId) : null,
        ancestors: (row.branchAncestors || []).map(String),
        branch: row.branch,
        startIdx: rIdx,
        lastOwnIdx: rIdx,
        lastSegIdx: row.kind === 'segment' ? rIdx : -1,
        subtreeEndIdx: rIdx,
        mergeReceiverIdx: -1,
        mergeIntoBottom: false,
        stoppedBeforeSibling: false,
        spanEndIdx: rIdx + 1
      };
      branchMetaById.set(brId, meta);
      branchesInOrder.push(meta);
    } else {
      meta.lastOwnIdx = rIdx;
      if (row.kind === 'segment') meta.lastSegIdx = rIdx;
    }
    (row.branchAncestors || []).forEach((ancId) => {
      const ancMeta = branchMetaById.get(String(ancId));
      if (ancMeta) ancMeta.subtreeEndIdx = Math.max(ancMeta.subtreeEndIdx, rIdx);
    });
  });

  const mergesIntoMain = (br) => {
    if (!br) return true;
    if (!br.parentBranchId) return true;
    const targetStopKey = br.targetStopId ? String(br.targetStopId) : null;
    const isExplicitNodeTarget = br.targetType === 'node' || br.targetType === 'main_node';
    if (br.targetType === 'bottom_arc' || br.targetType === 'main_node') return true;
    if (targetStopKey && !isExplicitNodeTarget && (props.segments || []).some(s => s.stops?.some(st => String(st.id) === targetStopKey))) {
      return true;
    }
    if (br.targetType === 'node' && br.targetNodeId) {
      const tNode = nodeById.value.get(String(br.targetNodeId));
      if (tNode && !tNode.isBranchNode) return true;
    }
    return false;
  };

  branchesInOrder.forEach((meta) => {
    const segIdx = meta.lastSegIdx;
    if (segIdx === -1) {
      meta.spanEndIdx = meta.subtreeEndIdx + 1;
      return;
    }
    const endRow = rows[segIdx];
    const br = endRow.branch;
    if (!endRow.isBranch || !br?.finished) {
      meta.spanEndIdx = meta.subtreeEndIdx + 1;
      return;
    }

    const targetsMain = mergesIntoMain(br);
    const isEligibleTarget = (kRow) => {
      if (targetsMain) return !kRow.branchId;
      return !kRow.branchId || (meta.ancestors.includes(String(kRow.branchId)) && String(kRow.branchId) !== meta.id);
    };
    const targetNodeId = endRow.toNodeId ? String(endRow.toNodeId) : null;

    let receiverIdx = -1;
    let intoBottom = false;

    for (let k = meta.lastOwnIdx + 1; k < rows.length; k++) {
      const kRow = rows[k];
      if (!isEligibleTarget(kRow)) continue;
      if (kRow.forkFromDepth !== null && kRow.forkFromDepth !== undefined) continue;
      const kStartNodeId = kRow.kind === 'terminus_rest'
        ? String(kRow.node?.id || '')
        : String(kRow.fromNodeId || '');
      if (!targetNodeId || kStartNodeId === targetNodeId) {
        receiverIdx = k;
        intoBottom = false;
        break;
      }
    }

    if (receiverIdx === -1 && targetNodeId) {
      for (let k = meta.lastOwnIdx + 1; k < rows.length; k++) {
        const kRow = rows[k];
        if (!isEligibleTarget(kRow)) continue;
        if (kRow.kind !== 'segment') continue;
        if (endRow.side && kRow.side && endRow.side !== kRow.side) continue;
        if (String(kRow.toNodeId || '') === targetNodeId) {
          receiverIdx = k;
          intoBottom = true;
          break;
        }
      }
    }

    // Check whether a root branch re-joins an earlier stop on the same main segment
    // before the immediately following sibling branch splits from a later stop on it.
    let stoppedBeforeSibling = false;
    const nextRow = meta.lastOwnIdx + 1 < rows.length ? rows[meta.lastOwnIdx + 1] : null;
    if (
      nextRow &&
      nextRow.branchId &&
      String(nextRow.branchId) !== meta.id &&
      !br.parentBranchId &&
      !nextRow.branch?.parentBranchId &&
      br.segIdx !== undefined &&
      br.segIdx === nextRow.branch?.segIdx &&
      br.targetStopId &&
      nextRow.branch?.startAfterStopId &&
      br.targetType !== 'bottom_arc'
    ) {
      const hostSeg = props.segments?.[br.segIdx];
      const mIdx = (hostSeg?.stops || []).findIndex(st => String(st.id) === String(br.targetStopId));
      const sIdx = (hostSeg?.stops || []).findIndex(st => String(st.id) === String(nextRow.branch.startAfterStopId));
      if (mIdx !== -1 && sIdx !== -1 && mIdx <= sIdx) {
        stoppedBeforeSibling = true;
      }
    }

    meta.mergeReceiverIdx = stoppedBeforeSibling ? -1 : receiverIdx;
    meta.mergeIntoBottom = stoppedBeforeSibling ? false : intoBottom;
    meta.stoppedBeforeSibling = stoppedBeforeSibling;
    meta.spanEndIdx = meta.mergeReceiverIdx !== -1
      ? (meta.mergeIntoBottom ? meta.mergeReceiverIdx + 1 : meta.mergeReceiverIdx)
      : meta.subtreeEndIdx + 1;
  });

  const occupiedByRow = rows.map(() => new Set([0]));
  const branchColById = new Map();
  const structuralColOwner = rows.map(() => new Map());

  const allocateTree = (parentId, parentCol) => {
    const kids = branchesInOrder.filter(b => b.parentId === parentId);
    for (let i = kids.length - 1; i >= 0; i--) {
      const b = kids[i];
      let c = parentCol + 1;
      const limit = Math.min(rows.length, Math.max(b.startIdx + 1, b.spanEndIdx));
      while (true) {
        let clash = false;
        for (let r = b.startIdx; r < limit; r++) {
          if (occupiedByRow[r].has(c)) { clash = true; break; }
        }
        if (!clash) break;
        c++;
      }
      branchColById.set(b.id, c);
      for (let r = b.startIdx; r < limit; r++) {
        occupiedByRow[r].add(c);
      }
      const subEnd = Math.min(rows.length - 1, b.subtreeEndIdx);
      for (let r = b.startIdx; r <= subEnd; r++) {
        structuralColOwner[r].set(c, b.id);
      }
      allocateTree(b.id, c);
    }
  };
  allocateTree(null, 0);

  const rowCols = rows.map(row => (row.branchId ? (branchColById.get(String(row.branchId)) ?? 0) : 0));
  const rowForkFromCols = rows.map((row) => {
    if (row.forkFromDepth === null || row.forkFromDepth === undefined) return null;
    if (row.branch?.parentBranchId) {
      return branchColById.get(String(row.branch.parentBranchId)) ?? 0;
    }
    return 0;
  });

  const hasRailBelow = (rIdx, col) => {
    if (col === 0) {
      for (let k = rIdx + 1; k < rows.length; k++) {
        if (rowCols[k] === 0 || rowForkFromCols[k] === 0) return true;
      }
      return false;
    }
    const ownerId = structuralColOwner[rIdx]?.get(col);
    if (!ownerId) return false;
    for (let k = rIdx + 1; k < rows.length; k++) {
      if (structuralColOwner[k]?.get(col) !== ownerId) break;
      if ((rowCols[k] === col && String(rows[k].branchId) === ownerId) || rowForkFromCols[k] === col) {
        return true;
      }
    }
    return false;
  };

  const findHostRowIdxAbove = (rIdx, col) => {
    if (col === 0) {
      for (let p = rIdx - 1; p >= 0; p--) {
        if (rowCols[p] === 0) return p;
      }
      return -1;
    }
    const ownerId = structuralColOwner[rIdx]?.get(col);
    if (!ownerId) return -1;
    for (let p = rIdx - 1; p >= 0; p--) {
      if (structuralColOwner[p]?.get(col) !== ownerId) break;
      if (rowCols[p] === col && String(rows[p].branchId) === ownerId) return p;
    }
    return -1;
  };

  const findResumeRowIdxBelow = (rIdx, col) => {
    if (col === 0) {
      for (let k = rIdx + 1; k < rows.length; k++) {
        if (rowCols[k] === 0) return k;
      }
      return rows.length;
    }
    const ownerId = structuralColOwner[rIdx]?.get(col);
    if (!ownerId) return rows.length;
    for (let k = rIdx + 1; k < rows.length; k++) {
      if (structuralColOwner[k]?.get(col) !== ownerId) return rows.length;
      if (rowCols[k] === col && String(rows[k].branchId) === ownerId) return k;
    }
    return rows.length;
  };

  const hasActiveForkInSpan = (startExclusiveIdx, endExclusiveIdx, col) => {
    for (let s = Math.max(0, startExclusiveIdx + 1); s < endExclusiveIdx; s++) {
      if (rowForkFromCols[s] === col && rowActive[s]) return true;
    }
    return false;
  };

  // Precompute whether an active upstream flow enters `rIdx` along its own column
  // (from an adjacent active row, non-forking continuation, or incoming active merge).
  const rowHasUpstreamActiveEntry = (rIdx) => {
    if (rIdx < 0 || rIdx >= rows.length) return false;
    const row = rows[rIdx];
    const d = rowCols[rIdx];
    const forkFromCol = rowForkFromCols[rIdx];
    if (forkFromCol !== null && forkFromCol !== undefined) return false;
    const prevRow = rIdx > 0 ? rows[rIdx - 1] : null;
    const sameColPrev = Boolean(
      prevRow &&
      rowCols[rIdx - 1] === d &&
      (d === 0 || prevRow.branchId === row.branchId)
    );
    if (sameColPrev && rIdx > 0 && rowActive[rIdx - 1]) return true;
    if (!sameColPrev && prevRow) {
      const hostAbove = findHostRowIdxAbove(rIdx, d);
      if (hostAbove !== -1 && rowActive[hostAbove]) return true;
    }
    const specs = incomingMergeSpecsByRow.get(rIdx) || [];
    return specs.some(s => rowActive[s.rowIdx]);
  };

  // A vertical continuation on `col` carries active flow past `checkAfterIdx`
  // when the host segment is active (continuing to `resumeIdx` or a fork) OR
  // when an active upstream flow entered a disabled host segment purely in
  // transit to an active fork strictly below `checkAfterIdx`.
  const isColContinuationFlowActive = (hostIdx, checkAfterIdx, resumeIdx, col) => {
    if (hostIdx === -1) return false;
    if (rowActive[hostIdx]) {
      const downstreamResumes = resumeIdx < rows.length && Boolean(rowActive[resumeIdx]);
      return downstreamResumes || hasActiveForkInSpan(checkAfterIdx, resumeIdx, col);
    }
    return rowHasUpstreamActiveEntry(hostIdx) && hasActiveForkInSpan(checkAfterIdx, resumeIdx, col);
  };

  // Resolve exact merge spans (`lastSegIdx` branch ending -> downstream `mergeReceiverIdx` node row)
  const incomingMergeSpecsByRow = new Map();
  const passThroughMergeColsByRow = new Map();
  const mergeStemByRow = new Map();
  const outgoingSiblingMergeByRow = new Set();

  branchesInOrder.forEach((meta) => {
    const rIdx = meta.lastSegIdx;
    if (rIdx === -1) return;
    const row = rows[rIdx];
    const d = rowCols[rIdx];
    if (d === 0 || row.kind !== 'segment' || !row.isBranch || !row.branch?.finished) return;
    if (hasRailBelow(rIdx, d)) return;

    const spanVis = pickSecondaryVis(rowActive[rIdx]);
    const mergeReceiverIdx = meta.mergeReceiverIdx;

    if (mergeReceiverIdx !== -1) {
      const receiverRow = rows[mergeReceiverIdx];
      const toDepth = rowCols[mergeReceiverIdx];
      const fromCx = getRailCenterX(d);
      const fromHalf = getRailBarWidth(d) / 2;
      const toCx = getRailCenterX(toDepth);
      const toHalf = getRailBarWidth(toDepth) / 2;
      const intoBottom = Boolean(meta.mergeIntoBottom);

      mergeStemByRow.set(rIdx, {
        bottomPx: (intoBottom || mergeReceiverIdx > rIdx + 1) ? 0 : 18,
        vis: spanVis
      });

      for (let m = rIdx + 1; m < mergeReceiverIdx; m++) {
        if (!passThroughMergeColsByRow.has(m)) passThroughMergeColsByRow.set(m, []);
        const existingCols = passThroughMergeColsByRow.get(m);
        const railBottomPx = (!intoBottom && m === mergeReceiverIdx - 1) ? 18 : 0;
        const already = existingCols.find(item => item.col === d);
        if (!already) {
          existingCols.push({
            col: d,
            widthPx: getRailBarWidth(d),
            leftPx: getRailCenterX(d) - getRailBarWidth(d) / 2,
            bottomPx: railBottomPx,
            color: spanVis.color,
            opacity: spanVis.opacity,
            zClass: spanVis.zClass
          });
        } else {
          if (railBottomPx === 0) already.bottomPx = 0;
          if (rowActive[rIdx]) {
            already.color = spanVis.color;
            already.opacity = spanVis.opacity;
            already.zClass = spanVis.zClass;
          }
        }
      }

      if (!incomingMergeSpecsByRow.has(mergeReceiverIdx)) {
        incomingMergeSpecsByRow.set(mergeReceiverIdx, []);
      }
      incomingMergeSpecsByRow.get(mergeReceiverIdx).push({
        rowIdx: rIdx,
        fromCol: d,
        toDepth,
        fromCx,
        fromHalf,
        toCx,
        toHalf,
        vis: spanVis,
        mergeIntoBottom: intoBottom
      });
    } else if (meta.stoppedBeforeSibling && rIdx + 1 < rows.length) {
      outgoingSiblingMergeByRow.add(rIdx);
    }
  });

  const getBottomEndYForRow = (rIdx) => {
    const row = rows[rIdx];
    const rowCol = rowCols[rIdx];
    const barRadius = getRailBarWidth(rowCol) / 2;
    const rowExpanded = row.kind === 'segment' && expandedStopKeys.value.has(row.rowKey);
    const h = Math.max(42, Number(rowHeights.value[row.rowKey]) || 42);
    if (rowExpanded) {
      const expandedBottomPx = Math.max(8, 19 - barRadius);
      return Math.max(28, h - (expandedBottomPx + barRadius));
    }
    return Math.max(34, h - 8);
  };

  const incomingMergeCurvesByRow = new Map();
  incomingMergeSpecsByRow.forEach((specs, targetIdx) => {
    const sorted = [...specs].sort((a, b) => Math.abs(b.fromCx - b.toCx) - Math.abs(a.fromCx - a.toCx));
    const topSpecs = sorted.filter(s => !s.mergeIntoBottom);
    const bottomSpecs = sorted.filter(s => s.mergeIntoBottom);

    const cascadeInnerBySpec = new Map();
    topSpecs.forEach((spec) => {
      const innerSpec = topSpecs.find(
        s => s.fromCol === spec.fromCol - 1 && s.toDepth === spec.toDepth
      );
      if (innerSpec) {
        cascadeInnerBySpec.set(spec, innerSpec);
        const aboveCols = passThroughMergeColsByRow.get(targetIdx - 1) || [];
        const entry = aboveCols.find(c => c.col === spec.fromCol);
        if (entry) entry.bottomPx = 28;
        if (spec.rowIdx === targetIdx - 1) {
          const stemEntry = mergeStemByRow.get(spec.rowIdx);
          if (stemEntry) stemEntry.bottomPx = 28;
        }
      }
    });

    const cascadeInnerSet = new Set(cascadeInnerBySpec.values());
    const nonCascade = topSpecs.filter(spec => !cascadeInnerBySpec.has(spec));
    const nonCascadeTotal = nonCascade.length;

    const curves = topSpecs.map((spec) => {
      const innerSpec = cascadeInnerBySpec.get(spec);
      if (innerSpec) {
        const geom = buildCascadeMergeGeometry(spec.fromCx, spec.fromHalf, innerSpec.fromCx, innerSpec.fromHalf, spec.toCx, spec.toHalf);
        return {
          svgWidth: Math.max(spec.fromCx, spec.toCx) + 12,
          svgHeight: 25,
          mergeIntoBottom: false,
          fromCol: spec.fromCol,
          path: geom.path,
          corePath: geom.corePath,
          color: spec.vis.color,
          opacity: spec.vis.opacity,
          zClass: spec.vis.zClass
        };
      }
      if (cascadeInnerSet.has(spec)) {
        const geom = buildStraightMergeGeometry(spec.fromCx, spec.fromHalf, -20, -18, spec.toCx, 21, 4);
        return {
          svgWidth: Math.max(spec.fromCx, spec.toCx) + 12,
          svgHeight: 25,
          mergeIntoBottom: false,
          fromCol: spec.fromCol,
          path: geom.path,
          corePath: geom.corePath,
          color: spec.vis.color,
          opacity: spec.vis.opacity,
          zClass: spec.vis.zClass
        };
      }
      const ncIdx = nonCascade.indexOf(spec);
      const rank = nonCascadeTotal - 1 - ncIdx;
      const frac = nonCascadeTotal > 1 ? rank / (nonCascadeTotal - 1) : 0.5;
      const laneYEnd = nonCascadeTotal > 1 ? Math.round(15 + frac * 6) : 21;
      const k1 = nonCascadeTotal > 1 ? 0.40 + frac * 0.16 : 0.48;
      const k2 = nonCascadeTotal > 1 ? 0.56 - frac * 0.14 : 0.48;
      const geom = buildMergeRibbonGeometry(spec.fromCx, spec.fromHalf, -18, spec.toCx, spec.toHalf, laneYEnd, k1, k2, 21);
      return {
        svgWidth: Math.max(spec.fromCx, spec.toCx) + 12,
        svgHeight: 25,
        mergeIntoBottom: false,
        fromCol: spec.fromCol,
        path: geom.path,
        corePath: geom.corePath,
        color: spec.vis.color,
        opacity: spec.vis.opacity,
        zClass: spec.vis.zClass
      };
    });

    if (bottomSpecs.length > 0) {
      const bottomEndY = getBottomEndYForRow(targetIdx);
      bottomSpecs.forEach((spec) => {
        const dCorner = Math.abs(spec.fromCx - spec.toCx) > 20 ? 8 : 6;
        const geom = buildStraightMergeGeometry(spec.fromCx, spec.fromHalf, -1, 0, spec.toCx, bottomEndY, dCorner);
        curves.push({
          svgWidth: Math.max(spec.fromCx, spec.toCx) + 12,
          svgHeight: bottomEndY + Math.ceil(spec.fromHalf) + 4,
          mergeIntoBottom: true,
          fromCol: spec.fromCol,
          path: geom.path,
          corePath: geom.corePath,
          color: spec.vis.color,
          opacity: spec.vis.opacity,
          zClass: spec.vis.zClass
        });
      });
    }

    incomingMergeCurvesByRow.set(targetIdx, curves);
  });

  return rows.map((row, rIdx) => {
    const d = rowCols[rIdx];
    const forkFromCol = rowForkFromCols[rIdx];
    const prevRow = rIdx > 0 ? rows[rIdx - 1] : null;
    const cx = getRailCenterX(d);
    const barWidth = getRailBarWidth(d);
    const barRadius = barWidth / 2;
    const barLeft = cx - barWidth / 2;
    const dotTopAnchor = d === 0 ? 15 : 16;

    const passThroughCols = [];
    for (let a = 0; a < d; a++) {
      if (hasRailBelow(rIdx, a)) {
        const ancWidth = getRailBarWidth(a);
        const hostIdx = findHostRowIdxAbove(rIdx, a);
        const resumeIdx = findResumeRowIdxBelow(rIdx, a);
        const ancActive = isColContinuationFlowActive(hostIdx, rIdx, resumeIdx, a);
        const ancVis = pickSecondaryVis(ancActive);
        passThroughCols.push({
          col: a,
          widthPx: ancWidth,
          leftPx: getRailCenterX(a) - ancWidth / 2,
          color: ancVis.color,
          opacity: ancVis.opacity,
          zClass: ancVis.zClass
        });
      }
    }
    const passThroughMergeCols = (passThroughMergeColsByRow.get(rIdx) || []).filter(
      mRail => !passThroughCols.some(p => p.col === mRail.col)
    );

    const forkVis = pickPrimaryVis(rowActive[rIdx]);
    const forkCurve = forkFromCol !== null && forkFromCol !== undefined
      ? (() => {
          const parentCol = forkFromCol;
          const parentCx = getRailCenterX(parentCol);
          const parentHalf = getRailBarWidth(parentCol) / 2;
          const childHalf = barWidth / 2;
          const directlyBelowParent = Boolean(
            prevRow &&
            prevRow.kind === 'segment' &&
            rowCols[rIdx - 1] === forkFromCol
          );
          const path = directlyBelowParent
            ? `M ${parentCx + parentHalf} -19 L ${parentCx + parentHalf} -18 C ${parentCx + parentHalf} -5, ${cx + childHalf} -2, ${cx + childHalf} 21 L ${cx - childHalf} 21 C ${cx - childHalf} 2, ${parentCx - parentHalf} 0, ${parentCx - parentHalf} -18 L ${parentCx - parentHalf} -19 Z`
            : `M ${parentCx + parentHalf} -1 L ${parentCx + parentHalf} 0 C ${parentCx + parentHalf} 3, ${cx + childHalf} 6, ${cx + childHalf} 21 L ${cx - childHalf} 21 C ${cx - childHalf} 11, ${parentCx - parentHalf} 9, ${parentCx - parentHalf} 0 L ${parentCx - parentHalf} -1 Z`;
          const corePath = directlyBelowParent
            ? `M ${parentCx} -19 L ${parentCx} -18 C ${parentCx} -2.5, ${cx} 0, ${cx} 21`
            : `M ${parentCx} -1 L ${parentCx} 0 C ${parentCx} 6, ${cx} 8.5, ${cx} 21`;
          return {
            svgWidth: cx + 12,
            directlyBelowParent,
            path,
            corePath,
            color: forkVis.color,
            opacity: forkVis.opacity,
            zClass: forkVis.zClass
          };
        })()
      : null;

    const sameColPrev = Boolean(
      prevRow &&
      rowCols[rIdx - 1] === d &&
      (d === 0 || prevRow.branchId === row.branchId)
    );
    const hostAboveIdx = (!forkCurve && !sameColPrev && prevRow) ? findHostRowIdxAbove(rIdx, d) : -1;
    const continuesFromAboveRail = Boolean(hostAboveIdx !== -1);
    const continuesFromAboveVis = pickSecondaryVis(
      continuesFromAboveRail && isColContinuationFlowActive(hostAboveIdx, Math.max(hostAboveIdx, rIdx - 1), rIdx, d)
    );

    const nextRow = rIdx < rows.length - 1 ? rows[rIdx + 1] : null;
    const sameColNext = Boolean(
      nextRow &&
      rowCols[rIdx + 1] === d &&
      (d === 0 || nextRow.branchId === row.branchId)
    );
    const hasOwnContinuationBelow = hasRailBelow(rIdx, d);
    const continuesBelowRail = Boolean(!sameColNext && hasOwnContinuationBelow);
    const resumeBelowIdx = continuesBelowRail ? findResumeRowIdxBelow(rIdx, d) : rows.length;
    const forksBelow = Boolean(
      !sameColNext &&
      nextRow &&
      rowForkFromCols[rIdx + 1] === d &&
      row.kind === 'segment'
    );
    const siblingForkCheckStart = forksBelow ? rIdx + 1 : rIdx;
    const continuesBelowVis = pickSecondaryVis(
      continuesBelowRail && isColContinuationFlowActive(rIdx, siblingForkCheckStart, resumeBelowIdx, d)
    );
    const topPx = (sameColPrev && !forkCurve) ? 0 : dotTopAnchor;

    const incomingMergeCurves = incomingMergeCurvesByRow.get(rIdx) || [];
    const hasBottomEndMerge = incomingMergeCurves.some(c => c.mergeIntoBottom);

    const mergeTargetCol = outgoingSiblingMergeByRow.has(rIdx) && row.branch?.parentBranchId
      ? (branchColById.get(String(row.branch.parentBranchId)) ?? 0)
      : (outgoingSiblingMergeByRow.has(rIdx) ? 0 : null);
    const outgoingMergeVis = pickSecondaryVis(rowActive[rIdx]);
    const outgoingMergeCurve = (mergeTargetCol !== null && nextRow)
      ? (() => {
          const h = Math.max(42, Number(rowHeights.value[row.rowKey]) || 42);
          const yStart = Math.max(21, h - 18);
          const yEnd = h - 1;
          const targetCx = getRailCenterX(mergeTargetCol);
          const targetHalf = getRailBarWidth(mergeTargetCol) / 2;
          const geom = buildMergeRibbonGeometry(cx, barWidth / 2, yStart, targetCx, targetHalf, yEnd);
          return {
            svgWidth: Math.max(cx, targetCx) + 12,
            svgHeight: yEnd + 2,
            path: geom.path,
            corePath: geom.corePath,
            color: outgoingMergeVis.color,
            opacity: outgoingMergeVis.opacity,
            zClass: outgoingMergeVis.zClass
          };
        })()
      : null;

    const rowExpanded = row.kind === 'segment' && expandedStopKeys.value.has(row.rowKey);
    const mergeStemEntry = mergeStemByRow.get(rIdx);
    const hasPaleMergeStem = Boolean(mergeStemEntry || outgoingMergeCurve);
    const paleMergeStemBottomPx = mergeStemEntry ? mergeStemEntry.bottomPx : 18;
    const paleMergeStemVis = mergeStemEntry ? mergeStemEntry.vis : outgoingMergeVis;

    const hasUpstreamEntryIntoRow = Boolean(
      (sameColPrev && rIdx > 0 && rowActive[rIdx - 1])
      || (continuesFromAboveRail && isColContinuationFlowActive(hostAboveIdx, Math.max(hostAboveIdx, rIdx - 1), rIdx, d))
      || incomingMergeCurves.some(c => c.color === activeVis.color)
    );
    const hasForkTransitBelow = (forksBelow && Boolean(nextRow && rowActive[rIdx + 1]))
      || (continuesBelowRail && hasActiveForkInSpan(siblingForkCheckStart, resumeBelowIdx, d));
    const selfStripeActive = rowActive[rIdx]
      || (hasUpstreamEntryIntoRow && hasForkTransitBelow);
    const activeStripeVis = pickPrimaryVis(selfStripeActive);

    let bottomPx = null;
    let heightPx = null;
    let roundBottom = false;
    if (sameColNext) {
      bottomPx = 0;
    } else if (forksBelow) {
      bottomPx = 18;
      roundBottom = false;
    } else if (rowExpanded) {
      bottomPx = Math.max(8, 19 - barRadius);
      roundBottom = true;
    } else if (hasBottomEndMerge) {
      const bottomEndY = getBottomEndYForRow(rIdx);
      heightPx = Math.max(barWidth, bottomEndY + barRadius - topPx);
      roundBottom = true;
    } else {
      heightPx = Math.max(barWidth, 21 + barRadius - topPx);
      roundBottom = true;
    }

    const maxRailCol = Math.max(
      d,
      ...passThroughCols.map(item => item.col),
      ...passThroughMergeCols.map(item => item.col),
      ...incomingMergeCurves.filter(c => c.mergeIntoBottom).map(c => c.fromCol)
    );
    const dimmedContent = isPreviewMode && !rowActive[rIdx];
    const dimmedDotBorder = dimmedContent && !selfStripeActive;

    return {
      depth: d,
      cx,
      barWidth,
      barLeft,
      barRadius,
      topPx,
      bottomPx,
      heightPx,
      roundTop: topPx > 0,
      roundBottom,
      continuesFromAboveRail,
      continuesFromAboveVis,
      continuesBelowRail,
      continuesBelowVis,
      hasPaleMergeStem,
      paleMergeStemBottomPx,
      paleMergeStemVis,
      activeStripeColor: activeStripeVis.color,
      activeStripeOpacity: activeStripeVis.opacity,
      activeStripeZClass: activeStripeVis.zClass,
      dimmedContent,
      dimmedDotBorder,
      guideLeftPx: barLeft,
      terminusDotLeftPx: cx - 6,
      controlDotLeftPx: cx - 3.5,
      passThroughCols,
      passThroughMergeCols,
      forkCurve,
      incomingMergeCurves,
      outgoingMergeCurve,
      contentPaddingLeftPx: getRowContentPaddingLeft(maxRailCol)
    };
  });
});

watch(renderedRows, () => {
  nextTick(measureAllSpineHeights);
});

function toggleStopsRow(key) {
  const next = new Set(expandedStopKeys.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  expandedStopKeys.value = next;
  nextTick(measureAllSpineHeights);
}

function toggleEditRow(key) {
  editingRowKey.value = editingRowKey.value === key ? null : key;
  nextTick(measureAllSpineHeights);
}

/**
 * Emits a terminus stop assignment or creation event while keeping the open
 * `terminus_rest` edit drawer anchored if `renameNodeIdGraph` changes node IDs.
 */
function updateTerminusNodeStop(row, eventName, value) {
  const restBefore = renderedRows.value.filter(r => r.kind === 'terminus_rest');
  const ordinal = restBefore.findIndex(r => r.rowKey === row.rowKey);
  emit(eventName, row.node.id, value);
  const restAfter = renderedRows.value.filter(r => r.kind === 'terminus_rest');
  if (ordinal >= 0 && restAfter[ordinal]) {
    editingRowKey.value = restAfter[ordinal].rowKey;
  }
  nextTick(measureAllSpineHeights);
}

function toggleStopEditor(stopId) {
  const idStr = String(stopId);
  activeStopEditorId.value = activeStopEditorId.value === idStr ? null : idStr;
  nextTick(measureAllSpineHeights);
}

function getMergedSlicesForCol(colIdx, tab = activeTableTab.value) {
  if (!props.isSeparateSchedules) {
    return props.routePeriods[colIdx] ? [{ idx: colIdx, p: props.routePeriods[colIdx] }] : [];
  }
  const key = tab === 'intervals' ? '__intervalIdx' : '__travelIdx';
  return props.routePeriods
    .map((p, idx) => ({ idx, p }))
    .filter(item => item.p[key] === colIdx);
}

function isColumnActive(colIdx, tab = activeTableTab.value) {
  if (!props.isSeparateSchedules) return colIdx === props.selectedPeriodIdx;
  const activeUnified = props.routePeriods[props.selectedPeriodIdx];
  if (!activeUnified) return false;
  return tab === 'intervals'
    ? activeUnified.__intervalIdx === colIdx
    : activeUnified.__travelIdx === colIdx;
}

function focusColumnPeriod(colIdx) {
  if (!props.isSeparateSchedules) {
    emit('select-period', colIdx);
    return;
  }
  const slices = getMergedSlicesForCol(colIdx);
  if (slices.length > 0) {
    emit('select-period', slices[0].idx);
  }
}

function columnHasError(colIdx) {
  const slices = getMergedSlicesForCol(colIdx);
  return slices.some(({ idx }) => periodHasLoopError(idx));
}

function periodHasLoopError(unifiedIdx) {
  const a = props.periodChainAnalyses?.[unifiedIdx];
  return a ? !a.hasSingleLoop : false;
}

function getColStartStr(col) {
  return String(col?.period || '06:00 - 09:00').split('-')[0].trim();
}

function getColEndStr(col) {
  return String(col?.period || '06:00 - 09:00').split('-')[1]?.trim() || '09:00';
}

function formatCompactRange(periodStr) {
  const s = getColStartStr({ period: periodStr }).replace(/^0(\d:)/, '$1');
  const e = getColEndStr({ period: periodStr }).replace(/^0(\d:)/, '$1');
  return `${s}–${e}`;
}

function onColBoundaryChange(colIdx, edge, rawTime, inputEl) {
  if (!rawTime || !rawTime.includes(':')) return;
  const [h, m] = rawTime.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return;
  emit('update-schedule-boundary', currentScheduleKind.value, colIdx, edge, h * 60 + m, inputEl);
}

function areColsIdentical(colIdx) {
  const cols = activeColumns.value;
  if (colIdx < 0 || colIdx >= cols.length - 1) return false;
  return activeTableTab.value === 'intervals'
    ? areIntervalPeriodsEqual(cols[colIdx], cols[colIdx + 1])
    : areTravelPeriodsEqual(cols[colIdx], cols[colIdx + 1]);
}

const hasIdenticalAdjacentCols = computed(() => {
  const len = activeColumns.value.length;
  for (let i = 0; i < len - 1; i++) {
    if (areColsIdentical(i)) return true;
  }
  return false;
});

function openPeriodEditor(colIdx, evt) {
  focusColumnPeriod(colIdx);
  if (editingPeriodCol.value === colIdx) {
    editingPeriodCol.value = null;
    return;
  }
  const pillEl = evt?.currentTarget?.closest?.('[data-period-pill]') || evt?.currentTarget;
  if (pillEl && typeof pillEl.getBoundingClientRect === 'function') {
    const rect = pillEl.getBoundingClientRect();
    const popW = 248;
    const maxLeft = typeof window !== 'undefined' ? Math.max(12, window.innerWidth - popW - 12) : rect.left;
    periodEditorAnchor.value = {
      left: Math.min(maxLeft, Math.max(12, rect.left)),
      top: rect.bottom + 6
    };
  }
  editingPeriodCol.value = colIdx;
}

function isRowDisabledInIntervalCol(row, colIdx) {
  const slices = getMergedSlicesForCol(colIdx, 'intervals');
  if (slices.length === 0) return false;
  const analysis = props.periodChainAnalyses?.[slices[0].idx];
  const ids = row.toggleSubIds?.length ? row.toggleSubIds : [String(row.toggleId)];
  return ids.every(id => analysis?.disabledSubSegIds?.has(id)) || false;
}

function isRowDisabledInTravelCol(row, colIdx) {
  const slices = getMergedSlicesForCol(colIdx, 'travel');
  if (slices.length === 0) return false;
  const ids = row.toggleSubIds?.length ? row.toggleSubIds : [String(row.toggleId)];
  return slices.every(({ idx }) => {
    const a = props.periodChainAnalyses?.[idx];
    return ids.every(id => a?.disabledSubSegIds?.has(id));
  });
}

function isNodeDisabledInTravelCol(nodeId, colIdx) {
  const slices = getMergedSlicesForCol(colIdx, 'travel');
  if (slices.length === 0) return false;
  return slices.every(({ idx }) => {
    const a = props.periodChainAnalyses?.[idx];
    return a?.disabledNodeIds?.has(String(nodeId));
  });
}

/**
 * Checks whether depot release (zero-run) is enabled on `nodeId` for a unified period index.
 */
function isNodeDepotAllowedInPeriodIdx(nodeId, periodIdx) {
  if (nodeId === null || nodeId === undefined) return false;
  const analysis = props.periodChainAnalyses?.[periodIdx];
  if (analysis?.disabledNodeIds?.has(String(nodeId))) return false;
  const p = props.routePeriods?.[periodIdx];
  if (p && Array.isArray(p.allowedDepotNodeIds)) {
    return p.allowedDepotNodeIds.some(id => String(id) === String(nodeId));
  }
  const gNode = props.routeGraph?.nodes?.[nodeId];
  const realStop = gNode?.realId
    ? props.availableStops?.find(s => String(s.id) === String(gNode.realId))
    : null;
  return Boolean(gNode?.isDepot || realStop?.type === 'depo');
}

/**
 * Returns depot release status (`'on' | 'partial' | 'off'`) for a terminus inside a travel column.
 */
function getDepotStateInTravelCol(nodeId, colIdx) {
  const slices = getMergedSlicesForCol(colIdx, 'travel');
  const activeSlices = slices.filter(({ idx }) => {
    const a = props.periodChainAnalyses?.[idx];
    return !a?.disabledNodeIds?.has(String(nodeId));
  });
  if (activeSlices.length === 0) {
    const tp = props.travelPeriods?.[colIdx];
    if (tp && Array.isArray(tp.allowedDepotNodeIds)) {
      return tp.allowedDepotNodeIds.some(id => String(id) === String(nodeId)) ? 'on' : 'off';
    }
    return isNodeDepotAllowedInPeriodIdx(nodeId, props.selectedPeriodIdx) ? 'on' : 'off';
  }
  const allowedCount = activeSlices.filter(({ idx }) => isNodeDepotAllowedInPeriodIdx(nodeId, idx)).length;
  if (allowedCount === 0) return 'off';
  if (allowedCount === activeSlices.length) return 'on';
  return 'partial';
}

/**
 * Builds the hover tooltip for the per-column depot release indicator/button.
 */
function getDepotCellTitle(nodeId, colIdx, isEditable) {
  const state = getDepotStateInTravelCol(nodeId, colIdx);
  if (state === 'on') {
    return isEditable ? 'Випуск дозволено (клік — вимкнути у проміжку)' : 'Випуск (нульовий рейс) дозволено';
  }
  if (state === 'partial') {
    return isEditable ? 'Випуск дозволено в частині підпроміжків (клік — дозволити для всього проміжку)' : 'Випуск дозволено частково';
  }
  return isEditable ? 'Випуск вимкнено (клік — дозволити у проміжку)' : 'Випуск вимкнено';
}

function getSegIntervalForCol(segId, colIdx) {
  if (props.isSeparateSchedules) {
    const ip = props.intervalPeriods[colIdx];
    const segD = ip?.segmentsIntervalData?.[segId];
    const gSeg = props.routeGraph?.segments?.[segId];
    return {
      interval: segD?.interval ?? ip?.interval ?? gSeg?.interval ?? '15',
      intervalMax: segD?.intervalMax ?? ip?.intervalMax ?? gSeg?.intervalMax ?? '20'
    };
  }
  const rp = props.routePeriods[colIdx];
  const segD = rp?.segmentsData?.[segId];
  const gSeg = props.routeGraph?.segments?.[segId];
  return {
    interval: segD?.interval ?? (colIdx === props.selectedPeriodIdx ? gSeg?.interval : rp?.interval) ?? '15',
    intervalMax: segD?.intervalMax ?? (colIdx === props.selectedPeriodIdx ? gSeg?.intervalMax : rp?.intervalMax) ?? '20'
  };
}

function getSegTravelForCol(segId, colIdx) {
  if (props.isSeparateSchedules) {
    const tp = props.travelPeriods[colIdx];
    const segD = tp?.segmentsTravelData?.[segId];
    const gSeg = props.routeGraph?.segments?.[segId];
    return Number(segD?.travelTime ?? gSeg?.travelTime ?? 5);
  }
  const rp = props.routePeriods[colIdx];
  const segD = rp?.segmentsData?.[segId];
  const gSeg = props.routeGraph?.segments?.[segId];
  return Number(segD?.travelTime ?? gSeg?.travelTime ?? 5);
}

function getNodeWaitForTravelCol(node, colIdx) {
  const nId = String(node.id);
  if (props.isSeparateSchedules) {
    const tp = props.travelPeriods[colIdx];
    const w = tp?.nodeWaits?.[nId];
    if (w) return { waitMin: Number(w.waitMin ?? 5), waitMax: Number(w.waitMax ?? 9) };
  } else {
    const rp = props.routePeriods[colIdx];
    const w = rp?.nodeWaits?.[nId];
    if (w) return { waitMin: Number(w.waitMin ?? 5), waitMax: Number(w.waitMax ?? 9) };
  }
  const gNode = props.routeGraph?.nodes?.[node.id] || node;
  return {
    waitMin: Number(gNode.waitMin ?? 5),
    waitMax: Number(gNode.waitMax ?? 9)
  };
}

function getTotalTurnaroundDisplayForTravelCol(colIdx) {
  const slices = getMergedSlicesForCol(colIdx, 'travel');
  if (slices.length === 0) {
    const tp = props.travelPeriods[colIdx];
    const a = tp ? analyzeGraphForPeriod(props.routeGraph, { segmentsTravelData: tp.segmentsTravelData, nodeWaits: tp.nodeWaits, disabledIds: [] }) : null;
    return a ? `${a.dynamicTotalTime} хв` : '—';
  }
  const times = [];
  slices.forEach(({ idx }) => {
    const a = props.periodChainAnalyses?.[idx];
    const t = a?.dynamicTotalTime;
    if (t !== undefined && t !== null && !times.includes(t)) times.push(t);
  });
  if (times.length === 0) return '0 хв';
  if (times.length === 1) return `${times[0]} хв`;
  return `${times.join(' / ')} хв`;
}

function formatIntervalDoc({ interval, intervalMax }) {
  const a = String(interval || '').trim();
  const b = String(intervalMax || '').trim();
  if (!a && !b) return '—';
  if (!b || a === b) return a;
  return `${a}-${b}`;
}

function formatRestDoc({ waitMin, waitMax }) {
  if (waitMin === waitMax) return String(waitMin);
  return `${waitMin} (${waitMin}÷${waitMax})`;
}

function getRowSeverityDotClass(row) {
  const sev = props.validationIssues?.segmentIssues?.[String(row.segId)];
  if (sev === 'red') return 'bg-red-500';
  if ((row.stops || []).some(st => props.validationIssues?.stopIssues?.[String(st.id)] === 'grey')) return 'bg-violet-500';
  if (sev === 'yellow' || (row.stops || []).some(st => props.validationIssues?.stopIssues?.[String(st.id)] === 'yellow')) return 'bg-amber-400';
  return null;
}

function getMatrixCellBorderClass(
  rIdx,
  colIdx,
  isTail = false,
  totalRowsCount = renderedRows.value.length,
  totalColsCount = activeColumns.value.length,
  isBackground = false,
  hasTail = true
) {
  const lastC = totalColsCount - 1;
  const lastR = totalRowsCount - 1;
  const classes = [];
  const tlCorner = isBackground ? 'rounded-tl-[22px]' : 'rounded-tl-[16px]';
  const topOuter = isBackground ? 'border-t border-t-[#BDBDBD] group-hover/backcard:border-t-gray-400' : 'border-t border-t-[#BDBDBD]';
  const bottomOuter = isBackground ? 'border-b border-b-[#BDBDBD] group-hover/backcard:border-b-gray-400' : 'border-b border-b-[#BDBDBD]';
  const leftOuter = isBackground ? 'border-l border-l-[#BDBDBD] group-hover/backcard:border-l-gray-400' : 'border-l border-l-[#BDBDBD]';
  const rightOuter = isBackground ? 'border-r border-r-[#BDBDBD] group-hover/backcard:border-r-gray-400' : 'border-r border-r-[#BDBDBD]';
  const seamB = isBackground ? 'border-b border-b-[#E5E7EB]' : 'border-b border-b-[#C6C6C6]';
  const seamL = isBackground ? 'border-l border-l-[#E5E7EB]' : 'border-l border-l-[#C6C6C6]';

  if (isTail) {
    if (totalRowsCount === 0) classes.push(topOuter);
    classes.push(bottomOuter);
    if (totalRowsCount === 0 && colIdx === 0) classes.push(tlCorner);
    if (totalRowsCount === 0 && colIdx === lastC) classes.push('rounded-tr-[16px]');
    if (colIdx === 0) classes.push('rounded-bl-[16px]', leftOuter);
    else classes.push(seamL);
    if (colIdx === lastC) classes.push('rounded-br-[16px]', rightOuter);
    return classes.join(' ');
  }
  classes.push(rIdx === 0 ? topOuter : '');
  classes.push(!hasTail && rIdx === lastR ? bottomOuter : seamB);
  classes.push(colIdx === 0 ? leftOuter : seamL);
  if (colIdx === lastC) classes.push(rightOuter);
  if (rIdx === 0 && colIdx === 0) classes.push(tlCorner);
  if (rIdx === 0 && colIdx === lastC) classes.push('rounded-tr-[16px]');
  if (!hasTail && rIdx === lastR && colIdx === 0) classes.push('rounded-bl-[16px]');
  if (!hasTail && rIdx === lastR && colIdx === lastC) classes.push('rounded-br-[16px]');
  return classes.join(' ');
}

function getMatrixCellBgClass(row, colIdx, tab = activeTableTab.value) {
  const isForegroundHovered = tab === activeTableTab.value && hoveredPeriodCol.value === colIdx;
  if (row.kind === 'segment') {
    const isOff = tab === 'intervals'
      ? isRowDisabledInIntervalCol(row, colIdx)
      : isRowDisabledInTravelCol(row, colIdx);
    if (isOff) return isForegroundHovered ? 'bg-[#F3F4F6]' : 'bg-[#F9FAFB]';
  }
  if (row.kind === 'terminus_rest' && isNodeDisabledInTravelCol(row.node.id, colIdx)) {
    return isForegroundHovered ? 'bg-[#F3F4F6]' : 'bg-[#F9FAFB]';
  }
  if (isForegroundHovered) return 'bg-emerald-50/40';
  return isColumnActive(colIdx, tab) ? 'bg-[#FAFBFD]' : 'bg-white';
}

function getRowEndpointNodes(row) {
  const list = [];
  const seen = new Set();
  [row.fromNodeId, row.toNodeId].forEach(id => {
    if (!id || seen.has(String(id))) return;
    const n = nodeById.value.get(String(id));
    if (n && !n.isVirtual) {
      seen.add(String(id));
      list.push(n);
    }
  });
  return list;
}

function isStructuralNode(n) {
  if (!n) return false;
  const gN = props.routeGraph?.nodes?.[n.id] || n;
  if (gN.isBranchNode) return false;
  if (gN.side === 'top' || gN.side === 'bottom') return true;
  if (!gN.side && (String(gN.id) === String(props.routeGraph?.startNodeId) || gN.isTerminus)) return true;
  return false;
}

function canToggleTerminus(n) {
  return Boolean(n);
}

function isNodeDeletable(n) {
  if (!n) return false;
  const gN = props.routeGraph?.nodes?.[n.id];
  if (!gN) return false;
  if (gN.isBranchNode) return true;
  return !isStructuralNode(gN);
}
</script>

<style scoped>
.time-deck-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.time-deck-scroll::-webkit-scrollbar {
  display: none;
}
.deck-edge-fade-left {
  background: linear-gradient(
    to right,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(255, 255, 255, 0.5) 45%,
    rgba(255, 255, 255, 0) 100%
  );
}
.deck-edge-blur-left {
  backdrop-filter: blur(1.5px);
  -webkit-backdrop-filter: blur(1.5px);
  transform: translateZ(0);
  will-change: transform;
  mask-image: linear-gradient(to right, #000000 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%);
  -webkit-mask-image: linear-gradient(to right, #000000 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%);
}
.deck-edge-fade-right {
  background: linear-gradient(
    to left,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(255, 255, 255, 0.48) 45%,
    rgba(255, 255, 255, 0) 100%
  );
}
.deck-edge-blur-right {
  backdrop-filter: blur(1.5px);
  -webkit-backdrop-filter: blur(1.5px);
  transform: translateZ(0);
  will-change: transform;
  mask-image: linear-gradient(to left, #000000 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%);
  -webkit-mask-image: linear-gradient(to left, #000000 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%);
}
.deck-edge-fade-top {
  background: linear-gradient(
    to bottom,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(255, 255, 255, 0.48) 45%,
    rgba(255, 255, 255, 0) 100%
  );
}
.deck-edge-blur-top {
  backdrop-filter: blur(1.5px);
  -webkit-backdrop-filter: blur(1.5px);
  transform: translateZ(0);
  will-change: transform;
  mask-image: linear-gradient(to bottom, #000000 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%);
  -webkit-mask-image: linear-gradient(to bottom, #000000 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%);
}
.table-body-y-scroll {
  overscroll-behavior: contain;
}
.table-body-y-scroll::-webkit-scrollbar {
  width: 6px;
}
.table-body-y-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.table-body-y-scroll::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 9999px;
}
.table-body-y-scroll::-webkit-scrollbar-thumb:hover {
  background: #9ca3af;
}

@keyframes deckCardDeal {
  0% {
    transform: translate(-6px, -6px) scale(0.99);
    box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
  }
  42% {
    transform: translate(6px, 3px) scale(1.005);
    box-shadow: 0 14px 32px rgba(15, 23, 42, 0.12);
  }
  100% {
    transform: translate(0, 0) scale(1);
    box-shadow: 0 0 0 rgba(15, 23, 42, 0);
  }
}
.deck-card-deal {
  animation: deckCardDeal 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes deckCardDiscard {
  0% {
    transform: translate(0, 0) scale(1);
    opacity: 1;
  }
  45% {
    transform: translate(-7px, -2px) scale(0.992);
    opacity: 0.92;
  }
  100% {
    transform: translate(-6px, -6px) scale(0.996);
    opacity: 0;
  }
}
.deck-card-discard {
  animation: deckCardDiscard 310ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes deckBackSettle {
  0%, 35% {
    opacity: 0;
    transform: translate(4px, 4px) scale(0.995);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) scale(1);
  }
}
.deck-back-settle {
  animation: deckBackSettle 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes deckPillsShuffle {
  0% {
    opacity: 0.72;
    transform: translate(-6px, -3px);
  }
  45% {
    opacity: 0.95;
    transform: translate(6px, 2px);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0);
  }
}
.deck-pills-shuffle {
  animation: deckPillsShuffle 290ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes deckMiniDeal {
  0% {
    transform: translate(-3.5px, -3.5px) scale(0.97);
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
  }
  45% {
    transform: translate(5px, 2px) scale(1.03);
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.14);
  }
  100% {
    transform: translate(0, 0) scale(1);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
  }
}
.deck-mini-deal {
  animation: deckMiniDeal 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes deckMiniDiscard {
  0% {
    transform: translate(0, 0) scale(1);
    opacity: 1;
  }
  45% {
    transform: translate(-5px, -1px) scale(0.97);
    opacity: 0.9;
  }
  100% {
    transform: translate(-3.5px, -3.5px) scale(0.985);
    opacity: 0;
  }
}
.deck-mini-discard {
  animation: deckMiniDiscard 310ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes deckMiniBackSettle {
  0%, 35% {
    opacity: 0;
    transform: translate(3px, 3px) scale(0.98);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) scale(1);
  }
}
.deck-mini-back-settle {
  animation: deckMiniBackSettle 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes rowRevealIn {
  0% {
    opacity: 0;
    transform: translateY(-4px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
.row-reveal {
  animation: rowRevealIn 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.deck-chip-enter-active,
.deck-chip-leave-active {
  transition: opacity 130ms ease-out, transform 130ms cubic-bezier(0.22, 1, 0.36, 1);
}
.deck-chip-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.deck-chip-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.fade-scale-enter-active,
.fade-scale-leave-active {
  transition: opacity 130ms ease-out, transform 130ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fade-scale-enter-from,
.fade-scale-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

.popover-fade-enter-active,
.popover-fade-leave-active {
  transition: opacity 150ms ease-out;
}
.popover-fade-enter-active .popover-card,
.popover-fade-leave-active .popover-card {
  transition: opacity 160ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
.popover-fade-enter-from,
.popover-fade-leave-to {
  opacity: 0;
}
.popover-fade-enter-from .popover-card {
  opacity: 0;
  transform: translateY(-5px) scale(0.95);
}
.popover-fade-leave-to .popover-card {
  opacity: 0;
  transform: translateY(-3px) scale(0.97);
}
.backcard-ghost-data {
  color: rgba(156, 163, 175, 0.45);
  filter: blur(2.2px);
  transition: color 160ms ease, filter 160ms ease;
}
.backcard-shell:hover .backcard-ghost-data {
  color: rgba(156, 163, 175, 0.68);
  filter: blur(1.4px);
}

.tree-rails-fade-enter-active,
.tree-rails-fade-leave-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tree-rails-fade-enter-from,
.tree-rails-fade-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}
</style>
