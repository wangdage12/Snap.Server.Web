import axios from 'axios'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import router from '@/router'

declare module 'axios' {
  interface AxiosRequestConfig {
    fromNavigationGuard?: boolean
  }
}

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
})

/** 请求拦截：自动加 Token */
axiosInstance.interceptors.request.use((config) => {
  const url = config.url || ''
  const protectedRequest = (url.startsWith('/web-api/') && url !== '/web-api/login')
    || url === '/Passport/v2/UserInfo' || url.startsWith('/GachaLog/')
    || url.startsWith('/Achievement/') || url === '/Share/Create'
  if (protectedRequest) {
    const { token } = useUserStore()
    if (token) config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

/** 响应拦截：兼容 code / retcode */
axiosInstance.interceptors.response.use(
  (response: any) => {
    const res = response.data

    // 登录接口：code
    if ('code' in res) {
      if (res.code !== 0) {
        ElMessage.error(res.message || '请求失败')
        return Promise.reject(new Error(res.message || '请求失败'))
      }
      return res.data
    }

    // 用户信息接口：retcode
    if ('retcode' in res) {
      if (res.retcode !== 0) {
        ElMessage.error(res.message || '请求失败')
        return Promise.reject(new Error(res.message || '请求失败'))
      }
      return res.data
    }

    // 兜底
    return res
  },
  (error: any) => {
    // 处理401未授权错误
    if (error.response?.status === 401 && error.config?.headers?.get('Authorization')) {
      const userStore = useUserStore()
      if (error.config.headers.get('Authorization') === `Bearer ${userStore.token}`) {
        userStore.logout()
        if (router.currentRoute.value.meta.requiresAuth && !error.config.fromNavigationGuard) {
          void router.replace('/login')
        }
        ElMessage.error('登录已过期，请重新登录')
      }

      return Promise.reject(new Error('登录已过期'))
    }

    const message = error.response?.data?.message || error.message || '网络错误'
    ElMessage.error(message)
    return Promise.reject(new Error(message))
  }
)

export default axiosInstance
