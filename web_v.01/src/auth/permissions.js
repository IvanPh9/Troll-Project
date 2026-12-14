/**
 * Перелік прав доступу (permissions) та матриця ролей системи.
 */

export const PERMISSIONS = {
  WORK_MODES_MANAGE: 'workmodes.manage'
}

export const ROLE_PERMISSIONS = {
  admin: [PERMISSIONS.WORK_MODES_MANAGE],
  dispatcher: [],
  driver: []
}

/**
 * Перевіряє, чи має вказана роль необхідне право доступу.
 * @param {string} role
 * @param {string} permission
 * @returns {boolean}
 */
export function hasPermission(role, permission) {
  if (!role || !permission) return false
  if (role === 'admin') return true
  const allowed = ROLE_PERMISSIONS[role]
  return Array.isArray(allowed) && allowed.includes(permission)
}
