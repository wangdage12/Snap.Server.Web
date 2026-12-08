<template>
  <el-dialog v-model="visible" title="生成分享链接" width="min(520px, 94vw)" destroy-on-close>
    <div class="share-form">
      <el-form label-position="top">
        <el-form-item label="分享存档">
          <el-input :model-value="archive" readonly />
        </el-form-item>
        <el-form-item v-if="type === 'gacha'" label="记录时间">
          <el-date-picker
            v-model="dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            format="YYYY-MM-DD HH:mm"
            clearable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="链接有效期">
          <el-select v-model="expireDays" style="width: 100%">
            <el-option label="1 天" :value="1" />
            <el-option label="7 天" :value="7" />
            <el-option label="14 天" :value="14" />
            <el-option label="30 天" :value="30" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert v-if="shareUrl" type="success" :closable="false" title="分享链接已生成" />
      <el-input v-if="shareUrl" v-model="shareUrl" readonly class="share-url">
        <template #append>
          <el-button @click="copyLink">复制</el-button>
        </template>
      </el-input>
    </div>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" :loading="loading" @click="generateLink">生成链接</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { createShareApi, type ShareType } from '@/api/share'

const props = defineProps<{ type: ShareType; archive: string }>()
const visible = defineModel<boolean>({ required: true })
const dateRange = ref<[Date, Date] | null>(null)
const expireDays = ref(7)
const loading = ref(false)
const shareUrl = ref('')

const canGenerate = computed(() => Boolean(props.archive))

watch(visible, (opened) => {
  if (opened) {
    shareUrl.value = ''
    dateRange.value = null
    expireDays.value = 7
  }
})

async function generateLink() {
  if (!canGenerate.value) return
  loading.value = true
  try {
    const endTime = dateRange.value ? new Date(dateRange.value[1]) : undefined
    endTime?.setSeconds(59, 999)
    const result = await createShareApi({
      Type: props.type,
      Archive: props.archive,
      ExpireDays: expireDays.value,
      ...(props.type === 'gacha' && dateRange.value
        ? { StartTime: dateRange.value[0].toISOString(), EndTime: endTime?.toISOString() }
        : {}),
    })
    shareUrl.value = result.Url
  } finally {
    loading.value = false
  }
}

async function copyLink() {
  if (!shareUrl.value) return
  await navigator.clipboard.writeText(shareUrl.value)
  ElMessage.success('已复制分享链接')
}
</script>

<style scoped>
.share-form :deep(.el-form-item) {
  display: block;
  margin-bottom: 18px;
}

.share-url {
  margin-top: 12px;
}
</style>
