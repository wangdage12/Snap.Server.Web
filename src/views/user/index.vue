<template>
  <div class="user-management">
    <div class="toolbar">
      <div class="search-container">
        <GitHubSearchInput
          ref="githubSearch"
          v-model="searchQuery"
          placeholder="搜索用户，例如 role:developer username:test"
          @search="handleSearch"
        />
        <el-button type="primary" @click="githubSearch?.handleSearch()">搜索</el-button>
        <el-button @click="handleReset">重置</el-button>
      </div>
      <div>
        <el-button @click="fetchUsers" :loading="loading">刷新</el-button>
        <el-button type="primary" @click="openEditor()">添加用户</el-button>
      </div>
    </div>

    <el-table :data="users" row-key="_id" v-loading="loading" border empty-text="暂无用户数据">
      <el-table-column prop="_id" label="ID" width="215" />
      <el-table-column prop="UserName" label="用户名" min-width="150" show-overflow-tooltip />
      <el-table-column prop="email" label="邮箱" min-width="200" show-overflow-tooltip />
      <el-table-column label="角色" width="150">
        <template #default="{ row }">
          <el-tag v-if="row.IsMaintainer" type="danger">运维</el-tag>
          <el-tag v-if="row.IsLicensedDeveloper" type="success">开发者</el-tag>
          <el-tag v-if="!row.IsMaintainer && !row.IsLicensedDeveloper" type="info">普通用户</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="CreatedAt" label="注册时间" width="175" />
      <el-table-column label="操作" width="125" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="openEditor(row)">编辑</el-button>
          <el-button type="danger" link :disabled="isSelf(row)" @click="removeUser(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      class="pagination"
      v-model:current-page="page"
      v-model:page-size="pageSize"
      :page-sizes="[10, 20, 50, 100]"
      :total="total"
      layout="total, sizes, prev, pager, next"
    />

    <el-dialog v-model="editorOpen" :title="editing ? '编辑用户' : '添加用户'" width="min(94vw, 480px)"
      :before-close="closeEditor">
      <el-form ref="editorForm" :model="form" :rules="rules" label-width="76px" @submit.prevent="saveUser">
        <el-form-item label="邮箱" prop="email">
          <el-input v-model.trim="form.email" maxlength="254" autocomplete="off" />
        </el-form-item>
        <el-form-item label="密码" prop="password" :required="!editing">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            autocomplete="new-password"
            :placeholder="editing ? '留空则保留原密码' : '至少 6 个字符'"
          />
        </el-form-item>
        <el-form-item label="角色">
          <el-checkbox v-model="form.IsMaintainer" :disabled="editingSelf">运维</el-checkbox>
          <el-checkbox v-model="form.IsLicensedDeveloper" :disabled="editingSelf">开发者</el-checkbox>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import GitHubSearchInput from '@/components/GitHubSearchInput.vue'
import { createUserApi, deleteUserApi, editUserApi, getUserListApi, type UserListItem } from '@/api/user'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const githubSearch = ref<InstanceType<typeof GitHubSearchInput>>()
const searchQuery = ref('')
const filters = ref<Record<string, string>>({})
const users = ref<UserListItem[]>([])
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const loading = ref(false)
let listRequest = 0

const editorOpen = ref(false)
const editorForm = ref<FormInstance>()
const editing = ref<UserListItem>()
const saving = ref(false)
const form = reactive({ email: '', password: '', IsMaintainer: false, IsLicensedDeveloper: false })
const isSelf = (user: UserListItem) => user._id === userStore.userInfo?.id
const editingSelf = computed(() => Boolean(editing.value && isSelf(editing.value)))
const rules: FormRules<typeof form> = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入有效的邮箱地址', trigger: 'blur' },
  ],
  password: [{
    validator: (_, value: string, callback) => {
      if ((value || !editing.value) && (value.length < 6 || value.length > 256)) {
        callback(new Error('密码长度须在 6 到 256 个字符之间'))
      } else {
        callback()
      }
    },
    trigger: 'blur',
  }],
}

async function fetchUsers() {
  const request = ++listRequest
  loading.value = true
  try {
    const data = await getUserListApi({ ...filters.value, page: page.value, page_size: pageSize.value })
    if (request !== listRequest) return

    users.value = data.items
    total.value = data.total
    const lastPage = Math.max(1, Math.ceil(data.total / pageSize.value))
    if (page.value > lastPage) page.value = lastPage
  } catch {
    if (request === listRequest) {
      users.value = []
      total.value = 0
    }
  } finally {
    if (request === listRequest) loading.value = false
  }
}

function handleSearch(query: string, newFilters: Record<string, string>) {
  filters.value = query ? { ...newFilters, q: query } : newFilters
  if (page.value === 1) void fetchUsers()
  else page.value = 1
}

function handleReset() {
  searchQuery.value = ''
  handleSearch('', {})
}

async function openEditor(user?: UserListItem) {
  editing.value = user
  Object.assign(form, {
    email: user?.email ?? '',
    password: '',
    IsMaintainer: user?.IsMaintainer ?? false,
    IsLicensedDeveloper: user?.IsLicensedDeveloper ?? false,
  })
  editorOpen.value = true
  await nextTick()
  editorForm.value?.clearValidate()
}

function closeEditor(done: () => void) {
  if (!saving.value) done()
}

async function saveUser() {
  if (saving.value || !await editorForm.value?.validate().catch(() => false)) return

  const user = editing.value
  const { password, ...fields } = form
  saving.value = true
  try {
    if (user) {
      await editUserApi(user._id, password ? { ...fields, password } : fields)
    } else {
      await createUserApi({ ...fields, password })
    }
    editorOpen.value = false
    ElMessage.success(user ? '用户已更新' : '用户已添加')
    if (user && isSelf(user)) await userStore.fetchUserInfo().catch(() => {})
    if (user || page.value === 1) await fetchUsers()
    else page.value = 1
  } catch {
    // 请求层显示服务端错误。
  } finally {
    saving.value = false
  }
}

async function removeUser(user: UserListItem) {
  try {
    await ElMessageBox.confirm(`删除用户 ${user.email} 及其云端祈愿记录？`, '删除用户', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
    await deleteUserApi(user._id)
    ElMessage.success('用户已删除')
    await fetchUsers()
  } catch {
    // 用户取消或请求层已显示错误。
  }
}

watch([page, pageSize], fetchUsers)
onMounted(fetchUsers)
</script>

<style scoped>
.user-management {
  padding: 24px;
}

.toolbar,
.search-container {
  display: flex;
  align-items: center;
}

.toolbar {
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.search-container {
  flex: 0 1 600px;
  min-width: 0;
}

.search-container :deep(.github-search-container) {
  flex: 1;
  min-width: 0;
  margin-right: 12px;
}

.pagination {
  justify-content: flex-end;
  margin-top: 16px;
  flex-wrap: wrap;
}
</style>
