import request from '@/utils/request'

export interface MetadataSettings {
  repository_url: string
  branch: string
  auto_sync: boolean
  interval_minutes: number
  cdn_base_url: string
  manifest_cache_seconds: number
}

export interface MetadataPublication {
  version: string
  sha256: string
  size: number
  published_at: string
}

export interface MetadataStatus {
  settings: MetadataSettings
  sync_status: 'idle' | 'queued' | 'running' | 'succeeded' | 'failed'
  last_attempt?: number
  last_success_at?: string
  publication?: MetadataPublication
  error?: string
}

export interface GitMetadataMirrorInput {
  name: string
  https_url: string
  web_url: string
  branch: string
}

export interface GitMetadataMirror {
  id: string
  name: string
  https_url: string
  web_url?: string
  branch?: string | null
}

export interface GachaItemMeta {
  id: number
  name: string
  icon: string
  quality: number
  type: 'avatar' | 'weapon' | 'material'
}

const gitRepositories = '/web-api/metadata/git-repositories'

export function getGitMetadataMirrorsApi(): Promise<GitMetadataMirror[]> {
  return request.get(gitRepositories)
}

export function saveGitMetadataMirrorApi(data: GitMetadataMirrorInput, id?: string): Promise<unknown> {
  return id ? request.put(`${gitRepositories}/${id}`, data) : request.post(gitRepositories, data)
}

export function deleteGitMetadataMirrorApi(id: string): Promise<null> {
  return request.delete(`${gitRepositories}/${id}`)
}

export function getGachaItemsApi(): Promise<Record<string, GachaItemMeta>> {
  return request.get('/metadata/gacha-items')
}

function getMetadataStatusApi(): Promise<MetadataStatus> {
  return request.get('/web-api/metadata')
}

function saveMetadataSettingsApi(data: MetadataSettings): Promise<MetadataStatus> {
  return request.put('/web-api/metadata', data)
}

function syncMetadataApi(): Promise<MetadataStatus> {
  return request.post('/web-api/metadata/sync')
}

export { getMetadataStatusApi, saveMetadataSettingsApi, syncMetadataApi }
