/**
 * Рольова модель доступу (RBAC) на рівні фронтенду.
 *
 * Права перевіряються в трьох місцях:
 * - роутер (meta.permission) — не пускає на сторінку;
 * - інтерфейс (authStore.can) — ховає пункти меню / кнопки;
 * - REST-заглушка (assertMockPermission) — імітує 403 від майбутнього бекенду.
 *
 * Розмежування запроваджується поступово: поки що адміністраторові
 * належать керування обліковими записами користувачів і режимами роботи.
 */

export const PERMISSIONS = Object.freeze({
  USERS_MANAGE: 'users.manage',
  WORK_MODES_MANAGE: 'workmodes.manage'
})

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DISPATCHER: 'dispatcher',
  DRIVER: 'driver'
})

export const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: 'Адміністратор',
  [ROLES.DISPATCHER]: 'Диспетчер',
  [ROLES.DRIVER]: 'Водій'
})

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: [PERMISSIONS.USERS_MANAGE, PERMISSIONS.WORK_MODES_MANAGE],
  [ROLES.DISPATCHER]: [],
  [ROLES.DRIVER]: []
})

export function hasPermission(role, permission) {
  if (!permission) return true
  return (ROLE_PERMISSIONS[role] || []).includes(permission)
}
