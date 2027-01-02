<template>
  <div class="workspace" v-loading="busy">
    <div class="bar">
      <div class="grow">
        <h2>图片资源</h2>
        <div class="muted">补齐 /static/ 下的缺失图片 · 每个路径仅接收一次开发者上传</div>
      </div>
      <el-button @click="refresh()">刷新</el-button>
      <template v-if="admin">
        <el-button @click="edit()">添加条目</el-button>
        <el-button type="danger" plain :disabled="!missing" @click="clearMissing">
          清除未上传条目（{{ missing }}）
        </el-button>
        <el-button type="primary" @click="choose()">导入日志</el-button>
        <el-button type="success" :disabled="!rows.length || missing > 0" @click="finish"
          >完成并打包</el-button
        >
      </template>
      <input ref="input" hidden type="file" @change="upload" />
    </div>
    <div class="panel">
      <div class="bar tools">
        <strong>已补齐 {{ rows.length - missing }} / {{ rows.length }}</strong>
        <el-progress
          class="grow"
          :percentage="rows.length ? Math.floor((100 * (rows.length - missing)) / rows.length) : 0"
          :stroke-width="8"
        />
        <el-tag v-if="missing" type="warning">{{ missing }} 张待上传</el-tag>
      </div>
      <div class="bar tools">
        <el-radio-group v-model="filter">
          <el-radio-button value="">全部</el-radio-button>
          <el-radio-button value="missing">待上传</el-radio-button>
          <el-radio-button value="done">已上传</el-radio-button>
        </el-radio-group>
        <el-input class="grow" clearable v-model="search" placeholder="按资源说明、目录或文件名搜索" />
      </div>
      <el-table
        :data="filtered.slice((page - 1) * 30, page * 30)"
        row-key="path"
        :empty-text="
          rows.length
            ? '没有符合条件的条目'
            : '暂无任务。导入日志后，同一路径出现 4 次及以上 404 的图片会列在这里。'
        "
      >
        <el-table-column label="资源说明与路径" min-width="280">
          <template #default="{ row }">
            <strong v-if="row.description">{{ row.description }}</strong>
            <span v-else class="muted">暂无匹配的元数据</span>
            <div class="path">{{ row.path }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="count" label="404 次数" width="94" />
        <el-table-column label="上传者" min-width="210">
          <template #default="{ row }">
            <span v-if="row.author" class="username">{{ row.author }}</span>
            <el-tag v-else type="info">待上传</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="admin ? 300 : 96" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.author" link type="primary" @click="preview(row.path)">预览</el-button>
            <el-button v-if="!row.author || admin" link type="primary" @click="choose(row)">{{
              row.author ? '替换' : '上传'
            }}</el-button>
            <template v-if="admin">
              <el-button link @click="edit(row)">改路径</el-button>
              <el-button v-if="row.author" link type="warning" @click="remove(row, 'clear')"
                >移除图片</el-button
              >
              <el-button link type="danger" @click="remove(row, 'delete')">删条目</el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-if="filtered.length > 30"
        v-model:current-page="page"
        :page-size="30"
        :total="filtered.length"
        layout="total,prev,pager,next"
      />
    </div>
    <div v-if="project?.archives?.length" class="bar panel">
      <strong>已完成项目</strong>
      <el-select v-model="archive" class="grow" placeholder="选择项目归档（最新在前）">
        <el-option v-for="id of project.archives" :key="id" :value="id" :label="'static-' + id + '.zip'" />
      </el-select>
      <el-button :disabled="!archive" @click="projects.archive(archive)">下载 ZIP</el-button>
    </div>
    <el-image-viewer v-if="url" :url-list="[url]" @close="closePreview" />
  </div>
</template>

<script setup lang="ts">
import './workspace.css'
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { hasDashboardPermission } from '@/router/access'
import { projects, type ImageItem, type Project } from '@/api/workspace'

type Row = ImageItem & { path: string }
const user = useUserStore()
const admin = computed(() => hasDashboardPermission(user.userInfo, 'full-admin'))
const project = shallowRef<Project>()
const busy = ref(false)
const input = ref<HTMLInputElement>()
const search = ref(''),
  filter = ref(''),
  page = ref(1),
  archive = ref(''),
  url = ref('')
const rows = computed(() =>
  Object.entries(project.value?.items ?? {})
    .map(([path, item]) => ({ path, ...item }))
    .sort((a, b) => b.count - a.count),
)
const missing = computed(() => rows.value.filter((r) => !r.author).length)
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
      (!filter.value || !!r.author === (filter.value === 'done')) &&
      [r.path, r.description].some((text) => text?.toLowerCase().includes(search.value.toLowerCase())),
  ),
)
watch([search, filter], () => (page.value = 1))

async function refresh(task?: () => Promise<unknown>) {
  busy.value = true
  try {
    try {
      if (task) await task()
    } finally {
      project.value = await projects.list()
      archive.value = project.value.archives?.[0] ?? ''
      page.value = Math.min(page.value, Math.ceil(filtered.value.length / 30) || 1)
    }
  } catch {
    /* request interceptor reports errors */
  } finally {
    busy.value = false
  }
}
onMounted(() => refresh())
let selected: Row | undefined
function choose(row?: Row) {
  selected = row
  input.value!.accept = row ? 'image/*' : '.txt,.log,text/plain'
  input.value!.click()
}
async function upload() {
  const file = input.value?.files?.[0],
    row = selected,
    id = project.value?.id
  if (!file || !id) return
  input.value!.value = ''
  if (row?.author && !(await confirmAction('替换 ' + row.path + ' 的图片？'))) return
  await refresh(async () => {
    const count = await projects.upload(id, file, row?.path, row?.version)
    ElMessage.success(row ? '图片已上传' : '本次日志匹配 ' + count + ' 个图片路径')
  })
}
async function edit(row?: Row) {
  const id = project.value?.id
  if (!id) return
  const result = await ElMessageBox.prompt('请输入完整图片路径', row ? '修改路径' : '添加条目', {
    inputValue: row?.path ?? '/static/',
    confirmButtonText: '保存',
    cancelButtonText: '取消',
  }).catch(() => null)
  if (result)
    await refresh(() =>
      projects.entry(id, row ? 'rename' : 'add', row?.path ?? result.value, row?.version, result.value),
    )
}
function confirmAction(message: string) {
  return ElMessageBox.confirm(message, '确认操作', {
    type: 'warning',
    confirmButtonText: '确认',
    cancelButtonText: '取消',
  })
    .then(() => true)
    .catch(() => false)
}
async function remove(row: Row, action: 'clear' | 'delete') {
  const id = project.value!.id
  if (
    await confirmAction((action === 'clear' ? '移除图片并重新开放上传' : '删除条目及图片') + '？ ' + row.path)
  )
    await refresh(() => projects.entry(id, action, row.path, row.version))
}
async function clearMissing() {
  const current = project.value!
  if (
    !(await confirmAction(
      `将清除整个项目中未上传的 ${missing.value} 个条目，包括筛选范围外的条目。已上传图片会保留。确认清除？`,
    ))
  )
    return
  await refresh(async () => {
    const removed = await projects.clearMissing(current)
    ElMessage.success(`已清除 ${removed} 个未上传条目`)
    filter.value = ''
    search.value = ''
  })
}
async function finish() {
  const current = project.value!
  if (await confirmAction('打包所有图片并开始新的空项目？归档可再次下载。'))
    await refresh(async () => projects.archive(await projects.finish(current)))
}
async function preview(path: string) {
  closePreview()
  url.value = URL.createObjectURL(await projects.preview(project.value!.id, path))
}
function closePreview() {
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
}
onUnmounted(closePreview)
</script>
