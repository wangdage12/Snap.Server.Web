<template>
  <el-dialog
    :model-value="true"
    width="96%"
    top="3vh"
    class="editor-dialog"
    append-to-body
    :close-on-click-modal="false"
    :before-close="close"
    @closed="emit('close')"
  >
    <template #header>
      <strong class="path">{{ path }}</strong>
      <span v-if="detail"> · #{{ detail.id }} {{ detail.author }} · {{ status }}</span>
      <el-select
        v-else-if="variants.length > 1"
        :model-value="path"
        :disabled="busy"
        :loading="busy"
        style="margin-left: 12px; width: 108px"
        aria-label="切换文件语言"
        size="small"
        @change="switchLanguage"
      >
        <el-option v-for="file in variants" :key="file" :label="file.split('/')[1]" :value="file" />
      </el-select>
    </template>
    <div v-loading="busy" :inert="busy">
      <el-alert
        v-if="detail?.reviewed"
        :type="detail.status === 'approved' ? 'success' : 'info'"
        :closable="false"
        :title="
          detail.reviewer +
          ' · ' +
          new Date(detail.reviewed).toLocaleString() +
          ' · ' +
          (detail.comment || '未填写审核意见')
        "
      />
      <el-alert
        v-if="detail?.conflicts.length"
        type="warning"
        :closable="false"
        :title="'与基准冲突：' + detail.conflicts.join('、')"
      />
      <div class="bar">
        <el-radio-group v-model="mode">
          <el-radio-button value="tree">可视化</el-radio-button>
          <el-radio-button value="json">JSON 对比</el-radio-button>
          <el-radio-button value="preview">预览</el-radio-button>
        </el-radio-group>
        <span class="grow" />
        <el-button v-if="draft !== null" @click="downloadDraft">保存到本地</el-button>
        <el-button @click="input?.click()">导入 JSON</el-button>
        <input type="file" accept=".json,application/json" hidden ref="input" @change="importFile" />
        <el-button v-if="draft !== null" type="danger" plain @click="replace(null)">删除文件</el-button>
        <el-button v-else @click="replace('{}')">创建空对象</el-button>
      </div>
      <div class="bar">
        左侧
        <el-select v-model="selected" style="width: 180px">
          <el-option v-for="k of versions" :key="k" :label="labels[k]" :value="k" />
        </el-select>
        <el-tag v-if="before === null" type="info">文件不存在</el-tag>
        <span class="grow muted">{{
          mode === 'json'
            ? '悬停查看 ID 名称 · Ctrl+Space 补全字段或 ID'
            : '右侧为当前编辑结果 · 编辑数字时可按名称查找 ID'
        }}</span>
        <el-tag v-if="draft === null" type="danger">文件已删除</el-tag>
        <el-dropdown @command="loadVersion">
          <el-button>右侧载入版本 ▾</el-button>
          <template #dropdown
            ><el-dropdown-menu>
              <el-dropdown-item v-for="k of versions" :key="k" :command="k">{{ labels[k] }}</el-dropdown-item>
            </el-dropdown-menu></template
          >
        </el-dropdown>
      </div>
      <div class="canvas">
        <JsonDiff
          v-if="openedJson"
          v-show="mode === 'json'"
          :path="path"
          :lookup="lookup"
          :before="before"
          :after="draft"
          @update="draft = $event"
        />
        <div v-if="mode === 'preview'" class="preview">
          <pre>{{ before ?? '（文件不存在）' }}</pre>
          <pre>{{ formatted ?? '（文件已删除）' }}</pre>
        </div>
        <VisualDiff
          v-else-if="mode === 'tree' && !error"
          :key="selected + reset"
          :path="path"
          :lookup="lookup"
          :before="before"
          :after="draft"
          :label="labels[selected]"
          @update="draft = $event"
        />
        <el-alert
          v-if="mode !== 'json' && error"
          :title="error + '，请切换到 JSON 对比修正'"
          type="error"
          :closable="false"
        />
      </div>
      <div v-if="reviewing" class="bar">
        <el-input
          class="grow"
          v-model="comment"
          type="textarea"
          :rows="2"
          maxlength="4000"
          placeholder="审核意见将对所有开发者可见"
        />
        <el-checkbox v-if="detail?.conflicts.length" v-model="resolved">已处理基准冲突</el-checkbox>
        <el-button type="danger" plain @click="review('rejected')">丢弃变更</el-button>
        <el-button
          type="success"
          :disabled="!!detail?.conflicts.length && !resolved"
          @click="review('approved')"
          >通过右侧版本</el-button
        >
      </div>
      <div class="bar">
        <span class="grow muted">{{
          history
            ? '历史快照只读保存。可将右侧结果与当前文件重新对比后发起新变更。'
            : '提交后进入待审核列表，其他开发者也能查看。'
        }}</span>
        <el-button @click="close">关闭</el-button>
        <el-button v-if="history" type="primary" @click="reopen">与当前版本对比</el-button>
        <el-button v-else type="primary" @click="submit">{{
          detail ? '另存为新变更' : '提交审核'
        }}</el-button>
      </div>
    </div>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { metadata, type Content, type Detail, type Version } from '@/api/workspace'
import { pretty } from './json'
import type { Lookup } from './references'
import VisualDiff from './VisualDiff.vue'
const JsonDiff = defineAsyncComponent(() => import('./JsonDiff.vue'))
const props = defineProps<{
  path: string
  files: string[]
  lookup: Lookup
  seed?: string
  admin: boolean
  base: Content
  text: Content
  change?: Detail
  peer?: number
}>()
const emit = defineEmits<{
  close: []
  saved: []
  switch: [file: { path: string; base: Content; text: Content }]
}>()
const variants = computed(() => {
  const relative = props.path.split('/').slice(2).join('/')
  return relative ? props.files.filter((file) => file.split('/').slice(2).join('/') === relative) : []
})
async function switchLanguage(path: string) {
  if (path === props.path || busy.value) return
  await run(async () => {
    const file = await metadata.file(path)
    if (!mounted) return
    if (dirty.value && !(await confirmAction('切换语言将丢弃当前文件未提交的编辑，是否继续？'))) return
    if (mounted) emit('switch', { path, ...file })
  })
}
const labels: Record<Version, string> = {
  base: '对比基准',
  original: '提交时基准',
  submitted: '提交原稿',
  proposal: '待审稿',
  final: '审核结果',
  peer: '冲突稿 #' + props.peer,
}
const detail = shallowRef(props.change)
const history = computed(() => !!detail.value && detail.value.status !== 'pending')
const status = computed(
  () => ({ approved: '已通过', rejected: '已丢弃', pending: '待审核' })[detail.value?.status ?? 'pending'],
)
const reviewing = computed(() => props.admin && detail.value?.status === 'pending')
const base = ref(props.base),
  current = ref(props.text)
const selected = ref<Version>(props.peer ? 'peer' : 'base')
const versions = computed<Version[]>(() =>
  detail.value
    ? [
        'base',
        'proposal',
        'original',
        'submitted',
        ...(history.value ? ['final' as const] : []),
        ...(props.peer ? ['peer' as const] : []),
      ]
    : ['base'],
)
function version(key: Version) {
  return pretty(detail.value ? detail.value.texts[key] : current.value)
}
const initial = ref<Content>(
  detail.value
    ? version(history.value && detail.value.status === 'approved' ? 'final' : 'proposal')
    : (pretty(props.text) ?? props.seed ?? '{}'),
)
const draft = ref<Content>(initial.value),
  reset = ref(0)
const before = computed(() => version(selected.value))
const mode = ref<'tree' | 'json' | 'preview'>('tree')
const openedJson = ref(false)
watch(mode, (value) => {
  if (value === 'json') openedJson.value = true
})
const input = ref<HTMLInputElement>(),
  busy = ref(false),
  resolved = ref(false),
  comment = ref('')
const error = computed(() => {
  try {
    pretty(draft.value)
    return ''
  } catch (e) {
    return String(e)
  }
})
const formatted = computed(() => (error.value ? draft.value : pretty(draft.value)))
const dirty = computed(() => draft.value !== initial.value || !!comment.value || !!props.seed)
function confirmAction(message: string) {
  return ElMessageBox.confirm(message, '确认操作', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => true)
    .catch(() => false)
}
async function leave() {
  return !busy.value && (!dirty.value || (await confirmAction('关闭将丢弃未提交的编辑，是否继续？')))
}
async function close() {
  if (await leave()) emit('close')
}
onBeforeRouteLeave(leave)
function warn(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', warn))
let mounted = true
onBeforeUnmount(() => {
  mounted = false
  window.removeEventListener('beforeunload', warn)
})
async function replace(text: Content) {
  if (dirty.value && !(await confirmAction('覆盖右侧未提交的编辑？'))) return
  draft.value = text
  reset.value++
  resolved.value = false
}
function loadVersion(key: Version) {
  return replace(version(key))
}
function downloadDraft() {
  if (draft.value === null) return
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([draft.value], { type: 'application/json' }))
  link.download = props.path.split('/').pop()!
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
async function importFile() {
  const file = input.value?.files?.[0]
  if (!file) return
  input.value!.value = ''
  if (file.size > 64 * 1024 * 1024) return ElMessage.error('文件超过 64 MiB')
  await run(async () => {
    try {
      await replace(pretty(await file.text()))
    } catch (e) {
      ElMessage.error('JSON 无效：' + e)
    }
  })
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch {
    /* request interceptor reports errors */
  } finally {
    busy.value = false
  }
}
function reopen() {
  return run(async () => {
    const file = await metadata.file(props.path)
    current.value = file.text
    base.value = file.base
    initial.value = pretty(file.text)
    detail.value = undefined
    selected.value = 'base'
    reset.value++
  })
}
function submit() {
  if (error.value) return ElMessage.error(error.value)
  return run(async () => {
    if (draft.value === null && !(await confirmAction('提交删除该文件的申请？'))) return
    const id = await metadata.submit(props.path, base.value, draft.value)
    ElMessage.success('已提交变更 #' + id)
    emit('saved')
  })
}
function review(status: 'approved' | 'rejected') {
  const change = detail.value!
  if (status === 'approved' && error.value) return ElMessage.error(error.value)
  return run(async () => {
    if (
      !(await confirmAction(
        status === 'rejected'
          ? '丢弃此变更并保留审核记录？'
          : draft.value === null
            ? '确认通过删除该文件？'
            : '将右侧版本写入编辑区？',
      ))
    )
      return
    await metadata.review(change.id, base.value, status, comment.value, draft.value, resolved.value)
    ElMessage.success('审核结果已保存')
    emit('saved')
  })
}
</script>
<style scoped>
.preview {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}
.preview pre + pre {
  border-left: 1px solid var(--el-border-color);
  padding-left: 12px;
}
.el-alert {
  margin-bottom: 10px;
}
</style>
