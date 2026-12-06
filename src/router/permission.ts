import router from './index'
import { START_LOCATION } from 'vue-router'
import { hasDashboardPermission } from './access'
import { useUserStore } from '@/stores/user'

router.beforeEach(async (to, from) => {
  if (!to.meta.requiresAuth) return

  const userStore = useUserStore()
  if (!userStore.token) return '/login'

  if (!userStore.userInfo || to.meta.permission) {
    try {
      await userStore.fetchUserInfo(true)
    } catch {
      if (!userStore.token) return '/login'
      if (from === START_LOCATION || from.name === 'dashboard-unavailable') {
        return { name: 'dashboard-unavailable', query: { retry: to.fullPath }, replace: true }
      }
      return false
    }
  }

  if (!hasDashboardPermission(userStore.userInfo, to.meta.permission)) {
    return '/dashboard/home'
  }
})
