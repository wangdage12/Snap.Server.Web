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
    const exact = byId.get(query) ?? []
    const preferred: MetadataReference[] = [],
      other: MetadataReference[] = []
    for (const item of items) {
      if (item.id === query) continue
      if (numeric ? !item.id.startsWith(query) : !item.name.toLowerCase().includes(query)) continue
      if (kind && item.kind === kind) preferred.push(item)
      else if (other.length < 20) other.push(item)
      if (preferred.length === 20 || (!kind && other.length === 20)) break
    }
    return [
      ...exact.filter((item) => item.kind === kind),
      ...exact.filter((item) => item.kind !== kind),
      ...preferred,
      ...other,
    ].slice(0, 20)
  }
  return { names, search }
}
export type Lookup = ReturnType<typeof buildLookup>

// Identify an integer under the cursor without interpreting digits in strings,
// exponents or fractions as IDs. Monaco positions are 1-based.
export function integerAt(line: string, column: number) {
  const offset = column - 1
  for (const token of line.matchAll(/"(?:[^"\\]|\\.)*"?|-?\d+(?:\.\d*)?(?:[eE][+-]?\d*)?/g)) {
    const start = token.index!,
      end = start + token[0].length
    if (start > offset) break
    if (end < offset) continue
    if (!integer.test(token[0])) return
    const prefix = line.slice(0, start)
    const field = /"([^"]+)"\s*:\s*(?:\[[\s\d,]*)?$/.exec(prefix)?.[1] ?? ''
    return { id: token[0], start: start + 1, end: end + 1, field }
  }
}
