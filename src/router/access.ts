import type { UserInfo } from '@/api/user'

export type DashboardPermission = 'maintainer' | 'full-admin'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    permission?: DashboardPermission
    title?: string
    icon?: string
  }
}

export function hasDashboardPermission(user: UserInfo | null, permission?: DashboardPermission) {
  return !permission || (
    user?.IsMaintainer === true && (permission !== 'full-admin' || user.IsLicensedDeveloper === true)
  )
}
