<template>
  <div class="w-full h-full bg-white select-none overflow-y-auto overflow-x-hidden"
       :class="isViewMode ? 'flex flex-col' : ''">

    <!-- ════════════════════════════════════════
         VIEW MODE HEADER (Modal Only)
    ════════════════════════════════════════ -->
    <div v-if="isViewMode"
         class="px-6 py-3 border-b border-gray-200 flex items-center justify-between gap-4 shrink-0 bg-white sticky top-0 z-30">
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
          <p class="text-[11px] text-gray-500 truncate">{{ routeSummaryLabel }}</p>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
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
         MAIN TWO-ZONE WORKSPACE (Fixed Left Spine + Scrollable Right Time Deck)
    ════════════════════════════════════════ -->
    <div class="flex items-start pb-14 w-full"
         :class="isViewMode ? 'px-6 pt-4 flex-1' : 'pl-[24px] pr-6 pt-[16px]'">

      <!-- ══════════════════════════════════════
           ZONE 1: FIXED LEFT PANE (Gutter + Route Spine Card + Bridge + Deck Switcher)
      ═══════════════════════════════════════ -->
      <div class="shrink-0 flex flex-col w-[330px]">

        <!-- Top Left Spacer + Deck Switcher Pill (`[Час]` / `[Інтервали]` + arrow) -->
        <div class="flex items-end justify-end pr-[3px] pb-[6px] relative z-20"
             :class="isViewMode ? 'h-[64px]' : 'h-[96px]'">
          <button type="button"
                  @click="toggleTableDeck"
                  class="group relative flex items-end justify-end cursor-pointer"
                  :title="activeTableTab === 'intervals' ? 'Перемкнути на «Час проходження»' : 'Перемкнути на «Інтервали»'">
            <span class="absolute right-[16px] bottom-[10px] h-[21px] px-2 rounded-[9px] border border-[#BDBDBD] bg-white text-[10.5px] font-medium text-gray-900 flex items-center justify-center group-hover:border-gray-500 transition whitespace-nowrap shadow-2xs">
              {{ activeTableTab === 'intervals' ? 'Час' : 'Інтервали' }}
            </span>
            <svg width="14" height="14" viewBox="269 106 13 13" fill="none" class="shrink-0 transition-transform duration-200 group-hover:translate-y-[1px]">
              <path d="M273.526 106C270.793 106 269 107.784 269 110.808L269 112.449C269 112.903 269.341 113.215 269.757 113.215C270.173 113.215 270.513 112.903 270.513 112.449L270.513 110.862C270.513 108.692 271.809 107.492 273.581 107.492C275.353 107.492 276.594 108.692 276.594 110.862L276.594 115.155L276.662 116.721L275.66 115.535L273.97 113.812C273.833 113.677 273.67 113.595 273.445 113.595C273.015 113.595 272.708 113.887 272.708 114.334C272.708 114.517 272.797 114.728 272.94 114.877L276.792 118.763C276.942 118.919 277.146 119 277.351 119C277.562 119 277.767 118.919 277.917 118.763L281.768 114.877C281.911 114.728 282 114.517 282 114.334C282 113.887 281.693 113.595 281.264 113.595C281.039 113.595 280.868 113.677 280.739 113.812L279.048 115.535L278.039 116.721L278.114 115.155L278.114 110.896C278.114 107.824 276.24 106 273.526 106Z" fill="#9F9F9F"/>
            </svg>
          </button>
        </div>

        <!-- Spine Rows (Gutter 22px + Spine Card 278px + Bridge 30px) -->
        <div v-for="(row, rIdx) in renderedRows" :key="'sp-' + row.rowKey"
             :ref="el => setSpineRowRef(row.rowKey, el)"
             class="flex items-stretch box-border">

          <!-- Left Gutter Pill (22px) -->
          <div class="w-[22px] shrink-0 pr-[5px] flex items-stretch justify-end py-[2px]">
            <template v-if="editable && row.kind === 'segment'">
              <!-- Expanded Segment Tall Pill -->
              <div v-if="expandedStopKeys.has(row.rowKey)"
                   class="w-[16px] rounded-[8px] border border-[#BDBDBD] bg-white flex flex-col items-center justify-between py-[5px]">
                <button type="button"
                        @click="toggleStopsRow(row.rowKey)"
                        class="w-full flex items-center justify-center text-[#1C1C1E] hover:text-blue-600 cursor-pointer shrink-0"
                        title="Згорнути зупинки">
                  <svg width="7" height="4" viewBox="0 0 6 4" fill="currentColor">
                    <path d="M3 0C2.88 0 2.77 0.055 2.68 0.164L0.115 3.209C0.04 3.295 0 3.405 0 3.534C0 3.793 0.176 4 0.399 4C0.507 4 0.612 3.949 0.69 3.859L2.997 1.115L5.31 3.859C5.388 3.945 5.489 4 5.601 4C5.824 4 6 3.793 6 3.534C6 3.405 5.959 3.295 5.885 3.209L3.311 0.164C3.22 0.055 3.118 0 3 0Z"/>
                  </svg>
                </button>

                <div class="w-full flex flex-col items-center gap-[5px] mt-auto">
                  <button type="button"
                          @click="$emit('add-stop', row.segId, row.isBranch, -1, null, row.branchId)"
                          class="w-full flex items-center justify-center text-[#526078] hover:text-blue-700 cursor-pointer"
                          title="Додати зупинку">
                    <svg width="7.5" height="12" viewBox="0 0 14 28" fill="currentColor">
                      <path d="M5.78869 27.4289C6.5345 27.4289 7.07691 26.9543 7.07691 26.0616V17.3943C7.07691 17.0101 7.25772 16.7841 7.56282 16.7841C7.86793 16.7841 8.06003 17.0101 8.06003 17.3943V26.0616C8.06003 26.9543 8.60244 27.4289 9.34826 27.4289ZM10.0828 27.4289 10.6252 26.9543 10.6252 26.0616V11.4165C10.6252 11.1114 10.7721 10.9306 11.0207 10.9306C11.258 10.9306 11.4162 11.1114 11.4162 11.4165V17.4282C11.4162 18.2305 11.8908 18.6825 12.5688 18.6825C13.2468 18.6825 13.7101 18.2305 13.7101 17.4282V11.5521C13.7101 7.9699 11.6874 7.04328 7.67583 7.04328H5.93559C5.15588 7.04328 4.76037 6.93027 4.13885 6.47827L2.64723 5.42735L2.37602 1.20106C2.31952 0.387446 1.79971 -0.0419624 1.1217 0.00323846C0.432382 0.0371391 -0.0422274 0.534349 0.00297345 1.33666L0.274179 5.52905C0.33068 6.44437 0.692287 6.97548 1.2573 7.39358L3.96935 9.37112C4.36486 9.65363 4.50046 10.0039 4.50046 10.4559V26.0616C4.50046 26.9543 5.05417 27.4289 5.78869 27.4289ZM7.67583 5.91325C9.17875 5.91325 10.3879 4.67023 10.3879 3.2125C10.3879 1.70957 9.17875 0.489148 7.67583 0.489148C6.16159 0.489148 4.97507 1.70957 4.97507 3.2125C4.97507 4.69283 6.16159 5.91325 7.67583 5.91325Z"/>
                    </svg>
                  </button>
                  <button type="button"
                          @click="row.isBranch ? $emit('add-branch-node', row.branchId, row.sectionIdx, 'after') : $emit('add-node', row.side, row.segIdx, 'before', -1, null)"
                          class="w-full flex items-center justify-center text-[#706E6E] hover:text-blue-700 cursor-pointer"
                          title="Додати контрольну точку">
                    <svg width="7.5" height="7.5" viewBox="0 0 7 7" fill="currentColor">
                      <path d="M3.976 6.524V3.976H6.524C6.783 3.976 7 3.763 7 3.5C7 3.237 6.783 3.024 6.524 3.024H3.976V0.476C3.976 0.217 3.763 0 3.5 0C3.237 0 3.024 0.217 3.024 0.476V3.024H0.476C0.217 3.024 0 3.237 0 3.5C0 3.763 0.217 3.976 0.476 3.976H3.024V6.524C3.024 6.783 3.237 7 3.5 7C3.763 7 3.976 6.783 3.976 6.524Z"/>
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Collapsed Pill -->
              <div v-else
                   class="w-[16px] h-[28px] my-auto rounded-[8px] border border-[#BDBDBD] bg-white flex flex-col items-center justify-center gap-[3.5px]">
                <button type="button"
                        @click="toggleStopsRow(row.rowKey)"
                        class="w-full flex items-center justify-center text-[#1C1C1E] hover:text-blue-600 cursor-pointer"
                        :title="`Розгорнути зупинки (${row.stops.length})`">
                  <svg width="7" height="4" viewBox="0 0 6 4" fill="currentColor">
                    <path d="M3 4C3.118 3.996 3.227 3.945 3.314 3.836L5.885 0.791C5.959 0.705 6 0.595 6 0.466C6 0.207 5.824 0 5.601 0C5.493 0 5.388 0.051 5.31 0.141L3.003 2.885L0.69 0.141C0.612 0.055 0.511 0 0.399 0C0.176 0 0 0.207 0 0.466C0 0.595 0.041 0.705 0.115 0.791L2.689 3.836C2.78 3.945 2.882 4 3 4Z"/>
                  </svg>
                </button>
                <button type="button"
                        @click="row.isBranch ? $emit('add-branch-node', row.branchId, row.sectionIdx, 'after') : $emit('add-node', row.side, row.segIdx, 'before', -1, null)"
                        class="w-full flex items-center justify-center text-[#706E6E] hover:text-blue-700 cursor-pointer"
                        title="Додати контрольну точку">
                  <svg width="7.5" height="7.5" viewBox="0 0 7 7" fill="currentColor">
                    <path d="M3.976 6.524V3.976H6.524C6.783 3.976 7 3.763 7 3.5C7 3.237 6.783 3.024 6.524 3.024H3.976V0.476C3.976 0.217 3.763 0 3.5 0C3.237 0 3.024 0.217 3.024 0.476V3.024H0.476C0.217 3.024 0 3.237 0 3.5C0 3.763 0.217 3.976 0.476 3.976H3.024V6.524C3.024 6.783 3.237 7 3.5 7C3.763 7 3.976 6.783 3.976 6.524Z"/>
                  </svg>
                </button>
              </div>
            </template>
          </div>

          <!-- Left Spine Card Cell (278px) -->
          <div class="w-[278px] shrink-0 relative border-l border-r border-[#BDBDBD] bg-white border-b border-b-[#C6C6C6] group/row"
               :class="rIdx === 0 ? 'border-t border-t-[#BDBDBD] rounded-t-[13px]' : ''">

            <!-- SEGMENT ROW -->
            <template v-if="row.kind === 'segment'">
              <div class="relative min-h-[34px]">
                <!-- Pass-through Ancestor Vertical Guide Rails -->
                <div v-for="anc in renderedRowRails[rIdx]?.passThroughCols || []"
                     :key="'anc-' + row.rowKey + '-' + anc.col"
                     class="absolute w-[3.5px] opacity-30 z-[4] pointer-events-none"
                     :style="{ left: anc.leftPx + 'px', top: '0px', bottom: '0px', backgroundColor: routeColor }"></div>

                <!-- Top Continuation Stem (when resuming a column after sub-rows) -->
                <div v-if="renderedRowRails[rIdx]?.continuesFromAboveRail"
                     class="absolute w-[3.5px] opacity-30 z-[4] pointer-events-none"
                     :style="{ left: renderedRowRails[rIdx].guideLeftPx + 'px', top: '0px', height: '17px', backgroundColor: routeColor }"></div>

                <!-- Smooth Fork Curve (ONLY on first section of a branch/sub-branch) -->
                <svg v-if="renderedRowRails[rIdx]?.forkCurve"
                     class="absolute pointer-events-none overflow-visible z-[5]"
                     style="left: 0px; top: 0px;"
                     :width="renderedRowRails[rIdx].forkCurve.svgWidth"
                     height="20"
                     :viewBox="'0 0 ' + renderedRowRails[rIdx].forkCurve.svgWidth + ' 20'">
                  <path :d="renderedRowRails[rIdx].forkCurve.path"
                        fill="none"
                        :stroke="renderedRowRails[rIdx].forkCurve.unfinished ? '#ef4444' : routeColor"
                        stroke-width="3.5"
                        stroke-linecap="round"
                        :stroke-dasharray="renderedRowRails[rIdx].forkCurve.unfinished ? '4 3' : undefined" />
                </svg>

                <!-- Active Column Vertical Route Stripe (`z-[5]`) -->
                <div class="absolute z-[5] pointer-events-none"
                     :style="getActiveStripeStyle(renderedRowRails[rIdx])"></div>

                <!-- Node Dot inside Stripe -->
                <div v-if="row.fromNodeId && nodeById.get(String(row.fromNodeId))?.isTerminus"
                     class="absolute w-[10px] h-[10px] rounded-full bg-white border-[2px] border-black z-[6] pointer-events-none"
                     :style="{
                       left: renderedRowRails[rIdx].terminusDotLeftPx + 'px',
                       top: '12px'
                     }"></div>
                <div v-else
                     class="absolute w-[6px] h-[6px] rounded-full bg-white z-[6] pointer-events-none"
                     :style="{
                       left: renderedRowRails[rIdx].controlDotLeftPx + 'px',
                       top: '14px'
                     }"></div>

                <!-- Content Column -->
                <div class="py-[7px] pr-2.5 flex flex-col gap-1"
                     :style="{ paddingLeft: renderedRowRails[rIdx].contentPaddingLeftPx + 'px' }">

                  <div class="flex items-center justify-between gap-1 min-h-[20px]">
                    <div @click="toggleStopsRow(row.rowKey)"
                         class="flex items-center gap-1 min-w-0 flex-1 cursor-pointer">
                      <SvgIcon v-if="row.fromNodeId && nodeById.get(String(row.fromNodeId))?.isTerminus"
                               name="bed"
                               class="w-3.5 h-3 text-black shrink-0" />

                      <span class="text-[12px] font-normal leading-tight text-gray-900 truncate"
                            :title="row.targetHint ? `${row.fromLabel} → ${row.toLabel} (${row.targetHint})` : `${row.fromLabel} → ${row.toLabel}`">
                        <template v-if="expandedStopKeys.has(row.rowKey)">
                          {{ row.fromLabel }} ↓
                        </template>
                        <template v-else>
                          {{ row.fromLabel }} → {{ row.toLabel }}
                        </template>
                      </span>

                      <span v-if="getRowSeverityDotClass(row)"
                            class="w-1.5 h-1.5 rounded-full shrink-0"
                            :class="getRowSeverityDotClass(row)"
                            title="Помилка / незавершене налаштування"></span>

                      <span v-if="row.isBranch && !row.branch?.finished"
                            class="px-1 py-0 rounded bg-red-100 text-red-700 text-[8.5px] font-bold uppercase shrink-0">
                        Незавершена
                      </span>
                    </div>

                    <!-- Edit & Delete Controls -->
                    <div v-if="editable"
                         class="flex items-center gap-0.5 shrink-0 transition-opacity"
                         :class="(editingRowKey === row.rowKey || (row.isBranch && !row.branch?.finished)) ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100'">
                      <button v-if="row.isBranch && !row.branch?.finished"
                              type="button"
                              @click.stop="$emit('finish-branch', row.branchId)"
                              class="px-1.5 py-0.2 rounded bg-blue-600 text-white text-[9px] font-bold hover:bg-blue-700 cursor-pointer"
                              title="Завершити гілку">
                        Злиття
                      </button>
                      <button type="button"
                              @click.stop="toggleEditRow(row.rowKey)"
                              class="w-5 h-5 rounded flex items-center justify-center transition cursor-pointer"
                              :class="editingRowKey === row.rowKey ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:text-blue-600 hover:bg-blue-50/70'"
                              title="Редагувати вузли / гілки">
                        <SvgIcon name="pencil" class="w-3 h-3" />
                      </button>
                      <button type="button"
                              @click.stop="$emit('delete-segment', row.segId, null)"
                              class="w-5 h-5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50/70 flex items-center justify-center transition cursor-pointer"
                              title="Видалити ділянку або точку">
                        <SvgIcon name="trash" class="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <!-- Expanded Stops Directly on Route Line -->
                  <div v-if="expandedStopKeys.has(row.rowKey)"
                       class="pt-0.5 pb-0.5 flex flex-col gap-1.5 relative">
                    <div v-if="row.stops.length === 0"
                         class="text-[11px] text-gray-400 italic flex items-center gap-1.5 py-0.5">
                      <span>Без зупинок</span>
                      <button v-if="editable"
                              type="button"
                              @click.stop="$emit('add-stop', row.segId, row.isBranch, -1, null, row.branchId)"
                              class="px-1.5 py-0.2 rounded-full border border-gray-200 bg-gray-50 text-[10px] text-gray-600 hover:text-blue-700 cursor-pointer not-italic">
                        + Зупинка
                      </button>
                    </div>

                    <div v-for="(st, stIdx) in row.stops" :key="'st-tick-' + row.rowKey + '-' + st.id + '-' + stIdx"
                         class="relative flex items-center justify-between gap-1 group/stop min-h-[19px]">
                      <span class="absolute pointer-events-none z-[5]"
                            :style="{
                              left: '-14px',
                              top: '7.5px',
                              width: '11px',
                              height: '3.5px',
                              backgroundColor: renderedRowRails[rIdx]?.isUnfinished ? '#ef4444' : routeColor
                            }"></span>

                      <div class="flex-1 min-w-0 pl-1">
                        <div v-if="editable && activeStopEditorId === (row.rowKey + ':' + st.id)"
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
                                type="button"
                                @click.stop="editable && toggleStopEditor(row.rowKey + ':' + st.id)"
                                class="text-left text-[11px] font-normal leading-tight truncate block max-w-full"
                                :class="[
                                  st._isSharedStop ? 'text-gray-500 italic' : 'text-gray-900',
                                  validationIssues?.stopIssues?.[st.id] === 'yellow' ? 'underline decoration-amber-400/70 underline-offset-2' : '',
                                  editable ? 'hover:text-blue-700 cursor-pointer' : 'cursor-default'
                                ]"
                                :title="st._isSharedStop ? `${st.name} (спільна після з'єднання)` : (editable ? `${st.name} (клік — прив’язати)` : st.name)">
                          {{ st.name }}
                        </button>
                      </div>

                      <div v-if="editable && !st._isSharedStop"
                           class="flex items-center gap-0.5 shrink-0 opacity-0 group-hover/stop:opacity-100 transition-opacity">
                        <button v-if="!row.isBranch"
                                type="button"
                                @click.stop="$emit('add-node', row.side, row.segIdx, 'before', stIdx + 1, st.id)"
                                class="px-1 py-0 rounded border border-gray-200 bg-white text-[8.5px] font-bold text-gray-500 hover:text-blue-700 cursor-pointer"
                                title="Вставити КТ після зупинки">
                          +КТ
                        </button>
                        <button type="button"
                                @click.stop="toggleStopEditor(row.rowKey + ':' + st.id)"
                                class="w-4 h-4 rounded text-gray-400 hover:text-blue-600 flex items-center justify-center cursor-pointer">
                          <SvgIcon name="pencil" class="w-2.5 h-2.5" />
                        </button>
                        <button type="button"
                                @click.stop="$emit('remove-stop', row.segId, st.id, row.isBranch)"
                                class="w-4 h-4 rounded text-gray-400 hover:text-red-600 flex items-center justify-center cursor-pointer">
                          <SvgIcon name="trash" class="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>

                    <!-- Bottom Arrival Node -->
                    <div class="pt-1 flex items-center gap-1 text-[11.5px] font-normal text-gray-900 relative min-h-[18px]">
                      <span v-if="row.toNodeId && nodeById.get(String(row.toNodeId))?.isTerminus"
                            class="absolute w-[10px] h-[10px] rounded-full bg-white border-[2px] border-black z-[6] pointer-events-none"
                            style="left: -19px;"></span>
                      <span v-else
                            class="absolute w-[6px] h-[6px] rounded-full bg-white z-[6] pointer-events-none"
                            style="left: -17px;"></span>
                      <SvgIcon v-if="row.toNodeId && nodeById.get(String(row.toNodeId))?.isTerminus"
                               name="bed"
                               class="w-3.5 h-3 text-black shrink-0" />
                      <span class="truncate">{{ row.toLabel }}</span>
                    </div>
                  </div>

                  <!-- Inline Edit Drawer (Pencil Toggle) -->
                  <div v-if="editable && editingRowKey === row.rowKey"
                       class="mt-1 p-2 rounded-lg border border-gray-200 bg-gray-50 flex flex-col gap-1.5"
                       @click.stop>
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-[9px] font-bold text-gray-400 uppercase">Вузли ділянки</span>
                      <button type="button"
                              @click="$emit('focus-in-diagram', row.segId)"
                              class="text-[9.5px] font-semibold text-blue-600 hover:underline cursor-pointer">
                        На схемі →
                      </button>
                    </div>

                    <div v-for="epNode in getRowEndpointNodes(row)" :key="'ep-' + epNode.id"
                         class="p-1.5 rounded border border-gray-200 bg-white flex flex-col gap-1">
                      <div class="flex items-center justify-between gap-1">
                        <span class="text-[10.5px] font-semibold text-gray-800 truncate">{{ epNode.name }}</span>
                        <div class="flex items-center gap-1 shrink-0">
                          <button v-if="canToggleTerminus(epNode)"
                                  type="button"
                                  @click="$emit('toggle-terminus', epNode.id)"
                                  class="px-1.5 py-0.2 rounded border text-[9px] font-semibold cursor-pointer"
                                  :class="epNode.isTerminus ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200'">
                            Кінцева
                          </button>
                          <button v-if="isNodeDeletable(epNode)"
                                  type="button"
                                  @click="$emit('delete-segment', row.segId, epNode.id)"
                                  class="p-0.5 text-gray-400 hover:text-red-600 cursor-pointer"
                                  title="Видалити точку">
                            <SvgIcon name="trash" class="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <StopSelector v-if="routeGraph?.nodes?.[epNode.id]"
                                    :model-value="routeGraph.nodes[epNode.id]?.realId"
                                    :stops="availableStops"
                                    @create="name => $emit('create-node-stop', epNode.id, name)"
                                    @update:modelValue="id => $emit('assign-node', epNode.id, id)" />
                    </div>

                    <div class="flex items-center gap-1 flex-wrap pt-1 border-t border-gray-200/60">
                      <button v-if="!row.isBranch"
                              type="button"
                              @click="$emit('add-branch', row.segIdx, null, null, null)"
                              class="px-2 py-0.5 rounded border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 text-[9.5px] font-semibold cursor-pointer">
                        + Гілка
                      </button>
                      <template v-else>
                        <button type="button"
                                @click="$emit('finish-branch', row.branchId)"
                                class="px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[9.5px] font-semibold cursor-pointer">
                          {{ row.branch?.finished ? 'Злиття' : 'Завершити' }}
                        </button>
                        <button type="button"
                                @click="$emit('add-branch', null, row.branchId, row.sectionIdx > 0 ? row.sectionStartNodeId : null, null)"
                                class="px-2 py-0.5 rounded border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 text-[9.5px] font-semibold cursor-pointer">
                          + Підгілка
                        </button>
                        <button type="button"
                                @click="$emit('delete-branch', row.branch)"
                                class="px-2 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-[9.5px] font-semibold cursor-pointer ml-auto">
                          Видалити
                        </button>
                      </template>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <!-- TERMINUS REST ROW (`Час проходження` tab) -->
            <template v-else-if="row.kind === 'terminus_rest'">
              <div class="relative min-h-[34px] flex items-center justify-between gap-1.5 py-[6px] pr-2.5"
                   :style="{ paddingLeft: renderedRowRails[rIdx].contentPaddingLeftPx + 'px' }">
                <div v-for="anc in renderedRowRails[rIdx]?.passThroughCols || []"
                     :key="'anc-rest-' + row.rowKey + '-' + anc.col"
                     class="absolute w-[3.5px] opacity-30 z-[4] pointer-events-none"
                     :style="{ left: anc.leftPx + 'px', top: '0px', bottom: '0px', backgroundColor: routeColor }"></div>
                <div v-if="renderedRowRails[rIdx]?.continuesFromAboveRail"
                     class="absolute w-[3.5px] opacity-30 z-[4] pointer-events-none"
                     :style="{ left: renderedRowRails[rIdx].guideLeftPx + 'px', top: '0px', height: '17px', backgroundColor: routeColor }"></div>
                <div class="absolute z-[5] pointer-events-none"
                     :style="getActiveStripeStyle(renderedRowRails[rIdx])"></div>
                <div class="absolute w-[10px] h-[10px] rounded-full border-[2px] border-black bg-white z-[6] pointer-events-none"
                     :style="{ left: renderedRowRails[rIdx].terminusDotLeftPx + 'px', top: '12px' }"></div>

                <div class="flex items-center gap-1 min-w-0">
                  <SvgIcon name="bed" class="w-3.5 h-3 text-black shrink-0" />
                  <span class="text-[11.5px] font-normal text-gray-900 truncate">
                    Відстій: {{ row.node.terminusStop || row.node.name }}
                  </span>
                </div>

                <button v-if="editable"
                        type="button"
                        @click="$emit('toggle-node-lunch', row.node.id)"
                        class="px-1.5 py-0.2 rounded border text-[9.5px] font-semibold inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                        :class="row.node.canLunch ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-200 text-gray-400 hover:text-gray-700'">
                  <SvgIcon name="lunch" class="w-2.5 h-2.5" />
                  <span>Обід</span>
                </button>
              </div>
            </template>
          </div>

          <!-- Bridge Connecting Line (`30px`) -->
          <div class="w-[30px] shrink-0 border-b border-b-[#C6C6C6] pointer-events-none"></div>
        </div>

        <!-- Left Spine Card Tail -->
        <div :ref="setSpineTailRef"
             class="flex items-stretch box-border">
          <div class="w-[22px] shrink-0"></div>
          <div :style="{ minHeight: tailMinHeight }"
               class="w-[278px] shrink-0 border-l border-r border-b border-[#BDBDBD] rounded-b-[13px] bg-white flex flex-col justify-end"
               :class="renderedRows.length === 0 ? 'border-t border-t-[#BDBDBD] rounded-t-[13px]' : ''">
            <div v-if="activeTableTab === 'travel'"
                 class="px-3 py-2 border-t border-[#C6C6C6] text-[10.5px] font-bold text-gray-700 uppercase tracking-wider">
              Час на оборотний рейс
            </div>
          </div>
          <div class="w-[30px] shrink-0"></div>
        </div>
      </div>

      <!-- ══════════════════════════════════════
           ZONE 2: RIGHT TIME/INTERVAL PANE (Fixed Label + ONLY Time Deck Scrolls Horizontally!)
      ═══════════════════════════════════════ -->
      <div class="flex-1 min-w-0 flex flex-col">

        <!-- Pinned Title Label + Glue Identical Button Above Horizontal Scroll Container -->
        <div class="flex items-end gap-2.5 pl-[6px] pb-[6px] shrink-0"
             :class="isViewMode ? 'h-[22px]' : 'h-[54px]'">
          <span class="text-[13px] font-medium text-gray-900 leading-none tracking-tight">
            {{ activeTableTab === 'intervals' ? 'Інтервали' : 'Час проходження' }}
          </span>
          <button v-if="editable && hasIdenticalAdjacentCols"
                  type="button"
                  @click="editingPeriodCol = null; $emit('coalesce-schedule-periods', currentScheduleKind)"
                  class="px-2 py-0.5 rounded-full border border-blue-200 bg-blue-50/90 hover:bg-blue-100 text-[10px] font-semibold text-blue-700 leading-none inline-flex items-center gap-1 cursor-pointer transition -mb-[1px]"
                  title="Склеїти суміжні колонки з однаковими даними (у БД проміжки лишаться об'єднаними)">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <span>Склеїти однакові</span>
          </button>
        </div>

        <!-- SCROLLABLE TIME-PERIOD DECK CONTAINER (ONLY THIS PART SCROLLS HORIZONTALLY!) -->
        <div class="time-deck-scroll w-full overflow-x-auto pl-[6px] pb-3"
             @scroll="editingPeriodCol = null">
          <div class="w-max flex flex-col">

            <!-- Period Column Pills + (+) Button -->
            <div class="flex items-end pb-[10px]">
              <div v-for="(col, colIdx) in activeColumns" :key="'hdr-' + (col.id || colIdx)"
                   :style="{ width: colTrackPx + 'px' }"
                   class="shrink-0 pr-[7px] relative group/colhdr">
                <div data-period-pill="true"
                     @click="focusColumnPeriod(colIdx)"
                     class="w-full h-[32px] rounded-[9px] border bg-white px-2.5 flex items-center justify-between gap-1 transition cursor-pointer group/pill"
                     :class="[
                       editable && editingPeriodCol === colIdx
                         ? 'border-blue-500 ring-2 ring-blue-100'
                         : columnHasError(colIdx)
                           ? 'border-red-400 bg-red-50/20'
                           : (isColumnActive(colIdx) ? 'border-gray-600' : 'border-[#BDBDBD] hover:border-gray-500')
                     ]">

                  <button v-if="editable"
                          type="button"
                          @click.stop="e => openPeriodEditor(colIdx, e)"
                          class="text-[11.5px] font-medium text-gray-900 hover:text-blue-700 tabular-nums whitespace-nowrap cursor-pointer flex items-center gap-1 min-w-0 truncate"
                          title="Змінити час проміжку">
                    <span v-if="columnHasError(colIdx)" class="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"></span>
                    <span class="truncate">{{ formatCompactRange(col.period) }}</span>
                  </button>
                  <span v-else class="text-[11.5px] font-medium text-gray-900 tabular-nums whitespace-nowrap flex items-center gap-1 mx-auto">
                    <span v-if="columnHasError(colIdx)" class="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"></span>
                    <span>{{ formatCompactRange(col.period) }}</span>
                  </span>

                  <div v-if="editable" class="flex items-center gap-0.5 shrink-0" @click.stop>
                    <button type="button"
                            @click="editingPeriodCol = null; $emit('split-schedule-period', currentScheduleKind, colIdx, null)"
                            class="w-4 h-4 rounded text-gray-600 hover:text-black flex items-center justify-center transition cursor-pointer"
                            title="Поділити проміжок">
                      <SvgIcon name="split" class="w-3 h-3" />
                    </button>
                    <button v-if="activeColumns.length > 1"
                            type="button"
                            @click="editingPeriodCol = null; $emit('remove-schedule-period', currentScheduleKind, colIdx)"
                            class="w-3.5 h-4 rounded text-gray-300 opacity-0 group-hover/pill:opacity-100 hover:text-red-600 flex items-center justify-center transition text-[10px] leading-none cursor-pointer"
                            title="Видалити проміжок">
                      ✕
                    </button>
                  </div>
                </div>

                <!-- Glue Seam Button Between Adjacent Columns -->
                <button v-if="editable && colIdx < activeColumns.length - 1"
                        type="button"
                        @click.stop="editingPeriodCol = null; $emit('merge-schedule-periods', currentScheduleKind, colIdx)"
                        class="absolute right-[-4.5px] top-1/2 -translate-y-1/2 w-[16px] h-[16px] rounded-full border flex items-center justify-center z-20 transition cursor-pointer shadow-2xs"
                        :class="areColsIdentical(colIdx)
                          ? 'bg-blue-50 border-blue-300 text-blue-600 hover:bg-blue-100 opacity-100'
                          : 'bg-white border-[#BDBDBD] text-gray-500 hover:text-blue-600 hover:border-blue-400 opacity-0 group-hover/colhdr:opacity-100'"
                        :title="areColsIdentical(colIdx) ? 'Склеїти однакові проміжки' : 'Склеїти з наступним проміжком'">
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </button>
              </div>

              <!-- (+) Circular Button -->
              <div v-if="editable" class="shrink-0 pl-[2px]">
                <button type="button"
                        @click="$emit('add-schedule-period', currentScheduleKind)"
                        class="w-[32px] h-[32px] rounded-full border border-[#BDBDBD] bg-white text-[#706E6E] hover:text-black hover:border-gray-500 flex items-center justify-center transition cursor-pointer"
                        title="Додати проміжок часу">
                  <svg width="12" height="12" viewBox="0 0 11 11" fill="none">
                    <path d="M0.748 6.248H4.752V10.252C4.752 10.659 5.087 11 5.5 11C5.913 11 6.248 10.659 6.248 10.252V6.248H10.252C10.659 6.248 11 5.9135 11 5.5C11 5.0865 10.659 4.7518 10.252 4.7518H6.248V0.7482C6.248 0.3413 5.913 0 5.5 0C5.087 0 4.752 0.3413 4.752 0.7482V4.7518H0.748C0.341 4.7518 0 5.0865 0 5.5C0 5.9135 0.341 6.248 0.748 6.248Z" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Matrix Card Stack (Peeking Background Deck + Foreground Matrix Card) -->
            <div class="relative w-max">
              <!-- Background Deck Card (Absolute offset -5px left, -5px top) -->
              <div v-if="activeColumns.length > 0"
                   @click="toggleTableDeck"
                   class="absolute -left-[5px] -top-[5px] right-[5px] bottom-[5px] rounded-[17px] border border-[#BDBDBD] bg-white cursor-pointer hover:border-gray-500 transition z-[1]"
                   :title="activeTableTab === 'intervals' ? 'Клікніть, щоб відкрити «Час проходження»' : 'Клікніть, щоб відкрити «Інтервали»'">
              </div>

              <!-- Foreground Matrix Card (`border-[#BDBDBD]`, synced row heights!) -->
              <div class="relative z-[2] flex flex-col">
                <div v-for="(row, rIdx) in renderedRows" :key="'mx-' + row.rowKey"
                     :style="{ height: (rowHeights[row.rowKey] ? rowHeights[row.rowKey] + 'px' : undefined), minHeight: '34px' }"
                     class="flex items-stretch box-border">

                  <div v-for="(col, colIdx) in activeColumns" :key="row.rowKey + '-m-' + colIdx"
                       :style="{ width: colTrackPx + 'px' }"
                       class="shrink-0 px-2 py-1 flex items-center justify-center transition-colors box-border"
                       :class="[
                         getMatrixCellBorderClass(rIdx, colIdx, false),
                         getMatrixCellBgClass(row, colIdx)
                       ]">

                    <template v-if="row.kind === 'segment' && activeTableTab === 'intervals'">
                      <template v-if="isRowDisabledInIntervalCol(row, colIdx)">
                        <div class="flex items-center justify-center gap-1">
                          <span class="text-[12px] text-gray-400 select-none">—</span>
                          <button v-if="editable && row.hasAlternative"
                                  type="button"
                                  @click="$emit('toggle-chain-in-period', 'interval', colIdx, row.toggleId)"
                                  class="px-1.5 py-0.2 rounded border border-gray-200 bg-white text-[9px] font-semibold text-gray-500 hover:text-emerald-700 cursor-pointer">
                            Увімк.
                          </button>
                        </div>
                      </template>
                      <template v-else>
                        <div v-if="editable" class="inline-flex items-center gap-0.5 group/cell">
                          <input type="text"
                                 :value="getSegIntervalForCol(row.segId, colIdx).interval"
                                 @change="e => $emit('update-segment-interval', currentScheduleKind, colIdx, row.segId, 'interval', e.target.value)"
                                 class="w-8 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[12px] font-medium text-gray-900 bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-gray-400 text-[11px]">–</span>
                          <input type="text"
                                 :value="getSegIntervalForCol(row.segId, colIdx).intervalMax"
                                 @change="e => $emit('update-segment-interval', currentScheduleKind, colIdx, row.segId, 'intervalMax', e.target.value)"
                                 class="w-8 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[12px] font-medium text-gray-900 bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <button v-if="row.hasAlternative"
                                  type="button"
                                  @click="$emit('toggle-chain-in-period', 'interval', colIdx, row.toggleId)"
                                  class="w-3.5 h-3.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 opacity-50 group-hover/cell:opacity-100 flex items-center justify-center cursor-pointer shrink-0 ml-0.5"
                                  title="Вимкнути у проміжку">
                            <svg class="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M5.636 5.636a9 9 0 1012.728 0M12 3v9" />
                            </svg>
                          </button>
                        </div>
                        <span v-else class="text-[12px] font-medium text-gray-900 tabular-nums">
                          {{ formatIntervalDoc(getSegIntervalForCol(row.segId, colIdx)) }}
                        </span>
                      </template>
                    </template>

                    <template v-else-if="row.kind === 'segment' && activeTableTab === 'travel'">
                      <template v-if="isRowDisabledInTravelCol(row, colIdx)">
                        <span class="text-[12px] text-gray-400 select-none">—</span>
                      </template>
                      <template v-else>
                        <div v-if="editable" class="inline-flex items-center gap-0.5">
                          <input type="number"
                                 min="1"
                                 :value="getSegTravelForCol(row.segId, colIdx)"
                                 @change="e => $emit('update-segment-travel', currentScheduleKind, colIdx, row.segId, Math.max(1, Number(e.target.value) || 1))"
                                 class="w-10 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[12px] font-medium text-gray-900 bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-[10px] text-gray-400">хв</span>
                        </div>
                        <span v-else class="text-[12px] font-medium text-gray-900 tabular-nums">
                          {{ getSegTravelForCol(row.segId, colIdx) }}
                        </span>
                      </template>
                    </template>

                    <template v-else-if="row.kind === 'terminus_rest'">
                      <template v-if="isNodeDisabledInTravelCol(row.node.id, colIdx)">
                        <span class="text-[12px] text-gray-400 select-none">—</span>
                      </template>
                      <template v-else>
                        <div v-if="editable" class="inline-flex items-center gap-0.5">
                          <input type="number"
                                 min="0"
                                 :value="getNodeWaitForTravelCol(row.node, colIdx).waitMin"
                                 @change="e => $emit('update-node-wait', currentScheduleKind, colIdx, row.node.id, Math.max(0, Number(e.target.value) || 0), null)"
                                 class="w-8 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[12px] font-medium text-gray-900 bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-gray-400 text-[10px]">(</span>
                          <input type="number"
                                 min="0"
                                 :value="getNodeWaitForTravelCol(row.node, colIdx).waitMax"
                                 @change="e => $emit('update-node-wait', currentScheduleKind, colIdx, row.node.id, null, Math.max(0, Number(e.target.value) || 0))"
                                 class="w-8 text-center border border-transparent hover:border-gray-200 focus:border-blue-400 rounded py-0.5 text-[12px] text-gray-600 bg-transparent focus:bg-white focus:outline-none tabular-nums" />
                          <span class="text-gray-400 text-[10px]">)</span>
                        </div>
                        <span v-else class="text-[12px] font-medium text-gray-900 tabular-nums">
                          {{ formatRestDoc(getNodeWaitForTravelCol(row.node, colIdx)) }}
                        </span>
                      </template>
                    </template>
                  </div>
                </div>

                <!-- Matrix Card Tail (exact synced height with Spine Tail!) -->
                <div :style="{ height: (tailHeight ? tailHeight + 'px' : undefined), minHeight: tailMinHeight }"
                     class="flex items-stretch box-border">
                  <div v-for="(col, colIdx) in activeColumns" :key="'tail-' + colIdx"
                       :style="{ width: colTrackPx + 'px' }"
                       class="shrink-0 bg-white flex flex-col justify-end transition-colors box-border"
                       :class="[
                         getMatrixCellBorderClass(renderedRows.length, colIdx, true),
                         isColumnActive(colIdx) ? 'bg-slate-50/40' : 'bg-white'
                       ]">
                    <div v-if="activeTableTab === 'travel'"
                         class="w-full py-2 border-t border-[#C6C6C6] text-center text-[12px] font-extrabold tabular-nums"
                         :class="columnHasError(colIdx) ? 'text-red-700' : 'text-gray-900'">
                      {{ getTotalTurnaroundDisplayForTravelCol(colIdx) }}
                    </div>
                  </div>
                </div>

              </div>
            </div>

          </div>
        </div>

      </div>
    </div>

    <!-- Clean Floating Popover for Editing Period Boundaries -->
    <Teleport to="body">
      <div v-if="editable && editingPeriodCol !== null && activeColumns[editingPeriodCol]"
           class="fixed inset-0 z-[240]"
           @click="editingPeriodCol = null">
        <div class="fixed w-[248px] rounded-xl border border-[#BDBDBD] bg-white shadow-xl p-3 flex flex-col gap-2.5"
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
  isViewMode: { type: Boolean, default: false }
});

const emit = defineEmits([
  'close', 'edit-route', 'undo', 'redo', 'rotate', 'open-errors',
  'select-period', 'toggle-separate-schedules',
  'add-schedule-period', 'remove-schedule-period', 'split-schedule-period',
  'merge-schedule-periods', 'coalesce-schedule-periods', 'update-schedule-boundary',
  'update-segment-interval', 'update-segment-travel',
  'update-node-wait', 'toggle-node-lunch', 'toggle-node-depot',
  'toggle-chain-in-period',
  'add-node', 'delete-segment',
  'add-stop', 'remove-stop', 'assign-stop', 'create-stop',
  'assign-node', 'create-node-stop', 'toggle-terminus',
  'add-branch', 'add-branch-node', 'finish-branch', 'delete-branch',
  'focus-in-diagram'
]);

const activeTableTab = ref('intervals'); // 'intervals' | 'travel'
const expandedStopKeys = ref(new Set());
const editingRowKey = ref(null);
const activeStopEditorId = ref(null);
const editingPeriodCol = ref(null);
const periodEditorAnchor = ref({ left: 16, top: 80 });

/* ─── Pixel-locked Row Height Sync (Fixed Left Spine -> Horizontally Scrolling Right Deck) ─── */
const spineRowEls = new Map();
const elToKey = new WeakMap();
const rowHeights = ref({});
const tailElRef = ref(null);
const tailHeight = ref(0);
let rowObserver = null;

function measureAllSpineHeights() {
  const next = {};
  spineRowEls.forEach((el, key) => {
    if (el) {
      next[key] = el.getBoundingClientRect().height;
    }
  });
  rowHeights.value = next;
  if (tailElRef.value) {
    tailHeight.value = tailElRef.value.getBoundingClientRect().height;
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
    rowHeights.value[key] = el.getBoundingClientRect().height;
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
    tailHeight.value = el.getBoundingClientRect().height;
  }
}

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    rowObserver = new ResizeObserver((entries) => {
      let updated = false;
      entries.forEach((entry) => {
        const key = elToKey.get(entry.target);
        const h = entry.target.getBoundingClientRect().height;
        if (key === '__tail__') {
          if (Math.abs(tailHeight.value - h) > 0.25) tailHeight.value = h;
        } else if (key) {
          if (Math.abs((rowHeights.value[key] || 0) - h) > 0.25) {
            rowHeights.value[key] = h;
            updated = true;
          }
        }
      });
      if (updated) rowHeights.value = { ...rowHeights.value };
    });
    spineRowEls.forEach((el) => rowObserver.observe(el));
    if (tailElRef.value) rowObserver.observe(tailElRef.value);
  }
  nextTick(measureAllSpineHeights);
});

onBeforeUnmount(() => {
  if (rowObserver) {
    rowObserver.disconnect();
    rowObserver = null;
  }
});

function toggleTableDeck() {
  activeTableTab.value = activeTableTab.value === 'intervals' ? 'travel' : 'intervals';
  editingPeriodCol.value = null;
  nextTick(measureAllSpineHeights);
}

const currentScheduleKind = computed(() => {
  return activeTableTab.value === 'intervals' ? 'interval' : 'travel';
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

const colTrackPx = computed(() => {
  const n = activeColumns.value.length;
  if (n <= 1) return 156;
  if (n <= 3) return 134;
  return 126;
});

const tailMinHeight = computed(() => {
  const approxUsed = renderedRows.value.length * 36 + expandedStopKeys.value.size * 72;
  const remaining = Math.max(44, 390 - approxUsed);
  return `${remaining}px`;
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
    return { toId: null, toLabel: 'Незавершена', targetHint: '', postStops: [] };
  }
  visited.add(String(br.id));

  if (!br.finished) {
    return { toId: null, toLabel: 'Незавершена', targetHint: 'Оберіть точку злиття', postStops: [] };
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
        toLabel: parentBr.finished ? parentEnd.toLabel : 'Незавершена',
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
  return { toId: null, toLabel: 'Незавершена', targetHint: '', postStops: [] };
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

const BASE_RAIL_X = 15;
const RAIL_STEP_X = 14;

function getRailCenterX(col) {
  return BASE_RAIL_X + Math.max(0, Number(col) || 0) * RAIL_STEP_X;
}

function getRowContentPaddingLeft(depth) {
  return 29 + Math.max(0, Number(depth) || 0) * RAIL_STEP_X;
}

const renderedRowRails = computed(() => {
  const rows = renderedRows.value;

  const hasRailBelow = (rIdx, col) => {
    if (col === 0) {
      for (let k = rIdx + 1; k < rows.length; k++) {
        if (rows[k].depth === 0 || rows[k].forkFromDepth === 0) return true;
      }
      return false;
    }
    const colOwnerId = rows[rIdx]?.branchAncestors?.[col - 1];
    if (!colOwnerId) return false;
    for (let k = rIdx + 1; k < rows.length; k++) {
      const next = rows[k];
      if (next.depth < col && next.forkFromDepth !== col) break;
      if (next.branchAncestors?.[col - 1] !== colOwnerId) {
        if (next.depth <= col) break;
        continue;
      }
      if ((next.depth === col && next.branchId === colOwnerId) || next.forkFromDepth === col) {
        return true;
      }
    }
    return false;
  };

  return rows.map((row, rIdx) => {
    const d = Math.max(0, Number(row.depth) || 0);
    const prevRow = rIdx > 0 ? rows[rIdx - 1] : null;
    const cx = getRailCenterX(d);
    const barWidth = d === 0 ? 10 : 8;
    const barRadius = barWidth / 2;
    const barLeft = cx - barWidth / 2;
    const dotTopAnchor = d === 0 ? 12 : 13;

    const passThroughCols = [];
    for (let a = 0; a < d; a++) {
      if (hasRailBelow(rIdx, a)) {
        passThroughCols.push({
          col: a,
          leftPx: getRailCenterX(a) - 1.75
        });
      }
    }

    const forkCurve = row.forkFromDepth !== null && row.forkFromDepth !== undefined
      ? (() => {
          const parentCx = getRailCenterX(row.forkFromDepth);
          return {
            svgWidth: cx + 10,
            path: `M ${parentCx} 0 L ${parentCx} 5 Q ${parentCx} 17 ${cx} 17`,
            unfinished: row.isBranch && row.branch?.finished === false
          };
        })()
      : null;

    const sameColPrev = Boolean(
      prevRow &&
      prevRow.depth === d &&
      (d === 0 || prevRow.branchId === row.branchId)
    );
    const continuesFromAboveRail = Boolean(
      prevRow &&
      !forkCurve &&
      !sameColPrev &&
      (d === 0 || prevRow.branchAncestors?.[d - 1] === row.branchAncestors?.[d - 1])
    );

    const hasOwnContinuationBelow = hasRailBelow(rIdx, d);
    const topPx = (sameColPrev && !forkCurve) ? 0 : dotTopAnchor;
    const bottomPx = hasOwnContinuationBelow ? 0 : 10;

    return {
      depth: d,
      cx,
      barWidth,
      barLeft,
      barRadius,
      topPx,
      bottomPx,
      roundTop: topPx > 0,
      roundBottom: bottomPx > 0,
      continuesFromAboveRail,
      guideLeftPx: cx - 1.75,
      terminusDotLeftPx: cx - 5,
      controlDotLeftPx: cx - 3,
      passThroughCols,
      forkCurve,
      isUnfinished: Boolean(row.isBranch && row.branch?.finished === false),
      contentPaddingLeftPx: getRowContentPaddingLeft(d)
    };
  });
});

function getActiveStripeStyle(rail) {
  if (!rail) return {};
  return {
    left: rail.barLeft + 'px',
    width: rail.barWidth + 'px',
    top: rail.topPx + 'px',
    bottom: rail.bottomPx + 'px',
    borderTopLeftRadius: rail.roundTop ? rail.barRadius + 'px' : '0px',
    borderTopRightRadius: rail.roundTop ? rail.barRadius + 'px' : '0px',
    borderBottomLeftRadius: rail.roundBottom ? rail.barRadius + 'px' : '0px',
    borderBottomRightRadius: rail.roundBottom ? rail.barRadius + 'px' : '0px',
    backgroundColor: rail.isUnfinished ? 'transparent' : props.routeColor,
    backgroundImage: rail.isUnfinished ? 'repeating-linear-gradient(to bottom, #ef4444 0 5px, transparent 5px 8px)' : 'none'
  };
}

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

function toggleStopEditor(stopId) {
  const idStr = String(stopId);
  activeStopEditorId.value = activeStopEditorId.value === idStr ? null : idStr;
  nextTick(measureAllSpineHeights);
}

function getMergedSlicesForCol(colIdx) {
  if (!props.isSeparateSchedules) {
    return props.routePeriods[colIdx] ? [{ idx: colIdx, p: props.routePeriods[colIdx] }] : [];
  }
  const key = activeTableTab.value === 'intervals' ? '__intervalIdx' : '__travelIdx';
  return props.routePeriods
    .map((p, idx) => ({ idx, p }))
    .filter(item => item.p[key] === colIdx);
}

function isColumnActive(colIdx) {
  if (!props.isSeparateSchedules) return colIdx === props.selectedPeriodIdx;
  const activeUnified = props.routePeriods[props.selectedPeriodIdx];
  if (!activeUnified) return false;
  return activeTableTab.value === 'intervals'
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
  const slices = getMergedSlicesForCol(colIdx);
  if (slices.length === 0) return false;
  const analysis = props.periodChainAnalyses?.[slices[0].idx];
  const ids = row.toggleSubIds?.length ? row.toggleSubIds : [String(row.toggleId)];
  return ids.every(id => analysis?.disabledSubSegIds?.has(id)) || false;
}

function isRowDisabledInTravelCol(row, colIdx) {
  const slices = getMergedSlicesForCol(colIdx);
  if (slices.length === 0) return false;
  const ids = row.toggleSubIds?.length ? row.toggleSubIds : [String(row.toggleId)];
  return slices.every(({ idx }) => {
    const a = props.periodChainAnalyses?.[idx];
    return ids.every(id => a?.disabledSubSegIds?.has(id));
  });
}

function isNodeDisabledInTravelCol(nodeId, colIdx) {
  const slices = getMergedSlicesForCol(colIdx);
  if (slices.length === 0) return false;
  return slices.every(({ idx }) => {
    const a = props.periodChainAnalyses?.[idx];
    return a?.disabledNodeIds?.has(String(nodeId));
  });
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
  const slices = getMergedSlicesForCol(colIdx);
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
  if (sev === 'red' || (row.isBranch && !row.branch?.finished)) return 'bg-red-500';
  if ((row.stops || []).some(st => props.validationIssues?.stopIssues?.[String(st.id)] === 'grey')) return 'bg-violet-500';
  if (sev === 'yellow' || (row.stops || []).some(st => props.validationIssues?.stopIssues?.[String(st.id)] === 'yellow')) return 'bg-amber-400';
  return null;
}

function getMatrixCellBorderClass(rIdx, colIdx, isTail = false) {
  const lastC = activeColumns.value.length - 1;
  const classes = [];
  if (isTail) {
    if (renderedRows.value.length === 0) classes.push('border-t border-t-[#BDBDBD]');
    classes.push('border-b border-b-[#BDBDBD]');
    if (renderedRows.value.length === 0 && colIdx === 0) classes.push('rounded-tl-[13px]');
    if (renderedRows.value.length === 0 && colIdx === lastC) classes.push('rounded-tr-[13px]');
    if (colIdx === 0) classes.push('rounded-bl-[13px] border-l border-l-[#BDBDBD]');
    else classes.push('border-l border-l-[#C6C6C6]');
    if (colIdx === lastC) classes.push('rounded-br-[13px] border-r border-r-[#BDBDBD]');
    return classes.join(' ');
  }
  classes.push(rIdx === 0 ? 'border-t border-t-[#BDBDBD]' : '');
  classes.push('border-b border-b-[#C6C6C6]');
  classes.push(colIdx === 0 ? 'border-l border-l-[#BDBDBD]' : 'border-l border-l-[#C6C6C6]');
  if (colIdx === lastC) classes.push('border-r border-r-[#BDBDBD]');
  if (rIdx === 0 && colIdx === 0) classes.push('rounded-tl-[13px]');
  if (rIdx === 0 && colIdx === lastC) classes.push('rounded-tr-[13px]');
  return classes.join(' ');
}

function getMatrixCellBgClass(row, colIdx) {
  if (row.kind === 'segment') {
    const isOff = activeTableTab.value === 'intervals'
      ? isRowDisabledInIntervalCol(row, colIdx)
      : isRowDisabledInTravelCol(row, colIdx);
    if (isOff) return 'bg-gray-50/90';
  }
  if (row.kind === 'terminus_rest' && isNodeDisabledInTravelCol(row.node.id, colIdx)) {
    return 'bg-gray-50/90';
  }
  return isColumnActive(colIdx) ? 'bg-slate-50/35' : 'bg-white';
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
  if (!n || n.isBranchNode) return false;
  if (n.side === 'top' || n.side === 'bottom') return true;
  if (!n.side && (String(n.id) === String(props.routeGraph?.startNodeId) || n.isTerminus)) return true;
  return false;
}

function canToggleTerminus(n) {
  return Boolean(n && !isStructuralNode(n));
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
.time-deck-scroll::-webkit-scrollbar {
  height: 6px;
}
.time-deck-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.time-deck-scroll::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 9999px;
}
.time-deck-scroll::-webkit-scrollbar-thumb:hover {
  background: #9ca3af;
}
</style>
