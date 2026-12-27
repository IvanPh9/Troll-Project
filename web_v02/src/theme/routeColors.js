// Кольори маршрутів — це ДАНІ, а не тема: колір обирає користувач у майстрі,
// він зберігається в БД і бере участь в обчисленнях (контраст тексту, Leaflet).
// Тому тут hex, а не CSS-змінні з tokens.css, і в темній темі вони не змінюються.

/** Колір маршруту за замовчуванням (Royal Blue) */
export const DEFAULT_ROUTE_COLOR = '#1D43EF'

/** Готові кольори в майстрі створення маршруту */
export const ROUTE_PRESET_COLORS = [
  '#1D43EF', // Royal Blue
  '#10B981', // Emerald Green
  '#8B5CF6', // Purple
  '#EF4444', // Red
  '#F59E0B', // Orange/Amber
  '#06B6D4', // Cyan
  '#EC4899', // Pink
  '#374151'  // Dark Charcoal
]
