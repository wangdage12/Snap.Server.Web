<template>
  <div class="metadata-management" v-loading="loading">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <strong>发布状态</strong>
          <div>
            <el-button :loading="refreshing" :disabled="saving || syncing" @click="refreshStatus">刷新</el-button>
            <el-button type="primary" :disabled="!status?.settings.repository_url || syncPending || saving || refreshing"
              :loading="syncing" @click="startSync">
              立即同步
            </el-button>
          </div>
        </div>
      </template>
      <el-alert v-if="status?.error" :title="status.error" type="error" show-icon :closable="false" class="sync-error" />
      <el-descriptions :column="1" border>
        <el-descriptions-item label="同步状态">
          <el-tag :type="statusLabel.type">{{ statusLabel.label }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="上次同步尝试">
          {{ status?.last_attempt ? formatTime(status.last_attempt * 1000) : '—' }}
        </el-descriptions-item>
        <el-descriptions-item label="最近成功同步">{{ formatTime(status?.last_success_at) }}</el-descriptions-item>
        <el-descriptions-item label="已发布版本">
          <code v-if="status?.publication" class="version">{{ status.publication.version }}</code>
          <span v-else>暂无发布</span>
        </el-descriptions-item>
        <el-descriptions-item label="发布时间">{{ formatTime(status?.publication?.published_at) }}</el-descriptions-item>
        <el-descriptions-item v-if="status?.publication" label="ZIP 文件">
          <el-link :href="downloadUrl" target="_blank" rel="noopener" type="primary">下载 ZIP</el-link>
          <span class="file-size">{{ (status.publication.size / 1024 / 1024).toFixed(2) }} MiB</span>
        </el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card v-if="form" shadow="never">
      <template #header><strong>同步与缓存设置</strong></template>
      <el-form :model="form" label-position="top" @submit.prevent="saveSettings">
        <div class="form-grid">
          <el-form-item label="Git 仓库地址">
            <el-input v-model.trim="form.repository_url" placeholder="https://example.com/Snap.Metadata.git" />
          </el-form-item>
          <el-form-item label="Git 分支">
            <el-input v-model.trim="form.branch" maxlength="200" />
          </el-form-item>
          <el-form-item label="定时同步">
            <el-switch v-model="form.auto_sync" />
          </el-form-item>
          <el-form-item label="同步间隔（分钟）">
            <el-input-number v-model="form.interval_minutes" :min="1" :max="10080" :precision="0" />
          </el-form-item>
          <el-form-item label="ZIP 下载地址前缀">
            <el-input v-model.trim="form.cdn_base_url" placeholder="留空使用当前服务器" />
          </el-form-item>
          <el-form-item label="更新查询缓存（秒）">
            <el-input-number v-model="form.manifest_cache_seconds" :min="0" :max="3600" :precision="0" />
          </el-form-item>
        </div>
        <el-button type="primary" native-type="submit" :loading="saving" :disabled="syncPending || syncing || refreshing">
          保存设置
        </el-button>
      </el-form>
    </el-card>
    <GitMetadataMirrors />
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import GitMetadataMirrors from './GitMetadataMirrors.vue'
import {
  getMetadataStatusApi, saveMetadataSettingsApi, syncMetadataApi, type MetadataSettings, type MetadataStatus,
} from '@/api/metadata'

const status = ref<MetadataStatus>()
const form = ref<MetadataSettings>()
const loading = ref(false)
const refreshing = ref(false)
const saving = ref(false)
const syncing = ref(false)
let poll: ReturnType<typeof setTimeout> | undefined
let active = true

const states = {
  idle: { label: '待同步', type: 'info' },
  queued: { label: '等待同步', type: 'warning' },
  running: { label: '同步中', type: 'warning' },
  succeeded: { label: '同步成功', type: 'success' },
  failed: { label: '同步失败', type: 'danger' },
} as const
const statusLabel = computed(() => states[status.value?.sync_status ?? 'idle'])
const syncPending = computed(() => status.value?.sync_status === 'queued' || status.value?.sync_status === 'running')
const downloadUrl = computed(() => {
  const filename = `${status.value?.publication?.sha256}.zip`
  const origin = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
  return `${status.value?.settings.cdn_base_url || `${origin}/metadata/zip`}/${filename}`
})
const timeFormatter = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'medium' })

function formatTime(value?: string | number) {
  return value ? timeFormatter.format(new Date(value)) : '—'
}

function updateStatus(result: MetadataStatus) {
  if (!active) return
  status.value = result
  form.value ??= { ...result.settings }
  scheduleStatusRefresh()
}

function scheduleStatusRefresh() {
  if (!active) return
  clearTimeout(poll)
  poll = setTimeout(refreshStatus, syncPending.value ? 2000 : 15000)
}

async function refreshStatus() {
  if (!active || refreshing.value) return
  if (saving.value || syncing.value) {
    scheduleStatusRefresh()
    return
  }
  clearTimeout(poll)
  refreshing.value = true
  loading.value = !status.value
  try {
    updateStatus(await getMetadataStatusApi())
  } catch {
    scheduleStatusRefresh()
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

async function saveSettings() {
  if (!form.value || saving.value || syncPending.value || syncing.value || refreshing.value) return
  saving.value = true
  try {
    const result = await saveMetadataSettingsApi(form.value)
    form.value = { ...result.settings }
    updateStatus(result)
    ElMessage.success('元数据设置已保存')
  } catch {
    // 请求层显示服务端错误。
  } finally {
    saving.value = false
  }
}

async function startSync() {
  if (saving.value || syncing.value || refreshing.value || syncPending.value) return
  syncing.value = true
  try {
    updateStatus(await syncMetadataApi())
  } catch {
    // 请求层显示服务端错误。
  } finally {
    syncing.value = false
  }
}

onMounted(refreshStatus)
onUnmounted(() => {
  active = false
  clearTimeout(poll)
})
</script>

<style scoped>
.metadata-management {
  display: grid;
  gap: 20px;
  max-width: 960px;
  padding: 24px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  column-gap: 24px;
}

.sync-error {
  margin-bottom: 16px;
  overflow-wrap: anywhere;
}

.version {
  overflow-wrap: anywhere;
}

.file-size {
  margin-left: 8px;
  color: var(--el-text-color-secondary);
}
</style>
