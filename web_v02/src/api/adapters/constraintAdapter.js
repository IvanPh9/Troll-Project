/**
 * Адаптер для глобальних констант системи (ER-таблиця `globalconstraints`).
 */

export function constraintFromJson(dto) {
  if (!dto) return null
  return {
    constraintCode: String(dto.constraintCode ?? dto.constraintcode ?? ''),
    value: Number(dto.value ?? 0),
    unit: dto.unit || 'min',
    description: dto.description || ''
  }
}

export function constraintToJson(constraint) {
  if (!constraint) return null
  return {
    constraintCode: String(constraint.constraintCode || '').trim(),
    value: Number(constraint.value ?? 0),
    unit: constraint.unit || 'min',
    description: String(constraint.description || '').trim()
  }
}

export function constraintsListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(constraintFromJson).filter(Boolean)
}
