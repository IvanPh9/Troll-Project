<template>
  <div class="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-surface/80 backdrop-blur-sm p-6 select-none animate-in fade-in duration-300"
       @keydown.left="handleBack"
       @keydown.right="handleNext"
       @keydown.enter="handleNext"
       @keydown.esc="$emit('cancel')">

    <!-- Subtle cancel button in top-right -->
    <button type="button"
            @click="$emit('cancel')"
            class="absolute top-6 right-6 w-9 h-9 rounded-full bg-surface-hover/80 hover:bg-surface-pressed/90 flex items-center justify-center text-text-subtle hover:text-text-body transition-colors cursor-pointer"
            title="Скасувати створення">
      ✕
    </button>

    <!-- Main Centered Content Box (Borderless, Minimalist) -->
    <div class="w-full max-w-[520px] flex flex-col items-center justify-center">

      <!-- Section Title & Subtitle ("Кожен розділ має мати назву") with smooth fade -->
      <div class="text-center mb-6 min-h-[58px] flex flex-col items-center justify-center">
        <transition name="wizard-title" mode="out-in">
          <div :key="currentStep" class="flex flex-col items-center">
            <h2 class="text-xl font-extrabold text-text tracking-tight">
              {{ stepTitles[currentStep - 1] }}
            </h2>
            <p class="text-xs text-text-muted mt-1">
              {{ stepSubtitles[currentStep - 1] }}
            </p>
          </div>
        </transition>
      </div>

      <!-- Step Content Area with smooth directional slide & ample padding to prevent clipping -->
      <div class="w-full min-h-[250px] flex items-center justify-center overflow-hidden px-3 py-2">
        <transition :name="slideDirection === 'forward' ? 'wizard-slide-forward' : 'wizard-slide-backward'" mode="out-in">

          <!-- ════════════════════════════════════════
               STEP 1: TRANSPORT TYPE (Trolleybus vs Bus)
          ════════════════════════════════════════ -->
          <div v-if="currentStep === 1" key="step1" class="w-full flex items-center justify-center gap-4">
            <!-- Trolleybus Card -->
            <div @click="selectTransport('trolleybus')"
                 class="flex-1 flex flex-col items-center justify-between p-6 h-[220px] rounded-[28px] cursor-pointer transition-all duration-200 border-2"
                 :class="form.transportType === 'trolleybus'
                   ? 'bg-surface shadow-sm border-accent-500'
                   : 'bg-ios-fill border-transparent hover:bg-surface-pressed/60'">
              <div class="text-base font-bold italic tracking-tight text-text text-center select-none leading-snug">
                Тролейбусний<br />маршрут
              </div>

              <!-- Schematic: single solid thick black line + terminal circle (thick bar without vertical stick) -->
              <svg width="138" height="36" viewBox="0 0 138 36" fill="none" class="my-auto overflow-visible">
                <!-- Main route line (thick solid bar running right into destination circle) -->
                <line x1="16" y1="18" x2="118" y2="18" stroke="var(--color-ios-label)" stroke-width="9" stroke-linecap="round" class="drive-line" />
                <!-- End destination circle node -->
                <circle cx="118" cy="18" r="9" stroke="var(--color-ios-label)" stroke-width="4.5" fill="white" class="drive-circle" />
              </svg>

              <!-- Bottom Pill Button (Visual selection + blue confirmation when selected) -->
              <button type="button"
                      @click.stop="form.transportType === 'trolleybus' ? confirmStep1() : selectTransport('trolleybus')"
                      class="w-28 h-7 rounded-full transition-all duration-200 flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95"
                      :class="form.transportType === 'trolleybus'
                        ? 'bg-accent-600 hover:bg-accent-700 text-on-solid shadow-md'
                        : 'bg-ios-separator text-text-secondary hover:bg-ink-300'">
                <span>{{ form.transportType === 'trolleybus' ? 'Підтвердити' : 'Обрати' }}</span>
                <span v-if="form.transportType === 'trolleybus'" class="ml-1">→</span>
              </button>
            </div>

            <!-- Bus Card -->
            <div @click="selectTransport('bus')"
                 class="flex-1 flex flex-col items-center justify-between p-6 h-[220px] rounded-[28px] cursor-pointer transition-all duration-200 border-2"
                 :class="form.transportType === 'bus'
                   ? 'bg-surface shadow-sm border-accent-500'
                   : 'bg-ios-fill border-transparent hover:bg-surface-pressed/60'">
              <div class="text-base font-bold italic tracking-tight text-text text-center select-none leading-snug">
                Автобусний<br />маршрут
              </div>

              <!-- Schematic: thick route line with white center line + terminal circle (bus style) -->
              <svg width="138" height="36" viewBox="0 0 138 36" fill="none" class="my-auto overflow-visible">
                <!-- Outer thick dark line running right into destination circle -->
                <line x1="16" y1="18" x2="118" y2="18" stroke="var(--color-ios-label)" stroke-width="9" stroke-linecap="round" class="drive-line" />
                <!-- White center line running along the bus route -->
                <line x1="16" y1="18" x2="118" y2="18" stroke="var(--color-on-solid)" stroke-width="2.8" stroke-linecap="round" class="drive-line" />
                <!-- End destination circle node -->
                <circle cx="118" cy="18" r="9" stroke="var(--color-ios-label)" stroke-width="4.5" fill="white" class="drive-circle" />
              </svg>

              <!-- Bottom Pill Button (Visual selection + blue confirmation when selected) -->
              <button type="button"
                      @click.stop="form.transportType === 'bus' ? confirmStep1() : selectTransport('bus')"
                      class="w-28 h-7 rounded-full transition-all duration-200 flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95"
                      :class="form.transportType === 'bus'
                        ? 'bg-accent-600 hover:bg-accent-700 text-on-solid shadow-md'
                        : 'bg-ios-separator text-text-secondary hover:bg-ink-300'">
                <span>{{ form.transportType === 'bus' ? 'Підтвердити' : 'Обрати' }}</span>
                <span v-if="form.transportType === 'bus'" class="ml-1">→</span>
              </button>
            </div>
          </div>

          <!-- ════════════════════════════════════════
               STEP 2: ROUTE NUMBER, LETTER & COLOR
          ════════════════════════════════════════ -->
          <div v-else-if="currentStep === 2" key="step2" class="w-full flex flex-col gap-5">
            <!-- Top row: Live Preview Badge + Inputs -->
            <div class="flex items-center gap-4">
              <!-- Route Badge Preview -->
              <div class="w-16 h-16 rounded-[22px] flex items-center justify-center text-on-solid font-black text-2xl tracking-tight transition-all duration-300 shadow-xs shrink-0 select-none"
                   :style="{ backgroundColor: form.color }">
                {{ (form.number || '1') + (form.letter || '') }}
              </div>

              <!-- Inputs for Number & Letter -->
              <div class="grid grid-cols-2 gap-3 flex-1">
                <div>
                  <label class="text-[10px] font-bold text-text-subtle uppercase tracking-wider block mb-1">НОМЕР МАРШРУТУ</label>
                  <input v-model="form.number"
                         type="text"
                         maxlength="4"
                         placeholder="1"
                         class="w-full text-center text-base font-bold bg-ios-fill border border-border/80 rounded-2xl py-2.5 text-text focus:outline-none focus:bg-surface focus:border-accent-500 transition-all duration-200" />
                </div>
                <div>
                  <label class="text-[10px] font-bold text-text-subtle uppercase tracking-wider block mb-1">БУКВА (ОПЦІЯ)</label>
                  <input v-model="form.letter"
                         type="text"
                         maxlength="2"
                         placeholder="А"
                         class="w-full text-center text-base font-bold bg-ios-fill border border-border/80 rounded-2xl py-2.5 text-text focus:outline-none focus:bg-surface focus:border-accent-500 transition-all duration-200" />
                </div>
              </div>
            </div>

            <!-- Color Swatches Row -->
            <div>
              <label class="text-[10px] font-bold text-text-subtle uppercase tracking-wider block mb-2">КОЛІР МАРШРУТУ</label>
              <div class="flex items-center gap-2.5 flex-wrap">
                <button v-for="c in presetColors" :key="c"
                        type="button"
                        @click="form.color = c"
                        class="w-8 h-8 rounded-full transition-all duration-250 flex items-center justify-center text-on-solid text-xs font-bold shadow-xs cursor-pointer active:scale-95"
                        :class="form.color.toLowerCase() === c.toLowerCase() ? 'scale-110 ring-2 ring-offset-2 ring-ink-400' : 'hover:scale-105'"
                        :style="{ backgroundColor: c }">
                  <span v-if="form.color.toLowerCase() === c.toLowerCase()">✓</span>
                </button>

                <!-- Custom color button with Pipette ("для останнього кольору") -->
                <label class="w-8 h-8 rounded-full border border-border/90 relative flex items-center justify-center cursor-pointer shadow-xs transition-all duration-250 shrink-0 active:scale-95"
                       :class="isCustomColor ? 'scale-110 ring-2 ring-offset-2 ring-ink-400' : 'hover:scale-105'"
                       :style="isCustomColor ? { backgroundColor: form.color } : { backgroundColor: 'var(--color-ios-fill)' }"
                       title="Обрати власний колір">
                  <SvgIcon name="pipette" width="15" height="17" class="transition-colors duration-200"
                           :class="isCustomColor && !isSelectedColorLowContrast ? 'text-on-solid' : 'text-ios-label'" />
                  <input type="color" v-model="form.color" class="opacity-0 absolute inset-0 cursor-pointer w-full h-full" />
                </label>
              </div>
              <p v-if="isSelectedColorLowContrast"
                 class="mt-2 px-2.5 py-1.5 rounded-xl bg-warning-50 border border-warning-200/80 text-[11px] font-semibold text-warning-800 flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-full bg-warning-400 shrink-0"></span>
                <span>Колір погано читається на білому фоні — краще обрати темніший</span>
              </p>
            </div>
          </div>

          <!-- ════════════════════════════════════════
               STEP 3: FIRST TIME PERIOD (06:00 - 09:00)
          ════════════════════════════════════════ -->
          <div v-else-if="currentStep === 3" key="step3" class="w-full flex flex-col gap-3">
            <label class="text-[10px] font-bold text-text-subtle uppercase tracking-wider block">ЧАСОВИЙ ДІАПАЗОН ДОБИ</label>
            
            <div class="flex items-center gap-3">
              <!-- Start Time -->
              <div class="flex-1">
                <span class="text-[11px] text-text-subtle block mb-1">Початок</span>
                <div class="bg-ios-fill border border-border/80 rounded-2xl px-4 py-2.5 flex items-center justify-between focus-within:bg-surface focus-within:border-accent-500 transition-all duration-200">
                  <input v-model="form.timeStart"
                         type="text"
                         maxlength="5"
                         placeholder="06:00"
                         class="text-base font-bold text-text bg-transparent focus:outline-none w-full" />
                  <SvgIcon name="clock" class="w-4 h-4 text-text-muted shrink-0 ml-2" stroke-width="2" />
                </div>
              </div>

              <span class="text-text-subtle font-bold self-end mb-3.5">—</span>

              <!-- End Time -->
              <div class="flex-1">
                <span class="text-[11px] text-text-subtle block mb-1">Кінець</span>
                <div class="bg-ios-fill border border-border/80 rounded-2xl px-4 py-2.5 flex items-center justify-between focus-within:bg-surface focus-within:border-accent-500 transition-all duration-200">
                  <input v-model="form.timeEnd"
                         type="text"
                         maxlength="5"
                         placeholder="09:00"
                         class="text-base font-bold text-text bg-transparent focus:outline-none w-full" />
                  <SvgIcon name="clock" class="w-4 h-4 text-text-muted shrink-0 ml-2" stroke-width="2" />
                </div>
              </div>
            </div>
          </div>

          <!-- ════════════════════════════════════════
               STEP 4: TERMINI COUNT (1 vs 2) & NAMES
          ════════════════════════════════════════ -->
          <div v-else-if="currentStep === 4" key="step4" class="w-full flex flex-col gap-4">
            <label class="text-[10px] font-bold text-text-subtle uppercase tracking-wider block">ОБЕРІТЬ СТРУКТУРУ КІНЦЕВИХ ТОЧОК</label>

            <div class="flex flex-col gap-3">
              <!-- 2 Termini Option (Classic) -->
              <div @click="form.terminiCount = 2"
                   class="rounded-2xl p-4 flex items-start gap-3.5 cursor-pointer transition-all duration-250 border-2"
                   :class="form.terminiCount === 2
                     ? 'border-accent-500 bg-surface shadow-xs'
                     : 'border-transparent bg-ios-fill hover:bg-surface-pressed/60'">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-base transition-colors duration-250"
                     :class="form.terminiCount === 2 ? 'bg-accent-600 text-on-solid' : 'bg-surface-pressed text-text-secondary'">
                  <SvgIcon name="swap-horizontal" class="w-5 h-5" />
                </div>
                <div class="flex-1">
                  <div class="flex items-center justify-between">
                    <span class="text-sm font-bold text-text">2 кінцеві станції</span>
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-100 text-accent-700">Класичний</span>
                  </div>
                  <p class="text-xs text-text-muted mt-1 leading-relaxed">
                    Двосторонній маршрут між двома кінцевими точками (Кінцева 1 ⇄ Кінцева 2).
                  </p>
                </div>
              </div>

              <!-- 1 Terminus Option (Loop) -->
              <div @click="form.terminiCount = 1"
                   class="rounded-2xl p-4 flex items-start gap-3.5 cursor-pointer transition-all duration-250 border-2"
                   :class="form.terminiCount === 1
                     ? 'border-cat-purple-500 bg-surface shadow-xs'
                     : 'border-transparent bg-ios-fill hover:bg-surface-pressed/60'">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-base transition-colors duration-250"
                     :class="form.terminiCount === 1 ? 'bg-cat-purple-600 text-on-solid' : 'bg-surface-pressed text-text-secondary'">
                  <SvgIcon name="refresh" class="w-5 h-5" />
                </div>
                <div class="flex-1">
                  <div class="flex items-center justify-between">
                    <span class="text-sm font-bold text-text">1 кінцева станція</span>
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cat-purple-100 text-cat-purple-700">Кільцевий</span>
                  </div>
                  <p class="text-xs text-text-muted mt-1 leading-relaxed">
                    Кільцевий маршрут з однією базовою кінцевою станцією відправлення та прибуття.
                  </p>
                </div>
              </div>
            </div>

            <!-- Termini Names -->
            <div>
              <label class="text-[10px] font-bold text-text-subtle uppercase tracking-wider block mb-1.5">НАЗВИ КІНЦЕВИХ ТОЧОК</label>
              <div class="bg-ios-fill rounded-2xl p-3 flex flex-col gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold text-text-secondary w-24 shrink-0">Кінцева 1:</span>
                  <input v-model="form.terminus1Name"
                         type="text"
                         placeholder="Кінцева 1"
                         class="flex-1 text-xs font-bold bg-surface border border-border/80 rounded-xl px-3 py-2 text-text-strong focus:outline-none focus:border-accent-400 transition-all duration-200" />
                </div>
                <div v-if="form.terminiCount === 2" class="flex items-center gap-2">
                  <span class="text-xs font-bold text-text-secondary w-24 shrink-0">Кінцева 2:</span>
                  <input v-model="form.terminus2Name"
                         type="text"
                         placeholder="Кінцева 2"
                         class="flex-1 text-xs font-bold bg-surface border border-border/80 rounded-xl px-3 py-2 text-text-strong focus:outline-none focus:border-accent-400 transition-all duration-200" />
                </div>
              </div>
            </div>
          </div>

          <!-- ════════════════════════════════════════
               STEP 5: INITIAL WORKSPACE (Schema vs Table)
          ════════════════════════════════════════ -->
          <div v-else-if="currentStep === 5" key="step5" class="w-full flex items-center justify-center gap-4">
            <!-- Start from Schema Card -->
            <div @click="form.initialView = 'canvas'"
                 @dblclick="form.initialView = 'canvas'; handleFinish()"
                 class="flex-1 flex flex-col items-center justify-between p-6 h-[220px] rounded-[28px] cursor-pointer transition-all duration-200 border-2"
                 :class="form.initialView === 'canvas'
                   ? 'bg-surface shadow-sm border-accent-500'
                   : 'bg-ios-fill border-transparent hover:bg-surface-pressed/60'">
              <div class="text-base font-bold italic tracking-tight text-text text-center select-none leading-snug">
                Почати<br />зі схеми
              </div>

              <!-- Schematic mini loop icon (elongated vertical route track) -->
              <svg width="112" height="82" viewBox="0 0 112 82" fill="none" class="my-auto overflow-visible">
                <rect x="36" y="8" width="40" height="66" rx="20"
                      :stroke="form.initialView === 'canvas' ? form.color : 'var(--color-ios-label)'"
                      stroke-width="5"
                      class="transition-colors duration-200" />
                <rect v-if="form.transportType === 'bus'" x="36" y="8" width="40" height="66" rx="20"
                      stroke="var(--color-on-solid)" stroke-width="1.8" />
                <circle cx="56" cy="8" r="5.5" fill="white"
                        stroke="var(--color-ink-900)"
                        stroke-width="3" />
                <circle cx="56" cy="74" r="5.5" fill="white"
                        stroke="var(--color-ink-900)"
                        stroke-width="3" />
                <circle cx="76" cy="41" r="3.2" fill="white"
                        :stroke="form.initialView === 'canvas' ? form.color : 'var(--color-ios-label)'"
                        stroke-width="2.3"
                        class="transition-colors duration-200" />
              </svg>

              <button type="button"
                      @click.stop="form.initialView === 'canvas' ? handleFinish() : (form.initialView = 'canvas')"
                      class="w-28 h-7 rounded-full transition-all duration-200 flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95"
                      :class="form.initialView === 'canvas'
                        ? 'bg-accent-600 hover:bg-accent-700 text-on-solid shadow-md'
                        : 'bg-ios-separator text-text-secondary hover:bg-ink-300'">
                <span>{{ form.initialView === 'canvas' ? 'Обрано ✓' : 'Обрати' }}</span>
              </button>
            </div>

            <!-- Start from Table Card -->
            <div @click="form.initialView = 'table'"
                 @dblclick="form.initialView = 'table'; handleFinish()"
                 class="flex-1 flex flex-col items-center justify-between p-6 h-[220px] rounded-[28px] cursor-pointer transition-all duration-200 border-2"
                 :class="form.initialView === 'table'
                   ? 'bg-surface shadow-sm border-accent-500'
                   : 'bg-ios-fill border-transparent hover:bg-surface-pressed/60'">
              <div class="text-base font-bold italic tracking-tight text-text text-center select-none leading-snug">
                Почати<br />з таблиці
              </div>

              <!-- Table view mini schematic -->
              <svg width="124" height="72" viewBox="0 0 124 72" fill="none" class="my-auto overflow-visible">
                <!-- Left spine deck -->
                <rect x="10" y="9" width="52" height="54" rx="10" fill="white" stroke="var(--color-ink-300)" stroke-width="1.5" />
                <line x1="10" y1="27" x2="62" y2="27" stroke="var(--color-ink-200)" stroke-width="1.2" />
                <line x1="10" y1="45" x2="62" y2="45" stroke="var(--color-ink-200)" stroke-width="1.2" />
                <!-- Spine rail & dots -->
                <line x1="21" y1="18" x2="21" y2="54"
                      :stroke="form.initialView === 'table' ? form.color : 'var(--color-ios-label)'"
                      stroke-width="4" stroke-linecap="round"
                      class="transition-colors duration-200" />
                <circle cx="21" cy="18" r="3" fill="white" stroke="var(--color-ink-900)" stroke-width="1.8" />
                <circle cx="21" cy="36" r="2.2" fill="white"
                        :stroke="form.initialView === 'table' ? form.color : 'var(--color-ios-label)'"
                        stroke-width="1.5" />
                <circle cx="21" cy="54" r="3" fill="white" stroke="var(--color-ink-900)" stroke-width="1.8" />
                <!-- Mini row labels -->
                <rect x="29" y="16" width="24" height="4" rx="2" fill="var(--color-ink-300)" />
                <rect x="29" y="34" width="20" height="4" rx="2" fill="var(--color-ink-300)" />
                <rect x="29" y="52" width="25" height="4" rx="2" fill="var(--color-ink-300)" />
                <!-- Right intervals grid -->
                <rect x="68" y="9" width="46" height="54" rx="10" fill="white" stroke="var(--color-ink-300)" stroke-width="1.5" />
                <line x1="91" y1="9" x2="91" y2="63" stroke="var(--color-ink-200)" stroke-width="1.2" />
                <line x1="68" y1="27" x2="114" y2="27" stroke="var(--color-ink-200)" stroke-width="1.2" />
                <line x1="68" y1="45" x2="114" y2="45" stroke="var(--color-ink-200)" stroke-width="1.2" />
                <rect x="74" y="15.5" width="11" height="5" rx="2.5" fill="var(--color-ink-400)" />
                <rect x="97" y="15.5" width="11" height="5" rx="2.5" fill="var(--color-ink-400)" />
                <rect x="74" y="33.5" width="11" height="5" rx="2.5" fill="var(--color-ink-400)" />
                <rect x="97" y="33.5" width="11" height="5" rx="2.5" fill="var(--color-ink-300)" />
                <rect x="74" y="51.5" width="11" height="5" rx="2.5" fill="var(--color-ink-400)" />
                <rect x="97" y="51.5" width="11" height="5" rx="2.5" fill="var(--color-ink-400)" />
              </svg>

              <button type="button"
                      @click.stop="form.initialView === 'table' ? handleFinish() : (form.initialView = 'table')"
                      class="w-28 h-7 rounded-full transition-all duration-200 flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95"
                      :class="form.initialView === 'table'
                        ? 'bg-accent-600 hover:bg-accent-700 text-on-solid shadow-md'
                        : 'bg-ios-separator text-text-secondary hover:bg-ink-300'">
                <span>{{ form.initialView === 'table' ? 'Обрано ✓' : 'Обрати' }}</span>
              </button>
            </div>
          </div>
        </transition>
      </div>

      <!-- ════════════════════════════════════════
           PAGINATION DOTS (5 Steps)
      ════════════════════════════════════════ -->
      <div class="flex items-center justify-center gap-1.5 mt-8">
        <button v-for="s in TOTAL_STEPS" :key="s"
                type="button"
                @click="goToStep(s)"
                class="transition-all duration-400 ease-out cursor-pointer"
                :class="currentStep === s
                  ? 'w-7 h-2 rounded-full bg-ink-400/90 shadow-2xs'
                  : 'w-2 h-2 rounded-full bg-ink-300/80 hover:bg-ink-400 hover:scale-125'"
                :title="`Крок ${s}`" />
      </div>

      <!-- Action Navigation Row (Steps 2..5) with smooth fade -->
      <div class="min-h-[44px] mt-4 flex items-center justify-center w-full">
        <transition name="wizard-actions" mode="out-in">
          <div v-if="currentStep > 1" class="flex items-center justify-center gap-4 w-full">
            <button type="button"
                    @click="handleBack"
                    class="text-xs font-bold text-text-subtle hover:text-text-body px-3 py-1.5 transition-colors cursor-pointer active:scale-95">
              ← Назад
            </button>

            <!-- Next button for Steps 2..4 -->
            <button v-if="currentStep < TOTAL_STEPS"
                    type="button"
                    @click="handleNext"
                    class="text-xs font-bold text-text-body hover:text-ink-black bg-surface-hover hover:bg-surface-pressed/80 px-5 py-2 rounded-full transition-all duration-200 cursor-pointer flex items-center gap-1.5 active:scale-95">
              <span>Далі</span>
              <span>→</span>
            </button>

            <!-- Final Submit button for Step 5 -->
            <button v-else
                    type="button"
                    @click="handleFinish"
                    class="text-xs font-bold text-on-solid px-5 py-2 rounded-full shadow-xs hover:opacity-95 active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-1.5"
                    :style="{ backgroundColor: form.color }">
              <span>{{ form.initialView === 'table' ? 'Почати з таблиці' : 'Почати зі схеми' }}</span>
              <span>✓</span>
            </button>
          </div>
        </transition>
      </div>

    </div>
  </div>
</template>

<script setup>
import { DEFAULT_ROUTE_COLOR, ROUTE_PRESET_COLORS } from '@/theme/routeColors'
import SvgIcon from '@/components/ui/SvgIcon.vue'
import { ref, reactive, computed } from 'vue';
import { isColorUnreadableOnWhite } from '../utils/colorContrast.js';

const emit = defineEmits(['create', 'cancel']);

const TOTAL_STEPS = 5;
const currentStep = ref(1);
const slideDirection = ref('forward');

const stepTitles = [
  'Тип транспорту',
  'Номер та колір маршруту',
  'Часовий діапазон',
  'Кінцеві станції',
  'З чого почати'
];

const stepSubtitles = [
  'Оберіть вид рухомого складу для створення схеми',
  'Задайте числовий номер, літеру та фірмовий колір',
  'Вкажіть межі першого часового проміжку доби',
  'Оберіть конфігурацію кінцевих точок та їх назви',
  'Оберіть початковий вигляд для роботи з маршрутом'
];

const presetColors = ROUTE_PRESET_COLORS;

const form = reactive({
  transportType: 'trolleybus',
  number: '1',
  letter: 'А',
  color: DEFAULT_ROUTE_COLOR,
  timeStart: '06:00',
  timeEnd: '09:00',
  intervalMin: 15,
  intervalMax: 20,
  travelTime: 40,
  terminiCount: 2,
  terminus1Name: 'Кінцева 1',
  terminus2Name: 'Кінцева 2',
  initialView: 'canvas'
});

const isCustomColor = computed(() => {
  return !presetColors.some(c => c.toLowerCase() === form.color.toLowerCase());
});

const isSelectedColorLowContrast = computed(() => {
  return isColorUnreadableOnWhite(form.color);
});

function selectTransport(type) {
  // Purely visual selection, no auto-advance!
  form.transportType = type;
}

function confirmStep1() {
  slideDirection.value = 'forward';
  currentStep.value = 2;
}

function handleBack() {
  if (currentStep.value > 1) {
    slideDirection.value = 'backward';
    currentStep.value--;
  } else {
    emit('cancel');
  }
}

function handleNext() {
  if (currentStep.value === 1) {
    confirmStep1();
  } else if (currentStep.value < TOTAL_STEPS) {
    slideDirection.value = 'forward';
    currentStep.value++;
  } else {
    handleFinish();
  }
}

function handleFinish() {
  emit('create', { ...form });
}

function goToStep(s) {
  if (s >= 1 && s <= TOTAL_STEPS && s !== currentStep.value) {
    slideDirection.value = s > currentStep.value ? 'forward' : 'backward';
    currentStep.value = s;
  }
}
</script>

<style scoped>
/* ────────── Forward transition (Slide Left with soft blur & scale) ────────── */
.wizard-slide-forward-enter-active,
.wizard-slide-forward-leave-active,
.wizard-slide-backward-enter-active,
.wizard-slide-backward-leave-active {
  transition: opacity 0.34s cubic-bezier(0.25, 1, 0.5, 1),
              transform 0.34s cubic-bezier(0.25, 1, 0.5, 1),
              filter 0.34s cubic-bezier(0.25, 1, 0.5, 1);
  will-change: opacity, transform, filter;
}

.wizard-slide-forward-enter-from {
  opacity: 0;
  transform: translateX(36px) scale(0.98);
  filter: blur(4px);
}
.wizard-slide-forward-leave-to {
  opacity: 0;
  transform: translateX(-36px) scale(0.98);
  filter: blur(4px);
}

/* ────────── Backward transition (Slide Right with soft blur & scale) ────────── */
.wizard-slide-backward-enter-from {
  opacity: 0;
  transform: translateX(-36px) scale(0.98);
  filter: blur(4px);
}
.wizard-slide-backward-leave-to {
  opacity: 0;
  transform: translateX(36px) scale(0.98);
  filter: blur(4px);
}

/* ────────── Title soft crossfade & glide ────────── */
.wizard-title-enter-active,
.wizard-title-leave-active {
  transition: opacity 0.28s cubic-bezier(0.25, 1, 0.5, 1),
              transform 0.28s cubic-bezier(0.25, 1, 0.5, 1);
}
.wizard-title-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.wizard-title-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* ────────── Action buttons fade ────────── */
.wizard-actions-enter-active,
.wizard-actions-leave-active {
  transition: opacity 0.24s ease-out, transform 0.24s ease-out;
}
.wizard-actions-enter-from,
.wizard-actions-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

/* ────────── Schematic Line Drive Animation ("шо б до кінця доїхала") ────────── */
.drive-line {
  stroke-dasharray: 120;
  stroke-dashoffset: 0;
  animation: driveLineAnim 0.75s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.drive-circle {
  transform-origin: 118px 18px;
  animation: popCircleAnim 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) 0.52s backwards;
}

@keyframes driveLineAnim {
  from {
    stroke-dashoffset: 120;
    opacity: 0.2;
  }
  to {
    stroke-dashoffset: 0;
    opacity: 1;
  }
}

@keyframes popCircleAnim {
  0% {
    transform: scale(0.4);
    opacity: 0;
  }
  70% {
    transform: scale(1.18);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

div:hover > svg .drive-line {
  animation: driveLineAnim 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
div:hover > svg .drive-circle {
  animation: popCircleAnim 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) 0.4s backwards;
}
</style>