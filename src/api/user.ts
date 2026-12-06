import request from '@/utils/request'

export interface UserInfo {
  id?: string
  CdnExpireAt: string
  GachaLogExpireAt: string
  IsLicensedDeveloper: boolean
  IsMaintainer: boolean
  NormalizedUserName: string
  UserName: string
}

export interface UserListItem extends Omit<UserInfo, 'id'> {
  CreatedAt: string
  _id: string
  email: string
}

export interface UserPage {
  items: UserListItem[]
  total: number
  page: number
  page_size: number
}

export interface UserFields {
  email: string
  password?: string
  IsMaintainer: boolean
  IsLicensedDeveloper: boolean
}

export function getUserInfoApi(fromNavigationGuard = false): Promise<UserInfo> {
  return request.get('/Passport/v2/UserInfo', { fromNavigationGuard })
}

export function getUserListApi(params: { page: number; page_size: number } & Record<string, string | number>): Promise<UserPage> {
  return request.get('/web-api/users', { params })
}

export function createUserApi(data: UserFields & { password: string }): Promise<{ id: string }> {
  return request.post('/web-api/users', data)
}

export function editUserApi(id: string, data: UserFields): Promise<null> {
  return request.put(`/web-api/users/${id}`, data)
}

export function deleteUserApi(id: string): Promise<null> {
  return request.delete(`/web-api/users/${id}`)
}
