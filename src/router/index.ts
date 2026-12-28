import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import DefaultLayout from '@/layouts/DefaultLayout.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/dashboard-unavailable',
    name: 'dashboard-unavailable',
    component: () => import('@/views/dashboard/Unavailable.vue'),
    meta: { hidden: true }
  },
  {
    path: '/login',
    component: () => import('@/views/login/index.vue'),
    meta: { hidden: true }
  },
  {
    path: '/',
    component: () => import('@/views/home/index.vue'),
    meta: { hidden: true }
  },
  {
    path: '/download',
    component: () => import('@/views/download/index.vue'),
    meta: { hidden: true }
  },
  {
    path: '/share/:id',
    component: () => import('@/views/share/index.vue'),
    meta: { hidden: true }
  },
  {
    path: '/dashboard',
    component: DefaultLayout,
    meta: { requiresAuth: true },
    redirect: '/dashboard/home',
    children: [
      {
        path: 'home',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '首页', icon: 'House' },
      },
      {
        path: 'user',
        component: () => import('@/views/user/index.vue'),
        meta: { title: '用户管理', icon: 'User', permission: 'full-admin' },
      },
      {
        path: 'gacha-log',
        component: () => import('@/views/gacha-log/index.vue'),
        meta: { title: '祈愿记录', icon: 'TrendCharts' },
      },
      {
        path: 'achievement',
        component: () => import('@/views/achievement/index.vue'),
        meta: { title: '成就', icon: 'Trophy' },
      },
      {
        path: 'image-project',
        component: () => import('@/views/workspace/ImageProject.vue'),
        meta: { title: '图片资源', icon: 'Picture', permission: 'developer' },
      },
      {
        path: 'metadata-editor',
        component: () => import('@/views/workspace/MetadataEditor.vue'),
        meta: { title: '元数据编辑', icon: 'EditPen', permission: 'developer' },
      },
      {
        path: 'system',
        component: () => import('@/components/RouterViewPlaceholder.vue'),
        redirect: '/dashboard/system/metadata',
        meta: { title: '系统管理', icon: 'Setting', permission: 'maintainer' },
        children: [
          {
            path: 'menu',
            component: () => import('@/views/dashboard/index.vue'),
            meta: { title: '菜单管理', icon: 'Menu', permission: 'full-admin' },
          },
          {
            path: 'role',
            component: () => import('@/views/dashboard/index.vue'),
            meta: { title: '角色管理', icon: 'UserFilled', permission: 'full-admin' },
          },
          {
            path: 'announcement',
            component: () => import('@/views/announcement/index.vue'),
            meta: { title: '公告管理', icon: 'Bell' },
          },
          {
            path: 'download-manager',
            component: () => import('@/views/download-manager/index.vue'),
            meta: { title: '下载资源管理', icon: 'Download' },
          },
          {
            path: 'metadata',
            component: () => import('@/views/metadata/index.vue'),
            meta: { title: '元数据管理', icon: 'FolderOpened' },
          },
        ],
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
