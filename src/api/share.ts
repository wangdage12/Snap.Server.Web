import request from '@/utils/request'

export type ShareType = 'gacha' | 'achievement'

export interface CreateShareInput {
  Type: ShareType
  Archive: string
  ExpireDays: number
  StartTime?: string
  EndTime?: string
}

export interface CreateShareResult {
  Id: string
  Url: string
  ExpiresAt: string
}

export interface SharedData {
  Type: ShareType
  Archive: string
  OwnerEmail: string
  CreatedAt: string
  ExpiresAt: string
  StartTime: string | null
  EndTime: string | null
  Items: Array<Record<string, unknown>>
}

export function createShareApi(data: CreateShareInput): Promise<CreateShareResult> {
  return request.post('/Share/Create', data)
}

export function getShareApi(id: string): Promise<SharedData> {
  return request.get(`/Share/${encodeURIComponent(id)}`)
}
