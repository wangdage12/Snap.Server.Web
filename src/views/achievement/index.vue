<template>
  <div class="achievement-page">
    <el-card class="toolbar-card">
      <div class="toolbar">
        <el-select v-model="selectedArchive" placeholder="选择成就存档" class="archive-select" @change="loadItems">
          <el-option
            v-for="archive in archives"
            :key="archive.Name"
            :label="`${archive.Name}（${archive.ItemCount} 项）`"
            :value="archive.Name"
          />
        </el-select>
        <el-button type="primary" :disabled="!selectedArchive" @click="shareDialogVisible = true">分享成就</el-button>
      </div>
    </el-card>

    <el-card v-if="loading" class="state-card"><el-skeleton :rows="5" animated /></el-card>
    <el-card v-else-if="!archives.length" class="state-card"><el-empty description="暂无云端成就存档" /></el-card>
    <template v-else>
      <el-card class="summary-card">
        <div class="summary-heading">
          <div>
            <h2>{{ selectedArchive }}</h2>
            <p>成就进度</p>
          </div>
          <strong>{{ completedCount }} / {{ metadata?.achievements.length ?? 0 }}</strong>
        </div>
        <el-progress :percentage="completionPercent" :stroke-width="12" />
        <div class="summary-stats">
          <span>已完成 {{ completedCount }}</span>
          <span>未完成 {{ Math.max(0, totalCount - completedCount) }}</span>
          <span>成就原石 {{ primogemCount }}</span>
        </div>
      </el-card>

      <div class="goal-grid">
        <button
          v-for="goal in goalStats"
          :key="goal.id"
          class="goal-card"
          :class="{ selected: selectedGoal === goal.id }"
          type="button"
          @click="selectedGoal = goal.id"
        >
          <span>{{ goal.name }}</span>
          <strong>{{ goal.completed }} / {{ goal.total }}</strong>
          <el-progress :percentage="goal.percent" :show-text="false" />
        </button>
      </div>

      <el-card class="records-card">
        <template #header>
          <div class="records-heading">
            <span>{{ selectedGoalName }}</span>
            <div class="filters">
              <el-input v-model="searchText" clearable placeholder="搜索成就" class="search-input" />
              <el-select v-model="completionFilter" class="completion-select">
                <el-option label="全部状态" value="all" />
                <el-option label="已完成" value="completed" />
                <el-option label="未完成" value="unfinished" />
              </el-select>
            </div>
          </div>
        </template>
        <div class="records-count">{{ filteredAchievements.length }} 项成就</div>
        <el-empty v-if="!filteredAchievements.length" description="没有符合条件的成就" />
        <div v-else class="achievement-list">
          <article v-for="item in filteredAchievements" :key="item.meta.Id" class="achievement-row">
            <img v-if="item.meta.Icon" :src="achievementIcon(item.meta.Icon)" alt="" class="achievement-icon" />
            <div class="achievement-details">
              <div class="achievement-title">
                <strong>{{ item.meta.Title }}</strong>
                <el-tag :type="item.completed ? 'success' : 'info'" size="small">
                  {{ item.completed ? '已完成' : '未完成' }}
                </el-tag>
              </div>
              <p>{{ item.meta.Description }}</p>
              <el-progress
                v-if="!item.completed && item.meta.Progress > 1"
                :percentage="Math.min(100, Math.round(item.current / item.meta.Progress * 100))"
                :format="() => `${Math.min(item.current, item.meta.Progress)} / ${item.meta.Progress}`"
                :stroke-width="6"
              />
              <small v-if="item.completed && item.timestamp">完成于 {{ formatTimestamp(item.timestamp) }}</small>
            </div>
          </article>
        </div>
      </el-card>
    </template>
    <ShareDialog v-model="shareDialogVisible" type="achievement" :archive="selectedArchive" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import ShareDialog from '@/components/ShareDialog.vue'
import {
  getAchievementArchivesApi,
  getAchievementItemsApi,
  getAchievementMetadataApi,
  type AchievementGoalMetadata,
  type AchievementItem,
  type AchievementMetadataItem,
} from '@/api/achievement'

const loading = ref(false)
const archives = ref<Array<{ Name: string; ItemCount: number }>>([])
const selectedArchive = ref('')
const items = ref<AchievementItem[]>([])
const metadata = ref<Awaited<ReturnType<typeof getAchievementMetadataApi>>>()
const selectedGoal = ref<number | null>(null)
const searchText = ref('')
const completionFilter = ref<'all' | 'completed' | 'unfinished'>('all')
const shareDialogVisible = ref(false)
const STATIC_BASE_URL = 'https://htserver.wdg12.work/static/raw'

const itemById = computed(() => new Map(items.value.map(item => [item.id, item])))
const totalCount = computed(() => metadata.value?.achievements.length ?? 0)
const completedCount = computed(() => metadata.value?.achievements.reduce((count, achievement) => {
  return count + (isCompleted(itemById.value.get(achievement.Id)) ? 1 : 0)
}, 0) ?? 0)
const completionPercent = computed(() => totalCount.value ? Math.round(completedCount.value / totalCount.value * 100) : 0)
const primogemCount = computed(() => metadata.value?.achievements.reduce((count, achievement) => {
  const reward = achievement.FinishReward as { Count?: number } | undefined
  return count + (isCompleted(itemById.value.get(achievement.Id)) ? reward?.Count ?? 0 : 0)
}, 0) ?? 0)

const goalStats = computed(() => (metadata.value?.goals ?? []).map((goal: AchievementGoalMetadata) => {
  const goalAchievements = (metadata.value?.achievements ?? []).filter(item => item.Goal === goal.Id)
  const completed = goalAchievements.filter(item => isCompleted(itemById.value.get(item.Id))).length
  return {
    id: goal.Id,
    name: goal.Name,
    total: goalAchievements.length,
    completed,
    percent: goalAchievements.length ? Math.round(completed / goalAchievements.length * 100) : 0,
  }
}).filter(goal => goal.total > 0).sort((left, right) => {
  const leftGoal = metadata.value?.goals.find(goal => goal.Id === left.id)
  const rightGoal = metadata.value?.goals.find(goal => goal.Id === right.id)
  return (leftGoal?.Order ?? 0) - (rightGoal?.Order ?? 0)
}))

const selectedGoalName = computed(() => selectedGoal.value === null
  ? '全部成就'
  : metadata.value?.goals.find(goal => goal.Id === selectedGoal.value)?.Name ?? '成就')

const filteredAchievements = computed(() => {
  const normalizedSearch = searchText.value.trim().toLocaleLowerCase()
  return (metadata.value?.achievements ?? [])
    .filter((meta: AchievementMetadataItem) => selectedGoal.value === null || meta.Goal === selectedGoal.value)
    .map(meta => {
      const item = itemById.value.get(meta.Id)
      return { meta, current: item?.current ?? 0, timestamp: item?.timestamp ?? 0, completed: isCompleted(item) }
    })
    .filter(item => completionFilter.value === 'all'
      || (completionFilter.value === 'completed' ? item.completed : !item.completed))
    .filter(item => !normalizedSearch
      || `${item.meta.Title} ${item.meta.Description}`.toLocaleLowerCase().includes(normalizedSearch))
    .sort((left, right) => left.meta.Order - right.meta.Order)
})

function isCompleted(item?: AchievementItem) {
  return (item?.status ?? -1) >= 2
}

function achievementIcon(icon: string) {
  return `${STATIC_BASE_URL}/AchievementIcon/${encodeURIComponent(icon)}.png`
}

function formatTimestamp(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleString('zh-CN')
}

async function loadItems() {
  if (!selectedArchive.value) return
  loading.value = true
  try {
    items.value = await getAchievementItemsApi(selectedArchive.value)
  } catch {
    items.value = []
  } finally {
    loading.value = false
  }
}

async function initialize() {
  loading.value = true
  try {
    const [archiveEntries, achievementMetadata] = await Promise.all([
      getAchievementArchivesApi(),
      getAchievementMetadataApi(),
    ])
    archives.value = archiveEntries
    metadata.value = achievementMetadata
    selectedArchive.value = archiveEntries[0]?.Name ?? ''
    if (selectedArchive.value) items.value = await getAchievementItemsApi(selectedArchive.value)
    selectedGoal.value = goalStats.value[0]?.id ?? null
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '成就数据加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(initialize)
</script>

<style scoped>
.achievement-page { display: grid; gap: 18px; }
.toolbar { display: flex; justify-content: space-between; gap: 12px; }
.archive-select { width: min(420px, 100%); }
.summary-heading, .records-heading, .achievement-title { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.summary-heading h2 { margin: 0; font-size: 20px; }
.summary-heading p { margin: 5px 0 0; color: var(--el-text-color-secondary); }
.summary-heading strong { font-size: 26px; }
.summary-stats { display: flex; gap: 22px; margin-top: 14px; color: var(--el-text-color-secondary); flex-wrap: wrap; }
.goal-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
.goal-card { display: grid; gap: 10px; text-align: left; padding: 16px; border: 1px solid var(--el-border-color); border-radius: 8px; color: var(--el-text-color-primary); background: var(--el-bg-color); cursor: pointer; }
.goal-card.selected { border-color: var(--el-color-primary); box-shadow: 0 0 0 1px var(--el-color-primary); }
.goal-card strong { color: var(--el-text-color-secondary); font-size: 13px; }
.filters { display: flex; gap: 10px; }
.search-input { width: 220px; }
.completion-select { width: 130px; }
.records-count { padding: 0 20px 12px; color: var(--el-text-color-secondary); font-size: 13px; }
.achievement-list { display: grid; }
.achievement-row { display: flex; gap: 14px; padding: 16px 4px; border-bottom: 1px solid var(--el-border-color-lighter); }
.achievement-row:last-child { border-bottom: 0; }
.achievement-icon { width: 48px; height: 48px; object-fit: contain; flex: 0 0 auto; }
.achievement-details { min-width: 0; flex: 1; }
.achievement-title { justify-content: flex-start; flex-wrap: wrap; }
.achievement-title strong { font-size: 15px; }
.achievement-details p { margin: 6px 0 10px; color: var(--el-text-color-secondary); line-height: 1.5; }
.achievement-details small { color: var(--el-text-color-secondary); }
.state-card { min-height: 220px; }
@media (max-width: 640px) {
  .toolbar, .records-heading { align-items: stretch; flex-direction: column; }
  .archive-select, .search-input, .completion-select { width: 100%; }
  .filters { flex-direction: column; }
  .goal-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary-heading strong { font-size: 20px; }
  .summary-stats { gap: 10px 16px; }
}
</style>
