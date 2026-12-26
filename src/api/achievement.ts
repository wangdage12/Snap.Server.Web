import request from '@/utils/request'

export interface AchievementArchive {
  Name: string
  ItemCount: number
}

export interface AchievementItem {
  id: number
  current: number
  status: number
  timestamp: number
}

export interface AchievementMetadataItem {
  Id: number
  Goal: number
  Order: number
  Title: string
  Description: string
  Progress: number
  FinishReward?: { ItemId?: number; Count?: number }
  Icon?: string | null
  Version: string
  IsDailyQuest: boolean
}

export interface AchievementGoalMetadata {
  Id: number
  Order: number
  Name: string
  Icon: string
}

export interface AchievementMetadata {
  achievements: AchievementMetadataItem[]
  goals: AchievementGoalMetadata[]
}

export function getAchievementArchivesApi(): Promise<AchievementArchive[]> {
  return request.get('/Achievement/Entries')
}

export function getAchievementItemsApi(name: string): Promise<AchievementItem[]> {
  return request.post('/Achievement/Retrieve', { Name: name })
}

export function getAchievementMetadataApi(): Promise<AchievementMetadata> {
  return request.get('/metadata/achievements')
}
