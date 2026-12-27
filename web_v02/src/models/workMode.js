/**
 * Режим роботи водіїв (`workmodes` + `shiftintervals` на ER-діаграмі).
 *
 * Правила валідації дублюються в REST-заглушці — так само їх має перевіряти бекенд.
 */

export const MAX_MODE_CODE_LENGTH = 10
export const MODE_CODE_PATTERN = /^[\p{L}\d-]+$/u
export const MIN_NAME_LENGTH = 2
export const MAX_NAME_LENGTH = 50
export const MAX_DESCRIPTION_LENGTH = 200
export const MIN_DRIVERS = 1
export const MAX_LUNCHES = 3
export const MAX_LUNCH_DURATION = 480 // хв
export const MAX_BREAK_DURATION = 60 // хв
export const MAX_SHIFTS = 4
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

const isInt = v => Number.isInteger(Number(v)) && String(v).trim() !== ''
const toMinutes = t => {
  const [h, m] = String(t).split(':').map(Number)
  return h * 60 + m
}

/** Порожній режим для форми створення. */
export function createEmptyWorkMode() {
  return {
    id: null,
    modeCode: '',
    name: '',
    description: '',
    driversCount: 1,
    isLunchRequired: true,
    lunchesCount: 1,
    minLunchDuration: 45,
    maxLunchDuration: 60,
    minBreakDuration: 3,
    shiftIntervals: [{ shiftIntervalId: null, shiftNumber: 1, startTime: '05:00', endTime: '14:00' }]
  }
}

/**
 * Перевіряє режим. Повертає { isValid, errors }, де errors — { поле: повідомлення }.
 * Помилки інтервалів змін: `shifts` (загальна) та `shift-<index>` (конкретний рядок).
 *
 * @param mode           режим з форми
 * @param existingModes  інші режими — для перевірки унікальності коду
 */
export function validateWorkMode(mode, existingModes = []) {
  const errors = {}

  const code = String(mode.modeCode ?? '').trim()
  if (!code) errors.modeCode = 'Вкажіть код режиму'
  else if (code.length > MAX_MODE_CODE_LENGTH) errors.modeCode = `Не довше ${MAX_MODE_CODE_LENGTH} символів`
  else if (!MODE_CODE_PATTERN.test(code)) errors.modeCode = 'Лише літери, цифри та дефіс'
  else if (existingModes.some(m =>
    String(m.id) !== String(mode.id) && String(m.modeCode).trim().toLowerCase() === code.toLowerCase()
  )) errors.modeCode = 'Режим з таким кодом уже існує'

  const name = String(mode.name ?? '').trim()
  if (name.length < MIN_NAME_LENGTH) errors.name = 'Вкажіть назву (від 2 символів)'
  else if (name.length > MAX_NAME_LENGTH) errors.name = `Не довше ${MAX_NAME_LENGTH} символів`

  if (String(mode.description ?? '').trim().length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Не довше ${MAX_DESCRIPTION_LENGTH} символів`
  }

  const drivers = Number(mode.driversCount)
  if (!isInt(mode.driversCount) || drivers < MIN_DRIVERS) {
    errors.driversCount = 'Ціле число, не менше 1'
  }

  if (mode.isLunchRequired) {
    const lunches = Number(mode.lunchesCount)
    if (!isInt(mode.lunchesCount) || lunches < 1 || lunches > MAX_LUNCHES) {
      errors.lunchesCount = `Від 1 до ${MAX_LUNCHES}`
    }
    const minL = Number(mode.minLunchDuration)
    const maxL = Number(mode.maxLunchDuration)
    if (!isInt(mode.minLunchDuration) || minL < 1 || minL > MAX_LUNCH_DURATION) {
      errors.minLunchDuration = `Від 1 до ${MAX_LUNCH_DURATION} хв`
    }
    if (!isInt(mode.maxLunchDuration) || maxL < 1 || maxL > MAX_LUNCH_DURATION) {
      errors.maxLunchDuration = `Від 1 до ${MAX_LUNCH_DURATION} хв`
    }
    if (!errors.minLunchDuration && !errors.maxLunchDuration && minL > maxL) {
      errors.maxLunchDuration = 'Не менше за мінімальну'
    }
  }

  const minBreak = Number(mode.minBreakDuration)
  if (!isInt(mode.minBreakDuration) || minBreak < 0 || minBreak > MAX_BREAK_DURATION) {
    errors.minBreakDuration = `Від 0 до ${MAX_BREAK_DURATION} хв`
  }

  const shifts = Array.isArray(mode.shiftIntervals) ? mode.shiftIntervals : []
  if (shifts.length === 0) {
    errors.shifts = 'Додайте хоча б одну зміну'
  } else if (shifts.length > MAX_SHIFTS) {
    errors.shifts = `Не більше ${MAX_SHIFTS} змін`
  }

  let prevEnd = null
  shifts.forEach((si, idx) => {
    const key = `shift-${idx}`
    if (!TIME_PATTERN.test(si.startTime) || !TIME_PATTERN.test(si.endTime)) {
      errors[key] = 'Вкажіть час у форматі ГГ:ХХ'
      prevEnd = null
      return
    }
    const start = toMinutes(si.startTime)
    const end = toMinutes(si.endTime)
    if (start >= end) {
      errors[key] = 'Початок має бути раніше за кінець'
    } else if (prevEnd !== null && start < prevEnd) {
      errors[key] = 'Перетинається з попередньою зміною'
    }
    prevEnd = end
  })

  return { isValid: Object.keys(errors).length === 0, errors }
}

/** Нормалізує режим перед збереженням: обрізає рядки, нумерує зміни, обнуляє обіди, якщо вони не обов'язкові. */
export function normalizeWorkMode(mode) {
  const isLunchRequired = Boolean(mode.isLunchRequired)
  return {
    ...mode,
    modeCode: String(mode.modeCode ?? '').trim(),
    name: String(mode.name ?? '').trim(),
    description: String(mode.description ?? '').trim(),
    driversCount: Number(mode.driversCount),
    isLunchRequired,
    lunchesCount: isLunchRequired ? Number(mode.lunchesCount) : 0,
    minLunchDuration: Number(mode.minLunchDuration),
    maxLunchDuration: Number(mode.maxLunchDuration),
    minBreakDuration: Number(mode.minBreakDuration),
    shiftIntervals: (mode.shiftIntervals || []).map((si, idx) => ({
      ...si,
      shiftNumber: idx + 1
    }))
  }
}

// === Кількість випусків маршруту за режимами (route.workModeCounts) ===

/** Маршрути, збережені до появи workModeCounts, показувались із такими значеннями. */
export const LEGACY_WORK_MODE_COUNTS = Object.freeze({ 1: 1, 2: 2, 3: 5 })

/**
 * Будує { [modeId]: кількість } для поточного списку режимів.
 * Режими, яких немає в source, отримують значення з fallback (або 0).
 * Ключі видалених режимів відкидаються.
 */
export function buildWorkModeCounts(modes, source = null, fallback = {}) {
  const result = {}
  ;(modes || []).forEach(m => {
    const raw = source && source[m.id] !== undefined ? source[m.id] : fallback[m.id]
    result[m.id] = Math.max(0, Math.floor(Number(raw) || 0))
  })
  return result
}

/** Початкові лічильники нового маршруту: 1 випуск у першому режимі, решта — 0. */
export function defaultWorkModeCounts(modes) {
  const first = (modes || [])[0]
  return buildWorkModeCounts(modes, null, first ? { [first.id]: 1 } : {})
}

/** Лічильники збереженого маршруту з урахуванням старих записів без workModeCounts. */
export function routeWorkModeCounts(route, modes) {
  return buildWorkModeCounts(modes, route?.workModeCounts || null, route?.workModeCounts ? {} : LEGACY_WORK_MODE_COUNTS)
}
