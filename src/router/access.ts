import type { UserInfo } from '@/api/user'

export type DashboardPermission = 'maintainer' | 'developer' | 'full-admin'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    permission?: DashboardPermission
    title?: string
    icon?: string
  }
}

export function hasDashboardPermission(user: UserInfo | null, permission?: DashboardPermission) {
  if (permission === 'developer') return user?.IsLicensedDeveloper === true
  return !permission || (
    user?.IsMaintainer === true && (permission !== 'full-admin' || user.IsLicensedDeveloper === true)
  )
}
