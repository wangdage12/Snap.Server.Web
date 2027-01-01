import request from '@/utils/request'

export interface ImageItem {
  description: string
  count: number
  version: string
  author: string | null
}
export interface MetadataReference {
  id: string
  kind: string
  name: string
}
export interface Project {
  id: string
  revision: string
  items: Record<string, ImageItem>
  archives?: string[]
}
export type Content = string | null
export type Status = 'pending' | 'approved' | 'rejected'
export interface Change {
  id: number
  path: string
  author_id: string
  author: string
  description: string
  created: string
  status: Status
  base: Content
  proposal: Content
  reviewer: Content
  reviewed: Content
  comment: Content
  conflicts: string[]
  peers: Record<string, string[]>
}
export type Version = 'original' | 'submitted' | 'base' | 'proposal' | 'final' | 'peer'
export interface Detail extends Omit<Change, 'peers'> {
  texts: Record<Version, Content>
  peerDescription?: string
}
export interface Catalog {
  latest: Content
  source: Content
  revision: number
  files: string[]
  changes: Change[]
}
export interface Export {
  token: string
  expires: number
}
export type ExportJob =
  | { id: string; status: 'queued' | 'running' }
  | { id: string; status: 'failed'; message: string }
  | ({ id: string; status: 'ready' } & Export)
const images = '/web-api/workspace/images'
const meta = '/web-api/workspace/metadata'
const options = { timeout: 180000 }

async function download(url: string, filename: string) {
  const blob: Blob = await request.get(url, { timeout: 0, responseType: 'blob' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export const projects = {
  list: (): Promise<Project> => request.get(images, options),
  entry: (id: string, action: string, path: string, version?: string, target?: string) =>
    request.post(`${images}/${id}/entries`, { action, path, version, target }, options),
  upload: (id: string, file: File, path?: string, version?: string): Promise<number | null> => {
    const form = new FormData()
    form.append('file', file)
    if (path && version) {
      form.append('path', path)
      form.append('version', version)
    }
    return request.post(`${images}/${id}/${path ? 'upload' : 'log'}`, form, options)
  },
  preview: (id: string, path: string): Promise<Blob> =>
    request.get(`${images}/${id}/preview`, { params: { path }, responseType: 'blob' }),
  clearMissing: (project: Project): Promise<number> =>
    request.post(`${images}/${project.id}/clear-missing`, { revision: project.revision }, options),
  finish: (project: Project): Promise<string> =>
    request.post(`${images}/${project.id}/finish`, { revision: project.revision }, options),
  archive: (id: string) => download(`${images}/archives/${id}`, `static-${id}.zip`),
}
export const metadata = {
  references: (locale: string): Promise<MetadataReference[]> =>
    request.get(meta + '/references', { params: { locale }, ...options }),
  catalog: (): Promise<Catalog> => request.get(meta, options),
  file: (path: string): Promise<{ base: Content; text: Content }> =>
    request.get(meta + '/file', { params: { path }, ...options }),
  submit: (path: string, base: Content, text: Content, description: string): Promise<number> =>
    request.post(meta + '/changes', { path, base, text, description }, options),
  detail: (id: number, peer?: number): Promise<Detail> =>
    request.get(`${meta}/changes/${id}`, { params: { peer }, ...options }),
  review: (
    id: number,
    base: Content,
    status: Exclude<Status, 'pending'>,
    comment: string,
    text: Content,
    resolved: boolean,
  ) => request.post(`${meta}/changes/${id}/review`, { base, status, comment, text, resolved }, options),
  overwrite: (source: string, revision: number) =>
    request.post(meta + '/overwrite', { source, revision }, options),
  pack: (revision: number): Promise<ExportJob> => request.post(meta + '/exports', { revision }),
  exportStatus: (id: string): Promise<ExportJob> => request.get(`${meta}/exports/${id}/status`),
  download: (token: string) => download(meta + '/exports/' + token, 'Genshin.zip'),
}
