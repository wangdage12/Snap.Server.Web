<template>
  <div class="share-page">
    <header class="share-header">
      <img src="/HT_logo.png" alt="Snap Hutao" class="logo" />
      <div class="header-copy">
        <span class="eyebrow">SNAP HUTAO · 数据分享</span>
        <h1 v-if="shared">{{ shared.OwnerEmail }} 分享的 {{ shared.Archive }}{{ shared.Type === 'gacha' ? '祈愿记录' : '成就数据' }}</h1>
        <h1 v-else>查看分享数据</h1>
        <p v-if="shared">存档 {{ shared.Archive }} · 有效期至 {{ formatDate(shared.ExpiresAt) }}</p>
      </div>
    </header>

    <main class="share-content">
      <el-card v-if="loading" class="state-card"><el-skeleton :rows="6" animated /></el-card>
      <el-card v-else-if="loadError" class="state-card">
        <el-empty :description="loadError" />
      </el-card>
      <template v-else-if="shared?.Type === 'gacha'">
        <section v-if="shared.StartTime || shared.EndTime" class="range-note">
          分享包含的记录范围 {{ shared.StartTime ? formatDate(shared.StartTime) : '最早记录' }} 至 {{ shared.EndTime ? formatDate(shared.EndTime) : '最新记录' }}
        </section>
        <el-card class="gacha-filter-card">
          <div class="share-filters">
            <el-date-picker
              v-model="gachaDateRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              format="YYYY-MM-DD"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              clearable
            />
            <el-select v-model="gachaStarFilter" class="star-filter">
              <el-option label="全部星级" value="all" />
              <el-option label="5 星" value="5" />
              <el-option label="4 星" value="4" />
              <el-option label="3 星" value="3" />
            </el-select>
          </div>
        </el-card>
        <div class="stat-grid">
          <button
            type="button"
            class="stat-card total-card"
            :class="{ selected: selectedGachaType === null }"
            @click="selectedGachaType = null"
          >
            <span>全部卡池</span>
            <strong>{{ dateFilteredGachaItems.length.toLocaleString() }} 抽</strong>
            <small>{{ totalStar5 }} 个五星 · {{ totalStar4 }} 个四星</small>
          </button>
          <button
            v-for="stat in gachaStats"
            :key="stat.type"
            type="button"
            class="stat-card"
            :class="{ selected: selectedGachaType === stat.type }"
            @click="selectedGachaType = stat.type"
          >
            <span>{{ stat.name }}</span>
            <strong>{{ stat.count.toLocaleString() }} 抽</strong>
            <small>{{ stat.star5 }} 个五星 · {{ stat.star4 }} 个四星</small>
            <small>平均 {{ stat.avgPity.toFixed(1) }} 抽 · 当前垫 {{ stat.currentPity }} 抽</small>
          </button>
        </div>
        <el-card v-if="selectedStar5Items.length" class="data-card">
          <template #header>
            <div class="section-heading">
              <h2>{{ selectedGachaName }} · 五星出货</h2>
              <span>{{ selectedStar5Items.length }} 条</span>
            </div>
          </template>
          <div class="wish-list">
            <article v-for="item in selectedStar5Items" :key="`${item.GachaType}-${item.Id}`" class="wish-row">
              <img :src="itemIcon(item.ItemId)" :alt="itemName(item.ItemId)" class="item-icon star5" />
              <div class="wish-details">
                <strong class="star5">{{ itemName(item.ItemId) }}</strong>
                <span>{{ gachaTypeName(item.GachaType) }}</span>
              </div>
              <span class="pity-tag" :style="getPityStyle(item.pity)">{{ item.pity }} 抽</span>
              <time>{{ formatDate(item.Time) }}</time>
            </article>
          </div>
        </el-card>
        <el-card class="data-card">
          <template #header>
            <div class="section-heading">
              <h2>{{ selectedGachaName }} · 详细记录</h2>
              <span>{{ filteredGachaItems.length }} 条</span>
            </div>
          </template>
          <el-empty v-if="!filteredGachaItems.length" description="当前筛选条件没有祈愿记录" />
          <div v-else class="wish-list">
            <article v-for="item in displayedGachaItems" :key="`${item.GachaType}-${item.Id}`" class="wish-row">
              <img :src="itemIcon(item.ItemId)" :alt="itemName(item.ItemId)" class="item-icon" :class="qualityClass(item.ItemId)" />
              <div class="wish-details">
                <strong :class="qualityClass(item.ItemId)">{{ itemName(item.ItemId) }}</strong>
                <span>{{ gachaTypeName(item.GachaType) }}</span>
              </div>
              <span v-if="qualityClass(item.ItemId) === 'star5'" class="pity-tag" :style="getPityStyle(pityById.get(gachaItemKey(item)) ?? 0)">
                {{ pityById.get(gachaItemKey(item)) ?? 0 }} 抽
              </span>
              <time>{{ formatDate(item.Time) }}</time>
            </article>
            <el-button v-if="displayedGachaItems.length < filteredGachaItems.length" plain @click="showMoreGachaItems">
              加载更多记录
            </el-button>
          </div>
        </el-card>
      </template>

      <template v-else-if="shared?.Type === 'achievement'">
        <el-card class="achievement-summary">
          <div class="summary-top">
            <div><span>已完成成就</span><strong>{{ completedAchievements }} / {{ achievementMetadata?.achievements.length ?? 0 }}</strong></div>
            <div class="primogems"><span>成就原石</span><strong>{{ achievementPrimogems }}</strong></div>
          </div>
          <el-progress :percentage="achievementPercent" :stroke-width="12" />
        </el-card>
        <div class="goal-grid">
          <button
            v-for="goal in goalStats"
            :key="goal.id"
            type="button"
            class="goal-card"
            :class="{ selected: selectedGoal === goal.id }"
            @click="selectedGoal = goal.id"
          >
            <div class="goal-top"><strong>{{ goal.name }}</strong><span>{{ goal.completed }} / {{ goal.total }}</span></div>
            <el-progress :percentage="goal.percent" :show-text="false" />
          </button>
        </div>
        <el-card class="data-card">
          <template #header>
            <div class="section-heading"><h2>{{ selectedGoalName }} · 成就列表</h2><span>{{ selectedGroupAchievements.length }} 项</span></div>
          </template>
          <el-empty v-if="!achievementMetadata" description="成就目录暂不可用" />
          <div v-else class="achievement-list">
            <article v-for="item in selectedGroupAchievements" :key="item.meta.Id" class="achievement-row">
              <img v-if="item.meta.Icon" :src="achievementIcon(item.meta.Icon)" alt="" class="achievement-icon" />
              <div class="achievement-details">
                <div class="achievement-title">
                  <strong>{{ item.meta.Title }}</strong>
                  <el-tag :type="item.completed ? 'success' : 'info'" size="small">{{ item.completed ? '已完成' : '未完成' }}</el-tag>
                </div>
                <p>{{ item.meta.Description }}</p>
                <el-progress
                  v-if="!item.completed && item.meta.Progress > 1"
                  :percentage="Math.min(100, Math.round(item.current / item.meta.Progress * 100))"
                  :format="() => `${Math.min(item.current, item.meta.Progress)} / ${item.meta.Progress}`"
                  :stroke-width="6"
                />
                <small v-if="item.completed && item.timestamp">完成于 {{ formatDate(new Date(item.timestamp * 1000).toISOString()) }}</small>
              </div>
            </article>
          </div>
        </el-card>
      </template>
    </main>
    <footer class="share-footer">Snap Hutao · 只读分享 · 内容将在有效期后自动失效</footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getGachaItemsApi, type GachaItemMeta } from '@/api/metadata'
import { getAchievementMetadataApi, type AchievementItem, type AchievementMetadata } from '@/api/achievement'
import { getShareApi, type SharedData } from '@/api/share'
import type { GachaLogItem } from '@/api/gachaLog'

interface SharedStar5Item extends GachaLogItem {
  pity: number
}

interface SharedGachaStat {
  type: number
  name: string
  count: number
  star5: number
  star4: number
  currentPity: number
  avgPity: number
  star5ItemsWithPity: SharedStar5Item[]
}

const route = useRoute()
const loading = ref(true)
const loadError = ref('')
const shared = ref<SharedData>()
const gachaMetadata = ref<Record<string, GachaItemMeta>>({})
const achievementMetadata = ref<AchievementMetadata>()
const STATIC_BASE_URL = 'https://htserver.wdg12.work/static/raw'
const GACHA_PAGE_SIZE = 100
const displayedGachaCount = ref(GACHA_PAGE_SIZE)
const gachaDateRange = ref<[string, string] | null>(null)
const gachaStarFilter = ref<'all' | '3' | '4' | '5'>('all')
const selectedGachaType = ref<number | null>(null)
const selectedGoal = ref<number | null>(null)
const gachaTypeNames: Record<number, string> = {
  100: '新手祈愿', 200: '常驻祈愿', 301: '角色活动祈愿', 302: '武器活动祈愿', 500: '集录祈愿',
}

const gachaItems = computed(() => (shared.value?.Items ?? []) as unknown as GachaLogItem[])
const dateFilteredGachaItems = computed(() => {
  if (!gachaDateRange.value) return gachaItems.value
  const start = new Date(`${gachaDateRange.value[0]}T00:00:00`).getTime()
  const end = new Date(`${gachaDateRange.value[1]}T23:59:59.999`).getTime()
  return gachaItems.value.filter(item => {
    const time = new Date(item.Time).getTime()
    return time >= start && time <= end
  })
})
const sortedGachaItems = computed(() => [...dateFilteredGachaItems.value].sort((left, right) => {
  return new Date(right.Time).getTime() - new Date(left.Time).getTime()
}))
const displayedGachaItems = computed(() => filteredGachaItems.value.slice(0, displayedGachaCount.value))
const gachaStats = computed(() => {
  const stats = new Map<number, SharedGachaStat>()
  const pityByType = new Map<number, number>()
  for (const item of dateFilteredGachaItems.value) {
    const type = item.GachaType === 400 ? 301 : item.GachaType
    const stat: SharedGachaStat = stats.get(type) ?? {
      type,
      name: gachaTypeNames[type] ?? `未知类型 ${type}`,
      count: 0,
      star5: 0,
      star4: 0,
      currentPity: 0,
      avgPity: 0,
      star5ItemsWithPity: [],
    }
    stat.count++
    const pity = (pityByType.get(type) ?? 0) + 1
    pityByType.set(type, pity)
    const quality = gachaMetadata.value[String(item.ItemId)]?.quality ?? 3
    if (quality >= 5) {
      stat.star5++
      stat.star5ItemsWithPity.push({ ...item, pity })
      pityByType.set(type, 0)
    }
    else if (quality === 4) stat.star4++
    stats.set(type, stat)
  }
  for (const stat of stats.values()) {
    stat.currentPity = pityByType.get(stat.type) ?? 0
    stat.avgPity = stat.star5ItemsWithPity.length
      ? stat.star5ItemsWithPity.reduce((total, item) => total + item.pity, 0) / stat.star5ItemsWithPity.length
      : 0
    stat.star5ItemsWithPity.sort((left, right) => new Date(right.Time).getTime() - new Date(left.Time).getTime())
  }
  return [...stats.values()].sort((left, right) => [301, 302, 200, 500, 100].indexOf(left.type) - [301, 302, 200, 500, 100].indexOf(right.type))
})
const totalStar5 = computed(() => gachaStats.value.reduce((sum, stat) => sum + stat.star5, 0))
const totalStar4 = computed(() => gachaStats.value.reduce((sum, stat) => sum + stat.star4, 0))
const selectedGachaStat = computed(() => gachaStats.value.find(stat => stat.type === selectedGachaType.value))
const selectedGachaName = computed(() => selectedGachaStat.value?.name ?? '全部卡池')
const selectedStar5Items = computed(() => selectedGachaType.value === null
  ? gachaStats.value.flatMap(stat => stat.star5ItemsWithPity).sort((left, right) => new Date(right.Time).getTime() - new Date(left.Time).getTime())
  : selectedGachaStat.value?.star5ItemsWithPity ?? [])
const pityById = computed(() => new Map(selectedStar5Items.value.map(item => [gachaItemKey(item), item.pity])))
const filteredGachaItems = computed(() => sortedGachaItems.value.filter(item => {
  if (selectedGachaType.value !== null && (item.GachaType === 400 ? 301 : item.GachaType) !== selectedGachaType.value) {
    return false
  }
  const quality = gachaMetadata.value[String(item.ItemId)]?.quality ?? 3
  if (gachaStarFilter.value === '5') return quality >= 5
  if (gachaStarFilter.value !== 'all') return quality === Number(gachaStarFilter.value)
  return true
}))
const selectedGroupAchievements = computed(() => sharedAchievements.value.filter(item => {
  return selectedGoal.value === null || item.meta.Goal === selectedGoal.value
}))
const selectedGoalName = computed(() => goalStats.value.find(goal => goal.id === selectedGoal.value)?.name ?? '成就')
const achievementItemById = computed(() => new Map(
  ((shared.value?.Items ?? []) as unknown as AchievementItem[]).map(item => [item.id, item]),
))
const sharedAchievements = computed(() => (achievementMetadata.value?.achievements ?? []).map(meta => {
  const item = achievementItemById.value.get(meta.Id)
  return { meta, current: item?.current ?? 0, timestamp: item?.timestamp ?? 0, completed: (item?.status ?? -1) >= 2 }
}).sort((left, right) => left.meta.Order - right.meta.Order))
const completedAchievements = computed(() => sharedAchievements.value.filter(item => item.completed).length)
const achievementPercent = computed(() => sharedAchievements.value.length
  ? Math.round(completedAchievements.value / sharedAchievements.value.length * 100)
  : 0)
const achievementPrimogems = computed(() => sharedAchievements.value.reduce((sum, item) => {
  return sum + (item.completed ? item.meta.FinishReward?.Count ?? 0 : 0)
}, 0))
const goalStats = computed(() => (achievementMetadata.value?.goals ?? []).map(goal => {
  const achievements = sharedAchievements.value.filter(item => item.meta.Goal === goal.Id)
  const completed = achievements.filter(item => item.completed).length
  return {
    id: goal.Id,
    name: goal.Name,
    total: achievements.length,
    completed,
    percent: achievements.length ? Math.round(completed / achievements.length * 100) : 0,
    order: goal.Order,
  }
}).filter(goal => goal.total > 0).sort((left, right) => left.order - right.order))

function getPityStyle(pity: number): Record<string, string> {
  if (pity <= 10) return { backgroundColor: '#ffd700', color: '#333' }
  if (pity <= 30) return { backgroundColor: '#22c55e', color: '#fff' }
  if (pity <= 60) return { backgroundColor: '#3b82f6', color: '#fff' }
  if (pity <= 75) return { backgroundColor: '#f59e0b', color: '#fff' }
  return { backgroundColor: '#ef4444', color: '#fff' }
}

function itemName(id: number) {
  return gachaMetadata.value[String(id)]?.name ?? `未知物品（${id}）`
}

function gachaItemKey(item: GachaLogItem) {
  return `${item.GachaType}-${item.Id}`
}

function itemIcon(id: number) {
  const item = gachaMetadata.value[String(id)]
  const category = item?.type === 'avatar' ? 'AvatarIcon' : item?.type === 'weapon' ? 'EquipIcon' : 'ItemIcon'
  return item?.icon
    ? `${STATIC_BASE_URL}/${category}/${encodeURIComponent(item.icon)}.png`
    : '/HT_logo.png'
}

function qualityClass(id: number) {
  const quality = gachaMetadata.value[String(id)]?.quality ?? 3
  return quality >= 5 ? 'star5' : quality === 4 ? 'star4' : ''
}

function gachaTypeName(type: number) {
  return gachaTypeNames[type === 400 ? 301 : type] ?? `未知类型 ${type}`
}

function achievementIcon(icon: string) {
  return `${STATIC_BASE_URL}/AchievementIcon/${encodeURIComponent(icon)}.png`
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function showMoreGachaItems() {
  displayedGachaCount.value += GACHA_PAGE_SIZE
}

watch([gachaDateRange, gachaStarFilter, selectedGachaType], () => {
  displayedGachaCount.value = GACHA_PAGE_SIZE
})

async function initialize() {
  try {
    shared.value = await getShareApi(String(route.params.id))
    if (shared.value.Type === 'gacha') {
      gachaMetadata.value = await getGachaItemsApi()
      selectedGachaType.value = gachaStats.value[0]?.type ?? null
    } else {
      achievementMetadata.value = await getAchievementMetadataApi()
      selectedGoal.value = goalStats.value[0]?.id ?? null
    }
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '分享链接不存在或已过期'
  } finally {
    loading.value = false
  }
}

onMounted(initialize)
</script>

<style scoped>
.share-page { min-height: 100vh; padding: 24px max(18px, calc((100vw - 1120px) / 2)); background: var(--main-bg); }
.share-header { display: flex; align-items: center; gap: 18px; max-width: 1120px; margin: 0 auto 24px; padding: 22px 26px; border: 1px solid var(--border-color); border-radius: 14px; background: var(--header-bg); box-shadow: 0 8px 30px rgb(20 28 43 / 6%); }
.logo { width: 52px; height: 52px; object-fit: contain; flex: 0 0 auto; }
.header-copy { min-width: 0; }
.eyebrow { color: var(--aside-active); font-size: 11px; letter-spacing: .12em; font-weight: 700; }
.share-header h1 { margin: 6px 0 4px; font-size: clamp(18px, 3vw, 25px); line-height: 1.35; overflow-wrap: anywhere; }
.share-header p { margin: 0; color: var(--text-color); opacity: .65; font-size: 13px; }
.share-content { display: grid; gap: 16px; max-width: 1120px; margin: 0 auto; }
.range-note { padding: 12px 16px; border-radius: 8px; background: var(--header-bg); color: var(--text-color); }
.stat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
.gacha-filter-card :deep(.el-card__body) { padding: 14px 18px; }
.share-filters { display: flex; align-items: center; gap: 12px; }
.star-filter { width: 140px; }
.stat-card { display: grid; gap: 8px; min-width: 0; padding: 16px; border: 1px solid var(--el-border-color); border-radius: 12px; text-align: left; color: var(--el-text-color-primary); background: var(--el-bg-color); cursor: pointer; font: inherit; transition: border-color .18s, box-shadow .18s; }
.stat-card:hover { border-color: var(--el-color-primary-light-5); }
.stat-card.selected { border-color: var(--el-color-primary); box-shadow: 0 0 0 1px var(--el-color-primary); }
.stat-card span, .stat-card small { color: var(--el-text-color-secondary); }
.stat-card strong { font-size: 23px; }
.total-card { border-color: var(--el-color-primary-light-5); }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.section-heading h2 { margin: 0; font-size: 17px; }
.section-heading span { color: var(--el-text-color-secondary); }
.wish-list { display: grid; }
.wish-row { display: flex; align-items: center; gap: 12px; padding: 12px 2px; border-bottom: 1px solid var(--el-border-color-lighter); }
.wish-row:last-child { border-bottom: 0; }
.item-icon { width: 46px; height: 46px; border-radius: 8px; object-fit: cover; background: rgb(0 0 0 / 5%); }
.item-icon.star5 { box-shadow: 0 0 9px rgb(245 158 11 / 55%); }
.item-icon.star4 { box-shadow: 0 0 7px rgb(168 85 247 / 50%); }
.wish-details { display: grid; gap: 5px; min-width: 0; flex: 1; }
.wish-details span, .wish-row time { color: var(--el-text-color-secondary); font-size: 13px; }
.wish-row time { text-align: right; }
.pity-tag { padding: 4px 9px; border-radius: 6px; font-size: 12px; font-weight: 700; white-space: nowrap; }
.star5 { color: #d99000; }
.star4 { color: #9c4ed3; }
.achievement-summary :deep(.el-card__body) { display: grid; gap: 16px; }
.summary-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.summary-top div { display: grid; gap: 5px; }
.summary-top span { color: var(--el-text-color-secondary); }
.summary-top strong { font-size: 26px; }
.primogems { text-align: right; }
.goal-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
.goal-card { display: grid; gap: 12px; min-width: 0; padding: 16px; border: 1px solid var(--el-border-color); border-radius: 12px; text-align: left; color: var(--el-text-color-primary); background: var(--el-bg-color); cursor: pointer; font: inherit; }
.goal-card.selected { border-color: var(--el-color-primary); box-shadow: 0 0 0 1px var(--el-color-primary); }
.goal-top { display: flex; justify-content: space-between; gap: 10px; }
.goal-top span { color: var(--el-text-color-secondary); font-size: 13px; white-space: nowrap; }
.achievement-list { display: grid; }
.achievement-row { display: flex; gap: 14px; padding: 14px 2px; border-bottom: 1px solid var(--el-border-color-lighter); }
.achievement-row:last-child { border-bottom: 0; }
.achievement-icon { width: 46px; height: 46px; object-fit: contain; flex: 0 0 auto; }
.achievement-details { flex: 1; min-width: 0; }
.achievement-title { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.achievement-details p { margin: 6px 0 10px; color: var(--el-text-color-secondary); line-height: 1.5; }
.achievement-details small { color: var(--el-text-color-secondary); }
.state-card { max-width: 1120px; margin: 0 auto; }
.share-footer { max-width: 1120px; margin: 24px auto 0; text-align: center; color: var(--el-text-color-secondary); font-size: 12px; }
@media (max-width: 640px) {
  .share-page { padding: 12px; }
  .share-header { align-items: flex-start; gap: 12px; padding: 16px; margin-bottom: 16px; }
  .logo { width: 40px; height: 40px; }
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .stat-card strong { font-size: 18px; }
  .share-filters { align-items: stretch; flex-direction: column; }
  .star-filter { width: 100%; }
  .wish-row { gap: 9px; }
  .item-icon { width: 40px; height: 40px; }
  .wish-row time { max-width: 112px; font-size: 11px; }
  .summary-top strong { font-size: 21px; }
  .goal-grid { grid-template-columns: 1fr; }
}
</style>
