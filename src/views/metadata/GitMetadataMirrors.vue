<template>
  <el-card shadow="never">
    <template #header>
      <div class="card-header">
        <strong>客户端公开 Git 镜像</strong>
        <div>
          <el-button :loading="loading" :disabled="saving || deleting" @click="loadMirrors">刷新</el-button>
          <el-button type="primary" :disabled="saving || deleting" @click="openEditor()">添加镜像</el-button>
        </div>
      </div>
    </template>
    <p class="description">客户端无法下载 ZIP 时使用此列表。同步设置中的 Git 仓库也可作为下载源。</p>
    <el-table :data="mirrors" v-loading="loading" row-key="id" border empty-text="暂无 Git 镜像">
      <el-table-column prop="name" label="名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="https_url" label="Git 克隆地址" min-width="240" show-overflow-tooltip />
      <el-table-column label="分支" min-width="100" show-overflow-tooltip>
        <template #default="{ row }">{{ row.branch || '默认分支' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="125" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link :disabled="saving || deleting" @click="openEditor(row)">编辑</el-button>
          <el-button type="danger" link :disabled="saving || deleting" @click="removeMirror(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="editorOpen" :title="editing ? '编辑 Git 镜像' : '添加 Git 镜像'"
      width="min(94vw, 520px)" :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
      <el-form ref="editorForm" :model="form" label-position="top" @submit.prevent="saveMirror">
        <el-form-item label="镜像名称" prop="name" :rules="[{ required: true, message: '请输入镜像名称' }]">
          <el-input v-model.trim="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="Git 克隆地址" prop="https_url" :rules="[{ required: true, message: '请输入 Git 克隆地址' }]">
          <el-input v-model.trim="form.https_url" maxlength="2048" placeholder="公开的 HTTP(S) 仓库地址" />
        </el-form-item>
        <el-form-item label="仓库主页">
          <el-input v-model.trim="form.web_url" maxlength="2048" placeholder="留空使用克隆地址" />
        </el-form-item>
        <el-form-item label="Git 分支">
          <el-input v-model.trim="form.branch" maxlength="200" placeholder="留空使用仓库默认分支" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveMirror">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'
import { deleteGitMetadataMirrorApi, getGitMetadataMirrorsApi, saveGitMetadataMirrorApi,
  type GitMetadataMirror, type GitMetadataMirrorInput } from '@/api/metadata'

const mirrors = ref<GitMetadataMirror[]>([])
const loading = ref(false)
const saving = ref(false)
const deleting = ref(false)
const editorOpen = ref(false)
const editorForm = ref<FormInstance>()
const editing = ref<GitMetadataMirror>()
const form = reactive<GitMetadataMirrorInput>({ name: '', https_url: '', web_url: '', branch: '' })
let requestId = 0

async function loadMirrors() {
  const id = ++requestId
  loading.value = true
  try {
    const data = await getGitMetadataMirrorsApi()
    if (id === requestId) mirrors.value = data
  } catch {
    // 请求层显示服务端错误。
  } finally {
    if (id === requestId) loading.value = false
  }
}

async function openEditor(mirror?: GitMetadataMirror) {
  editing.value = mirror
  Object.assign(form, {
    name: mirror?.name ?? '',
    https_url: mirror?.https_url ?? '',
    web_url: mirror?.web_url ?? '',
    branch: mirror?.branch ?? '',
  })
  editorOpen.value = true
  await nextTick()
  editorForm.value?.clearValidate()
}

async function saveMirror() {
  if (saving.value || !editorForm.value) return
  saving.value = true
  try {
    await editorForm.value.validate()
    await saveGitMetadataMirrorApi({ ...form }, editing.value?.id)
    editorOpen.value = false
    ElMessage.success('Git 镜像已保存')
    await loadMirrors()
  } catch {
    // 表单验证和请求层各自显示错误。
  } finally {
    saving.value = false
  }
}

async function removeMirror(mirror: GitMetadataMirror) {
  if (deleting.value) return
  deleting.value = true
  try {
    await ElMessageBox.confirm(`确定删除 Git 镜像「${mirror.name}」吗？`, '删除 Git 镜像', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
    await deleteGitMetadataMirrorApi(mirror.id)
    ElMessage.success('Git 镜像已删除')
    await loadMirrors()
  } catch {
    // 取消确认或由请求层显示服务端错误。
  } finally {
    deleting.value = false
  }
}

onMounted(loadMirrors)
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.description {
  margin: 0 0 16px;
  color: var(--el-text-color-secondary);
}
</style>
