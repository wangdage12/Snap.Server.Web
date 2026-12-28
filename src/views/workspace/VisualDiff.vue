<template>
  <div class="visual">
    <div class="bar">
      <el-button link type="primary" @click="go(0)">根节点</el-button>
      <template v-for="(part, i) in trail" :key="i">
        / <el-button link type="primary" @click="go(i + 1)">{{ part.label }}</el-button>
      </template>
      <span class="grow" />
      <el-switch v-model="changedOnly" active-text="仅差异" />
      <el-input v-model="search" clearable style="width: 230px" placeholder="搜索字段、说明或内容" />
    </div>
    <div class="bar">
      <span class="muted">左侧 {{ kind(left) }} → 右侧 {{ kind(right) }}</span>
      <el-button v-if="container(right)" size="small" type="primary" plain @click="add">{{
        Array.isArray(right) ? '追加元素' : '添加字段'
      }}</el-button>
      <el-button v-if="canEdit" size="small" @click="edit()">修改当前节点</el-button>
      <el-button v-if="!trail.length && left !== undefined" size="small" @click="emit('update', before)"
        >还原整份文件</el-button
      >
    </div>
    <div v-if="!container(left) || !container(right)" class="values">
      <pre>{{ summary(left) }}</pre>
      <pre>{{ summary(right) }}</pre>
    </div>
    <template v-if="container(left) || container(right)">
      <div class="grid header">
        <b>字段 / 索引</b><b>{{ label }}</b
        ><b>编辑结果</b><b>操作</b>
      </div>
      <div v-for="row in visible" :key="row.label" class="grid" :class="{ different: row.diff }">
        <div>
          <el-button v-if="container(row.a) || container(row.b)" type="primary" link @click="enter(row)"
            >{{ row.label }} ›</el-button
          >
          <code v-else>{{ row.label }}</code>
          <span v-if="row.description" class="field-note">{{ row.description }}</span>
          <div v-if="row.diff" class="muted">
            {{
              row.a === undefined
                ? '新增'
                : row.b === undefined
                  ? '删除'
                  : row.left !== row.right
                    ? '移动'
                    : '修改'
            }}
          </div>
        </div>
        <div class="before">
          {{ summary(row.a) }}
          <div class="reference">{{ nameFor(row.a, row) }}</div>
        </div>
        <div class="after">
          {{ summary(row.b) }}
          <div class="reference">{{ nameFor(row.b, row) }}</div>
        </div>
        <div class="actions">
          <el-button v-if="container(row.a) || container(row.b)" link type="primary" @click="enter(row)"
            >展开</el-button
          >
          <template v-if="row.right !== undefined">
            <el-button link @click="edit(row.right)">编辑</el-button>
            <el-button link type="danger" @click="set(row.right, undefined)">删除</el-button>
            <el-button
              v-if="Array.isArray(right) && Number(row.right) > 0"
              link
              @click="move(Number(row.right))"
              >上移</el-button
            >
          </template>
          <el-button
            v-if="row.diff && container(right) && kind(left) === kind(right)"
            link
            type="warning"
            @click="restore(row)"
            >还原</el-button
          >
        </div>
      </div>
      <el-empty v-if="!rows.length" description="暂无匹配项" :image-size="50" />
      <el-pagination
        v-if="rows.length > 40"
        small
        v-model:current-page="page"
        :page-size="40"
        :total="rows.length"
        layout="total,prev,pager,next"
      />
    </template>
    <el-dialog v-model="editing" append-to-body width="min(480px,94vw)" :title="adding ? '添加' : '编辑值'">
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item v-if="adding && !Array.isArray(right)" label="字段名">
          <el-input v-model="keyName" />
          <span class="field-note">{{ describe(fields, keyName) }}</span>
        </el-form-item>
        <el-form-item label="类型"
          ><el-select v-model="type" @change="resetValue">
            <el-option v-for="(_, t) in defaults" :key="t" :value="t" /> </el-select
        ></el-form-item>
        <el-form-item v-if="type !== '空值'" label="值">
          <el-switch
            v-if="type === '布尔'"
            v-model="value"
            active-value="true"
            inactive-value="false"
            :active-text="value"
          />
          <template v-else-if="type === '数字'">
            <el-autocomplete
              v-model="value"
              style="width: 100%"
              :fetch-suggestions="suggestions"
              :debounce="100"
              :trigger-on-focus="false"
              :fit-input-width="true"
              placeholder="输入数字，或按名称查找 ID"
            >
              <template #default="{ item }">
                <code>{{ item.value }}</code
                >　{{ item.label }}
              </template>
            </el-autocomplete>
            <div class="reference">
              {{ lookup.names(value, preferredKind(path, editingField, parentField)) }}
            </div>
          </template>
          <el-input v-else v-model="value" type="textarea" :autosize="{ minRows: 2, maxRows: 12 }" />
        </el-form-item>
        <el-button type="primary" native-type="submit">应用</el-button>
      </el-form>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { isLosslessNumber, stringify } from 'lossless-json'
import { child, cloneNode, container, decode, kind, pairs, summary, type Node, type Pair } from './json'
import type { Content } from '@/api/workspace'
import { describe, fileFields, nested } from './metadataFields'
import { idField, preferredKind, referenceName, type Lookup } from './references'

const props = defineProps<{ path: string; before: Content; after: Content; label: string; lookup: Lookup }>()
const emit = defineEmits<{ update: [text: Content] }>()
const trail = ref<(Pair & { field?: string })[]>([]),
  page = ref(1),
  search = ref(''),
  changedOnly = ref(false)
const original = computed(() => decode(props.before)),
  draft = computed(() => decode(props.after))
const left = computed(() => trail.value.reduce<Node>((v, p) => child(v, p.left), original.value))
const right = computed(() => trail.value.reduce<Node>((v, p) => child(v, p.right), draft.value))
const fields = computed(() =>
  trail.value.reduce(
    (scope, step) => (step.field === undefined ? scope : nested(scope, step.field)),
    fileFields(props.path),
  ),
)
function fieldKey(pair: Pair) {
  const parent = pair.right === undefined ? left.value : right.value
  return Array.isArray(parent) ? undefined : (pair.right ?? pair.left)
}
const parentField = computed(
  () =>
    trail.value
      .map((step) => step.field)
      .filter(Boolean)
      .pop() ?? '',
)
function nameFor(node: Node, pair: Pair) {
  if (!isLosslessNumber(node)) return ''
  const key = fieldKey(pair) ?? parentField.value
  return idField(key)
    ? props.lookup.names(node.toString(), preferredKind(props.path, key, parentField.value))
    : ''
}
const canEdit = computed(() => !trail.value.length || right.value !== undefined)
const rows = computed(() =>
  pairs(left.value, right.value).flatMap((pair) => {
    const a = child(left.value, pair.left),
      b = child(right.value, pair.right)
    const old = stringify(a),
      next = stringify(b)
    const diff = old !== next || pair.left !== pair.right
    const key = fieldKey(pair)
    const description = key === undefined ? '' : describe(fields.value, key)
    if (changedOnly.value && !diff) return []
    if (
      search.value &&
      ![pair.label, description, old, next, nameFor(a, pair), nameFor(b, pair)].some((s) =>
        s?.toLowerCase().includes(search.value.toLowerCase()),
      )
    )
      return []
    return [{ ...pair, a, b, diff, description }]
  }),
)
const visible = computed(() => rows.value.slice((page.value - 1) * 40, page.value * 40))
watch([search, changedOnly], () => (page.value = 1))
watch(
  () => rows.value.length,
  (n) => (page.value = Math.min(page.value, Math.ceil(n / 40) || 1)),
)
function go(i: number) {
  trail.value = trail.value.slice(0, i)
  page.value = 1
  search.value = ''
}
function enter(pair: Pair) {
  trail.value.push({ label: pair.label, left: pair.left, right: pair.right, field: fieldKey(pair) })
  page.value = 1
  search.value = ''
}
function update() {
  emit('update', stringify(draft.value, null, 2) ?? null)
}
function write(parent: Node, key: string, v: Node, insert = false) {
  if (Array.isArray(parent)) {
    if (v === undefined) parent.splice(Number(key), 1)
    else parent.splice(Number(key), insert ? 0 : 1, v)
  } else if (container(parent)) {
    if (v === undefined) delete parent[key]
    else
      Object.defineProperty(parent, key, { value: v, enumerable: true, writable: true, configurable: true })
  }
}
function set(key: string, v: Node) {
  write(right.value, key, v)
  update()
}
function restore(row: Pair) {
  if (row.right !== undefined) write(right.value, row.right, undefined)
  if (row.left !== undefined) write(right.value, row.left, cloneNode(child(left.value, row.left)), true)
  update()
}
function move(index: number) {
  const array = right.value
  if (Array.isArray(array)) {
    array.splice(index - 1, 0, array.splice(index, 1)[0]!)
    update()
  }
}
const defaults: Record<string, string> = {
  文本: '',
  数字: '0',
  布尔: 'true',
  空值: 'null',
  对象: '{}',
  数组: '[]',
}
const editing = ref(false),
  adding = ref(false),
  keyName = ref(''),
  type = ref('文本'),
  value = ref('')
const field = ref<string>()
const editingField = computed(() =>
  Array.isArray(right.value)
    ? parentField.value
    : adding.value
      ? keyName.value
      : (field.value ?? parentField.value),
)
function suggestions(query: string, done: (items: { value: string; label: string }[]) => void) {
  const kind = preferredKind(props.path, editingField.value, parentField.value)
  const matches = props.lookup.search(query, kind)
  done(matches.map((item) => ({ value: item.id, label: referenceName(item) })))
}
function resetValue() {
  value.value = defaults[type.value]!
}
function add() {
  adding.value = true
  keyName.value = ''
  type.value = Array.isArray(right.value) && idField(parentField.value) ? '数字' : '文本'
  resetValue()
  editing.value = true
}
function edit(key?: string) {
  adding.value = false
  field.value = key
  const v = key === undefined ? right.value : child(right.value, key)
  type.value = v === undefined ? '对象' : kind(v)
  value.value = typeof v === 'string' ? v : (stringify(v, null, 2) ?? '{}')
  editing.value = true
}
function save() {
  try {
    const v = type.value === '文本' ? value.value : decode(value.value)
    if (kind(v) !== type.value) throw Error('值与所选类型不符')
    if (adding.value) {
      const key = Array.isArray(right.value) ? String(right.value.length) : keyName.value
      if (child(right.value, key) !== undefined) throw Error('字段已存在')
      set(key, v)
    } else if (field.value !== undefined) set(field.value, v)
    else if (!trail.value.length) emit('update', stringify(v, null, 2)!)
    else {
      const parent = trail.value.slice(0, -1).reduce<Node>((node, p) => child(node, p.right), draft.value)
      write(parent, trail.value[trail.value.length - 1]!.right!, v)
      update()
    }
    editing.value = false
  } catch (e) {
    ElMessage.error(String(e))
  }
}
</script>
<style scoped>
.reference {
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-color-primary);
  overflow-wrap: anywhere;
}
.visual {
  padding: 12px;
  min-width: 670px;
}
.grid {
  display: grid;
  grid-template-columns: minmax(150px, 1.7fr) 2fr 2fr minmax(150px, 1fr);
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.field-note {
  margin-inline-start: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}
.grid > div,
.header {
  padding: 10px 6px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.55;
  min-width: 0;
}
.grid .el-button {
  white-space: normal;
  height: auto;
  margin: 0 6px 0 0;
  overflow-wrap: anywhere;
}
.different .before {
  background: var(--el-color-danger-light-9);
}
.different .after {
  background: var(--el-color-success-light-9);
}
.values {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.header {
  background: var(--el-fill-color-light);
}
.el-pagination {
  margin-top: 12px;
}
</style>
