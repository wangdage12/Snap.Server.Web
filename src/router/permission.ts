import router from './index'
import { hasDashboardPermission } from './access'
import { useUserStore } from '@/stores/user'

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return

  const userStore = useUserStore()
  if (!userStore.token) return '/login'

  if (!userStore.userInfo || to.meta.permission) {
    try {
      await userStore.fetchUserInfo()
    } catch {
      return userStore.token ? false : '/login'
    }
  }

  if (!hasDashboardPermission(userStore.userInfo, to.meta.permission)) {
    return '/dashboard/home'
  }
})
