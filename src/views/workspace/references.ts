import type { MetadataReference } from '@/api/workspace'

export const integer = /^[1-9]\d*$/

// A hint only affects ranking. A numeric ID can refer to multiple kinds of records.
export function preferredKind(path: string, field: string, parent = '') {
  if (/^(Drops|CultivationItems|InputList|OriginItemId|ItemId|MaterialIds?)$/i.test(field)) return '物品'
  if (/^(FirstMonsters|SecondMonsters|DescribeId)$/i.test(field)) return '怪物图鉴'
  if (/Avatar/i.test(field)) return '角色'
  if (/Weapon/i.test(field)) return '武器'
  if (/Monster/i.test(field)) return '怪物'
  if (field === 'Goal') return '成就辑'
  if (field === 'PreviousId') return '成就'
  if (field === 'SetId') return '圣遗物套装'
  if (/^ids?$/i.test(field)) {
    const nested: Record<string, string> = {
      FinishReward: '物品',
      Result: '物品',
      Materials: '物品',
      Monsters: '怪物图鉴',
      Skills: '技能',
      EnergySkill: '元素爆发',
      Inherents: '固有天赋',
      Talents: '命之座',
      Costumes: '装扮',
      TraceEffect: '游迹特效',
    }
    if (parent) return nested[parent] ?? ''
    if (path.includes('/Avatar/')) return '角色'
    const kinds: Record<string, string> = {
      Material: '物品',
      DisplayItem: '展示物品',
      Weapon: '武器',
      Monster: '怪物',
      Achievement: '成就',
      AchievementGoal: '成就辑',
      Reliquary: '圣遗物',
    }
    return kinds[path.split('/').pop()?.split('.')[0] ?? ''] ?? ''
  }
  return ''
}

export function idField(field: string) {
  return /(?:ids?$|^goal$|^drops$|^cultivationitems$|^inputlist$|avatars$|monsters$|^up(?:orange|purple)list$|^materials$)/i.test(
    field,
  )
}

export function referenceName(item: MetadataReference) {
  return item.kind + ' · ' + item.name
}

export function buildLookup(items: MetadataReference[]) {
  const byId = new Map<string, MetadataReference[]>()
  const normalized = items.map((item) => item.name.toLowerCase())
  for (const item of items) {
    const group = byId.get(item.id)
    if (group) group.push(item)
    else byId.set(item.id, [item])
  }
  function names(id: string, kind = '') {
    const group = byId.get(id)
    if (!group) return ''
    const preferred = group.filter((item) => item.kind === kind)
    return (preferred.length ? preferred : group).map(referenceName).join(' / ')
  }
  function search(input: string, kind = '') {
    const query = input.trim().toLowerCase()
    if (!query && !kind) return []
    const numeric = /^\d+$/.test(query)
    // Rank exact, prefix and substring matches before truncating common names.
    // Within each group prefer the field's kind, retaining ambiguous IDs.
    const groups = Array.from({ length: 6 }, () => [] as MetadataReference[])
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!
      const target = numeric ? item.id : normalized[i]!
      const at = target.indexOf(query)
      if (at < 0 || (numeric && at !== 0)) continue
      const rank = target === query ? 0 : at === 0 ? 2 : 4
      const group = groups[rank + (kind && item.kind !== kind ? 1 : 0)]!
      if (group.length < 20) group.push(item)
      if (groups[0]!.length === 20) break
    }
    return groups.flat().slice(0, 20)
  }
  function hasName(input: string) {
    const query = input.trim().toLowerCase()
    return !!query && normalized.some((name) => name.includes(query))
  }
  return { names, search, hasName }
}
export type Lookup = ReturnType<typeof buildLookup>

// Consume quoted strings (including unfinished ones) as a whole. An unquoted
// name may span several words, but never cross a JSON delimiter. Positions are
// 1-based UTF-16 columns, like Monaco's.
export function referenceAt(line: string, column: number) {
  const offset = column - 1
  for (const token of line.matchAll(/"(?:[^"\\]|\\.)*"?|[^"{}\[\],:]+/g)) {
    const raw = token[0]
    const from = token.index!
    const to = from + raw.length
    if (from > offset) break
    if (to < offset || raw.startsWith('"')) continue
    const query = raw.trim()
    const start = to - raw.trimStart().length
    const end = start + query.length
    if (!query || offset < start || offset > end) continue
    if (from && !':[,'.includes(line[from - 1]!)) return
    if (to < line.length && !',]}'.includes(line[to]!)) return
    const numeric = integer.test(query)
    if (!numeric && !/\p{L}/u.test(query)) return
    if (/^(?:true|false|null|-?\d+(?:\.\d*)?[eE][+-]?\d*)$/.test(query)) return
    const prefix = line.slice(0, start)
    const field = /"([^"]+)"\s*:\s*(?:\[[\s\d,]*)?$/.exec(prefix)?.[1] ?? ''
    return { query, numeric, start: start + 1, end: end + 1, field }
  }
}

export function integerAt(line: string, column: number) {
  const token = referenceAt(line, column)
  if (token?.numeric) return { id: token.query, start: token.start, end: token.end, field: token.field }
}
