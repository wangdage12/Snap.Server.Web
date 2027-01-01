<template>
  <div class="workspace" v-loading="busy">
    <div class="bar">
      <div class="grow">
        <h2>元数据编辑</h2>
        <div class="muted">
          独立编辑区 · 修订 {{ catalog?.revision ?? 0 }} · 来源
          {{ catalog?.source?.slice(0, 12) ?? '尚未导入' }}
        </div>
      </div>
      <el-button @click="refresh()">刷新</el-button>
      <el-button v-if="pack && !exportState" @click="download(pack)"
        >再次下载 · {{ new Date(pack.expires * 1000).toLocaleString() }} 到期</el-button
      >
      <el-button
        type="primary"
        :loading="!!exportState"
        :disabled="!catalog?.files.length"
        @click="startExport"
        >{{ exportState || '打包并下载 ZIP' }}</el-button
      >
    </div>
    <div v-if="catalog?.latest && catalog.latest !== catalog.source" class="panel bar">
      <span class="grow"
        >有新的自动同步版本 <code>{{ catalog.latest.slice(0, 12) }}</code
        >，编辑区保持原版本。</span
      >
      <el-button v-if="admin" type="warning" @click="overwrite">覆盖编辑区</el-button>
    </div>
    <div class="panel">
      <el-tabs v-model="tab">
        <el-tab-pane label="元数据文件" name="files" />
        <el-tab-pane :label="'变更与审核 · ' + pending + ' 待审'" name="changes" />
      </el-tabs>
      <div class="bar tools">
        <el-select v-model="locale" style="width: 165px" placeholder="语言">
          <el-option label="所有语言" value="" />
          <el-option v-for="lang of languages" :key="lang" :label="lang" :value="lang" />
        </el-select>
        <el-input
          class="grow"
          clearable
          v-model="search"
          :placeholder="tab === 'files' ? '按文件名或目录搜索' : '按文件名、目录或变更描述搜索'"
        />
        <el-button v-if="tab === 'files'" type="primary" plain @click="create">新建文件</el-button>
      </div>
      <el-table
        v-if="tab === 'files'"
        :data="files.slice(start, start + size)"
        empty-text="暂无匹配文件，可新建 JSON 文件或等待导入同步版本"
      >
        <el-table-column label="语言" width="110"
          ><template #default="{ row }">{{ language(row) }}</template></el-table-column
        >
        <el-table-column label="文件路径" min-width="260">
          <template #default="{ row }"
            ><el-button class="path" type="primary" link @click="open(row)">{{ row }}</el-button></template
          >
        </el-table-column>
        <el-table-column label="待审" width="96"
          ><template #default="{ row }">{{ counts.get(row) || '—' }}</template></el-table-column
        >
        <el-table-column label="操作" width="140"
          ><template #default="{ row }">
            <el-button type="primary" link @click="open(row)">编辑 / 导入</el-button>
          </template></el-table-column
        >
      </el-table>
      <template v-else>
        <div class="bar tools">
          <el-radio-group v-model="status">
            <el-radio-button value="">全部</el-radio-button>
            <el-radio-button v-for="(label, key) of statuses" :key="key" :value="key">{{
              label
            }}</el-radio-button>
          </el-radio-group>
          <el-select v-model="author" clearable placeholder="开发者" style="width: 160px">
            <el-option v-for="[id, name] of authors" :key="id" :value="id" :label="name" />
          </el-select>
          <el-checkbox v-model="conflicts">仅冲突</el-checkbox>
          <el-select v-if="conflicts" v-model="other" clearable placeholder="与谁冲突" style="width: 160px">
            <el-option
              v-for="[id, name] of authors"
              :key="id"
              :value="id"
              :label="name"
              :disabled="id === author"
            />
          </el-select>
        </div>
        <el-table :data="changes.slice(start, start + size)" empty-text="暂无匹配变更">
          <el-table-column label="提交" min-width="210">
            <template #default="{ row }"
              ><strong class="username">#{{ row.id }} · {{ row.author }}</strong>
              <div class="muted">{{ new Date(row.created).toLocaleString() }}</div></template
            >
          </el-table-column>
          <el-table-column label="变更描述" min-width="200">
            <template #default="{ row }">
              <div v-if="row.description" class="change-description">{{ row.description }}</div>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="文件与冲突" min-width="260">
            <template #default="{ row }">
              <span class="path">{{ row.path }}</span>
              <div>
                <el-tag size="small" type="info">{{
                  row.proposal === null ? '删除' : row.base === null ? '新增' : '修改'
                }}</el-tag>
                <el-tag v-if="row.conflicts.length" type="warning" size="small"
                  >基准冲突 {{ row.conflicts.length }}</el-tag
                >
              </div>
              <div v-for="peer in peers(row)" :key="peer.id">
                <el-button class="username" type="danger" link @click="compare(row, peer.id)"
                  >对比 #{{ peer.id }} · {{ peer.author }}</el-button
                >
                <span class="muted path">{{ row.peers[peer.id].join('、') }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="审核" min-width="144">
            <template #default="{ row }">
              <el-tag
                :type="row.status === 'pending' ? 'warning' : row.status === 'approved' ? 'success' : 'info'"
                >{{ statuses[row.status as Status] }}</el-tag
              >
              <div class="muted username">{{ row.reviewer }} {{ row.comment }}</div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100"
            ><template #default="{ row }">
              <el-button link type="primary" @click="compare(row)">{{
                admin && row.status === 'pending' ? '对比审核' : '查看对比'
              }}</el-button>
            </template></el-table-column
          >
        </el-table>
      </template>
      <el-pagination
        v-model:current-page="page"
        :page-size="size"
        :total="tab === 'files' ? files.length : changes.length"
        layout="total,prev,pager,next"
      />
    </div>
    <el-dialog v-model="creating" title="新建文件" width="min(540px,94vw)" append-to-body>
      <el-form label-position="top" @submit.prevent="createFile">
        <el-form-item label="数据模板">
          <el-radio-group v-model="template">
            <el-radio-button value="empty">空白 JSON</el-radio-button>
            <el-radio-button value="avatar">角色数据模板</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <template v-if="template === 'avatar'">
          <el-form-item label="语言">
            <el-select v-model="newLanguage" filterable allow-create default-first-option>
              <el-option v-for="lang in templateLanguages" :key="lang" :value="lang" />
            </el-select>
          </el-form-item>
          <el-form-item label="角色 ID"
            ><el-input
              v-model.trim="avatarId"
              inputmode="numeric"
              placeholder="输入正整数，用作文件名和角色 Id"
          /></el-form-item>
          <el-form-item label="角色名称"
            ><el-input v-model.trim="avatarName" placeholder="可在编辑时填写"
          /></el-form-item>
          <el-alert
            type="info"
            :closable="false"
            title="模板含技能、命之座、档案、装扮和名片等初始结构。请在提交前核对占位 ID、数值、时间和资源名。"
          />
        </template>
        <el-form-item label="文件路径">
          <el-input v-if="template === 'empty'" v-model.trim="newPath" />
          <code v-else>{{ targetPath }}</code>
        </el-form-item>
        <el-button @click="creating = false">取消</el-button>
        <el-button native-type="submit" type="primary" :loading="busy">开始编辑</el-button>
      </el-form>
    </el-dialog>
    <EditorDialog
      v-if="session"
      :key="session.path"
      v-bind="session"
      :files="catalog?.files ?? []"
      :lookup="lookup"
      :admin="admin"
      @switch="session = $event"
      @close="session = undefined"
      @saved="saved"
    />
  </div>
</template>
<script setup lang="ts">
import './workspace.css'
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  metadata,
  type Catalog,
  type Export,
  type Content,
  type Status,
  type Detail,
  type Change,
} from '@/api/workspace'
import { useUserStore } from '@/stores/user'
import { hasDashboardPermission } from '@/router/access'
import EditorDialog from './EditorDialog.vue'
import { avatarTemplate } from './avatarTemplate'
import { buildLookup } from './references'

const user = useUserStore()
const admin = computed(() => hasDashboardPermission(user.userInfo, 'full-admin'))
const catalog = shallowRef<Catalog>(),
  busy = ref(false),
  pack = ref<Export>()
const session = shallowRef<{
  path: string
  base: Content
  text: Content
  change?: Detail
  peer?: number
  seed?: string
}>()
const lookup = shallowRef(buildLookup([]))
// Reuse the index between files in one language, but never across revisions.
let lookupKey = ''
watch([session, () => catalog.value?.revision], async ([file, revision], _, onCleanup) => {
  if (!file) return
  const parts = file.path.split('/')
  const language = parts.length > 2 ? parts[1]! : 'CHS'
  const key = revision + '/' + language
  if (lookupKey === key) return
  lookupKey = ''
  lookup.value = buildLookup([])
  let active = true
  onCleanup(() => {
    active = false
  })
  try {
    const items = await metadata.references(language)
    if (active) {
      lookup.value = buildLookup(items)
      lookupKey = key
    }
  } catch {
    // The request interceptor reports failure. Keep editing available.
  }
})
const tab = ref('files'),
  page = ref(1),
  search = ref(''),
  locale = ref('')
const status = ref<Status | ''>(''),
  author = ref(''),
  other = ref(''),
  conflicts = ref(false)
const statuses = { pending: '待审核', approved: '已通过', rejected: '已丢弃' }
const size = 30,
  start = computed(() => (page.value - 1) * size)
const all = computed(() => catalog.value?.changes ?? [])
const pending = computed(() => all.value.filter((r) => r.status === 'pending').length)
const counts = computed(() => {
  const map = new Map<string, number>()
  for (const r of all.value) if (r.status === 'pending') map.set(r.path, (map.get(r.path) ?? 0) + 1)
  return map
})
const authors = computed(() => new Map(all.value.map((r) => [r.author_id, r.author])))
const byId = computed(() => new Map(all.value.map((r) => [r.id, r])))
function language(path: string) {
  return path.split('/').length > 2 ? path.split('/')[1]! : '通用'
}
const languages = computed(() =>
  Array.from(
    new Set([...(catalog.value?.files ?? []), ...all.value.map((c) => c.path)].map(language)),
  ).sort(),
)
function matches(path: string, description = '') {
  const query = search.value.toLowerCase()
  return (
    (!locale.value || language(path) === locale.value) &&
    (path.toLowerCase().includes(query) || description.toLowerCase().includes(query))
  )
}
const files = computed(() => (catalog.value?.files ?? []).filter((path) => matches(path)))
function peers(row: Change) {
  return Object.keys(row.peers)
    .map((id) => byId.value.get(Number(id))!)
    .filter((c) => !conflicts.value || !other.value || c.author_id === other.value)
}
const changes = computed(() =>
  all.value.filter(
    (r) =>
      matches(r.path, r.description) &&
      (!status.value || status.value === r.status) &&
      (!author.value || r.author_id === author.value) &&
      (!conflicts.value || peers(r).length || (!other.value && r.conflicts.length)),
  ),
)
watch([tab, search, locale, author, other, status, conflicts], () => (page.value = 1))
watch(author, (a) => {
  if (a === other.value) other.value = ''
})
async function run(task: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await task()
  } catch {
    /* request interceptor reports errors */
  } finally {
    busy.value = false
  }
}
async function load() {
  catalog.value = await metadata.catalog()
}
function refresh() {
  return run(load)
}
onMounted(refresh)
function open(path: string) {
  return run(async () => {
    session.value = { path, ...(await metadata.file(path)) }
  })
}
const creating = ref(false),
  template = ref<'empty' | 'avatar'>('empty')
const avatarId = ref(''),
  avatarName = ref(''),
  newLanguage = ref('CHS'),
  newPath = ref('')
const templateLanguages = computed(() =>
  Array.from(new Set(['CHS', ...languages.value.filter((lang) => lang !== '通用')])),
)
const targetPath = computed(() =>
  template.value === 'empty'
    ? newPath.value
    : `Genshin/${newLanguage.value}/Avatar/${avatarId.value || '<角色 ID>'}.json`,
)
function create() {
  template.value = 'empty'
  newLanguage.value = locale.value && locale.value !== '通用' ? locale.value : 'CHS'
  newPath.value = 'Genshin/' + newLanguage.value + '/New.json'
  avatarId.value = avatarName.value = ''
  creating.value = true
}
function createFile() {
  const path = targetPath.value
  let seed: string | undefined
  if (template.value === 'avatar') {
    if (!/^[a-zA-Z0-9_-]+$/.test(newLanguage.value)) return ElMessage.warning('请输入有效的语言代码')
    if (!/^[1-9]\d{0,9}$/.test(avatarId.value) || Number(avatarId.value) > 4294967295)
      return ElMessage.warning('角色 ID 须为 1 到 4294967295 的整数')
    seed = avatarTemplate(Number(avatarId.value), avatarName.value)
  }
  return run(async () => {
    const file = await metadata.file(path)
    if (file.base !== null) {
      ElMessage.warning('文件已存在，请直接编辑')
      return
    }
    creating.value = false
    session.value = { path, ...file, seed }
  })
}
function compare(row: Change, peer?: number) {
  return run(async () => {
    const change = await metadata.detail(row.id, peer)
    session.value = { path: row.path, base: change.base, text: change.texts.base, change, peer }
  })
}
function saved() {
  session.value = undefined
  tab.value = 'changes'
  status.value = ''
  author.value = ''
  conflicts.value = false
  search.value = ''
  locale.value = ''
  page.value = 1
  void refresh()
}
const exportState = ref('')
const exportKey = 'metadata-export:' + user.userInfo?.UserName
let poll: ReturnType<typeof setTimeout> | undefined
let expiry: ReturnType<typeof setTimeout> | undefined
let disposed = false

async function download(result: Export) {
  if (result.expires * 1000 <= Date.now()) {
    pack.value = undefined
    ElMessage.warning('下载已过期，请重新打包')
    return
  }
  exportState.value = '正在下载 ZIP'
  try {
    await metadata.download(result.token)
  } catch {
    // Keep the completed package available for another download attempt.
  } finally {
    exportState.value = ''
  }
}
async function pollExport(id: string) {
  if (disposed) return
  try {
    const job = await metadata.exportStatus(id)
    if (disposed) return
    if (job.status === 'queued' || job.status === 'running') {
      exportState.value = job.status === 'queued' ? '已排队' : '正在打包 ZIP'
      poll = setTimeout(() => pollExport(id), 2000)
      return
    }
    sessionStorage.removeItem(exportKey)
    if (job.status === 'failed') {
      exportState.value = ''
      ElMessage.error(job.message)
    } else if (job.status === 'ready') {
      pack.value = job
      clearTimeout(expiry)
      expiry = setTimeout(() => (pack.value = undefined), Math.max(0, job.expires * 1000 - Date.now()))
      await download(job)
    }
  } catch {
    exportState.value = ''
    sessionStorage.removeItem(exportKey)
  }
}
async function startExport() {
  if (!catalog.value || exportState.value) return
  exportState.value = '正在提交打包任务'
  try {
    const { id } = await metadata.pack(catalog.value.revision)
    sessionStorage.setItem(exportKey, id)
    await pollExport(id)
  } catch {
    exportState.value = ''
  }
}
onMounted(() => {
  const id = sessionStorage.getItem(exportKey)
  if (id && /^[a-f0-9]{32}$/.test(id)) {
    exportState.value = '正在查询打包进度'
    void pollExport(id)
  }
})
onUnmounted(() => {
  disposed = true
  clearTimeout(poll)
  clearTimeout(expiry)
})
async function overwrite() {
  const source = catalog.value?.latest,
    revision = catalog.value?.revision
  if (!source || revision === undefined) return
  const confirmed = await ElMessageBox.confirm(
    '编辑区所有文件将替换为同步版本。待审改动将重新计算差异，历史审核快照会保留。建议先下载当前 ZIP。',
    '覆盖编辑区',
    {
      type: 'warning',
      confirmButtonText: '确认覆盖',
      cancelButtonText: '取消',
    },
  )
    .then(() => true)
    .catch(() => false)
  if (confirmed)
    await run(async () => {
      await metadata.overwrite(source, revision)
      await load()
      ElMessage.success('已更新编辑区并重新计算差异')
    })
}
</script>
<style scoped>
.change-description {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
