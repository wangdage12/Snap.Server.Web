<template>
  <main class="unavailable">
    <el-result icon="warning" title="暂时无法打开后台" sub-title="无法获取账户资料，请稍后重试。">
      <template #extra>
        <el-button type="primary" :loading="retrying" @click="retry">重试</el-button>
        <el-button @click="router.replace('/')">返回主页</el-button>
      </template>
    </el-result>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const retrying = ref(false)

async function retry() {
  retrying.value = true
  try {
    const target = route.query.retry
    const path = typeof target === 'string' && target.startsWith('/') && router.resolve(target).meta.requiresAuth
      ? target
      : '/dashboard/home'
    await router.replace(path)
  } finally {
    retrying.value = false
  }
}
</script>

<style scoped>
.unavailable {
  min-height: 100dvh;
  display: grid;
  place-items: center;
}
</style>
