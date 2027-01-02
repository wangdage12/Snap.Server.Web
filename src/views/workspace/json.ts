import { isLosslessNumber, parse, splitNumber, stringify, type LosslessNumber } from 'lossless-json'
import type { Content } from '@/api/workspace'

export type Value = string | boolean | null | LosslessNumber | Value[] | { [key: string]: Value }
export type Node = Value | undefined

export function decode(text: Content): Node {
  return text === null ? undefined : (parse(text) as Value)
}
export function cloneNode(value: Node): Node {
  return value === undefined ? undefined : decode(stringify(value)!)
}
export function pretty(text: Content): Content {
  return text === null ? null : stringify(decode(text), null, 2)!
}
export function kind(value: Node) {
  if (value === undefined) return '缺失'
  if (value === null) return '空值'
  if (typeof value === 'string') return '文本'
  if (typeof value === 'boolean') return '布尔'
  if (isLosslessNumber(value)) return '数字'
  return Array.isArray(value) ? '数组' : '对象'
}
export function container(v: Node): v is Value[] | Record<string, Value> {
  return !!v && typeof v === 'object' && !isLosslessNumber(v)
}
export function child(v: Node, key: string | undefined): Node {
  if (!container(v) || key === undefined || !Object.prototype.hasOwnProperty.call(v, key)) return undefined
  return (v as Record<string, Value>)[key]
}
export function summary(v: Node): string {
  if (!container(v)) return stringify(v) ?? '—'
  if (Array.isArray(v)) return '[' + v.length + ' 项]'
  const hints = ['Id', 'id', 'Name', 'Title', 'Icon'].filter((k) =>
    Object.prototype.hasOwnProperty.call(v, k),
  )
  return (
    '{ ' +
    (hints.length
      ? hints.map((k) => k + ': ' + stringify(v[k])).join(' · ')
      : Object.keys(v).slice(0, 5).join(', ')) +
    ' }'
  )
}

export type Pair = { label: string; left?: string; right?: string; moved?: boolean }

function identifiers(rows: Value[], field: string) {
  const keys = new Set<string>()
  for (const row of rows) {
    const id = child(row, field)
    if (typeof id === 'string') keys.add(stringify(id)!)
    else if (isLosslessNumber(id)) {
      // Match 1, 1.0 and 1e0 without converting the identifier to a JS number.
      const { sign, digits, exponent } = splitNumber(id.toString())
      keys.add(sign + digits + 'e' + exponent)
    } else return
  }
  if (keys.size === rows.length) return Array.from(keys)
}

function arrayKeys(a: Value[], b: Value[]) {
  for (const field of ['Id', 'id', 'ID', 'DescribeId', 'SetId']) {
    const left = identifiers(a, field)
    if (!left) continue
    const right = identifiers(b, field)
    if (right) return { field, left, right }
  }
  const content = (v: Value) => stringify(v)!
  return { field: '', left: a.map(content), right: b.map(content) }
}

// Match unchanged ends first so an inserted duplicate doesn't displace a later occurrence.
function matchIndices(left: string[], right: string[]) {
  const matches = new Array<number>(right.length).fill(-1)
  let start = 0,
    endLeft = left.length,
    endRight = right.length
  while (start < Math.min(endLeft, endRight) && left[start] === right[start]) {
    matches[start] = start
    start++
  }
  while (endLeft > start && endRight > start && left[endLeft - 1] === right[endRight - 1]) {
    matches[--endRight] = --endLeft
  }
  if (start === endLeft || start === endRight) return matches
  // Multiple insertions of existing values can otherwise consume a later match.
  // Prefer an ordered alignment whenever one side is a subsequence of the other.
  if (endLeft !== endRight) {
    let i = start,
      j = start
    while (i < endLeft && j < endRight) {
      if (left[i] === right[j]) matches[j++] = i++
      else if (endLeft < endRight) j++
      else i++
    }
    if (endLeft < endRight ? i === endLeft : j === endRight) return matches
  }
  const positions = new Map<string, number[]>()
  for (let i = endLeft - 1; i >= start; i--) {
    const key = left[i]!
    const group = positions.get(key)
    if (group) group.push(i)
    else positions.set(key, [i])
  }
  for (let i = start; i < endRight; i++) matches[i] = positions.get(right[i]!)?.pop() ?? -1
  return matches
}

// The longest increasing subsequence of matched indices preserves relative order.
// Insertions and deletions shift absolute indices without moving any of these rows.
function orderedMatches(matches: number[]) {
  const tails: number[] = []
  const previous: number[] = []
  matches.forEach((left, right) => {
    if (left < 0) return
    let low = 0,
      high = tails.length
    while (low < high) {
      const mid = (low + high) >>> 1
      if (matches[tails[mid]!]! < left) low = mid + 1
      else high = mid
    }
    previous[right] = tails[low - 1] ?? -1
    tails[low] = right
  })
  const ordered = new Set<number>()
  for (let i = tails[tails.length - 1] ?? -1; i >= 0; i = previous[i]!) ordered.add(i)
  return ordered
}

function arrayPairs(a: Value[], b: Value[]): Pair[] {
  const { field, left, right } = arrayKeys(a, b)
  const matches = matchIndices(left, right)
  const ordered = orderedMatches(matches)
  const used = new Set(matches)
  const result: Pair[] = []
  function push(i: number, j: number, moved = false) {
    const label = field
      ? field + '=' + stringify(child(j < 0 ? a[i] : b[j], field))
      : j < 0
        ? '原索引 ' + i
        : String(j)
    result.push({ label, left: i < 0 ? undefined : String(i), right: j < 0 ? undefined : String(j), moved })
  }
  let fromLeft = 0,
    fromRight = 0
  for (let end = 0; end <= b.length; end++) {
    if (end < b.length && !ordered.has(end)) continue
    const limit = end === b.length ? a.length : matches[end]!
    // For unkeyed arrays, compare edits by position only inside each unmatched gap.
    const missing: number[] = []
    for (let i = fromLeft; i < limit; i++) if (!used.has(i)) missing.push(i)
    let index = 0
    for (let j = fromRight; j < end; j++) {
      const i = matches[j]!
      if (i >= 0) push(i, j, true)
      else if (!field && index < missing.length) push(missing[index++]!, j)
      else push(-1, j)
    }
    while (index < missing.length) push(missing[index++]!, -1)
    if (end < b.length) push(limit, end)
    fromLeft = limit + 1
    fromRight = end + 1
  }
  return result
}

export function pairs(a: Node, b: Node): Pair[] {
  if (Array.isArray(a) && Array.isArray(b)) return arrayPairs(a, b)
  const keys = (value: Node) => (container(value) ? Object.keys(value) : [])
  return Array.from(new Set([...keys(b), ...keys(a)]), (key) => ({
    label: key,
    left: child(a, key) === undefined ? undefined : key,
    right: child(b, key) === undefined ? undefined : key,
  }))
}

// Restore relative to surviving neighbours, even when earlier rows have been added or removed.
export function restoreArrayItem(a: Value[], b: Value[], rows: Pair[], row: Pair) {
  const current = row.right === undefined ? undefined : Number(row.right)
  if (current !== undefined) b.splice(current, 1)
  if (row.left === undefined) return
  const original = Number(row.left)
  let target = current
  if (target === undefined || row.moved) {
    target = 0
    for (const other of rows) {
      if (other.moved || other.left === undefined || other.right === undefined) continue
      const index = Number(other.right)
      if (Number(other.left) > original) {
        target = index
        break
      }
      target = index + 1
    }
    if (current !== undefined && current < target) target--
  }
  b.splice(target, 0, cloneNode(a[original])!)
}
