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

export type Pair = { label: string; left?: string; right?: string }
export function pairs(a: Node, b: Node): Pair[] {
  if (Array.isArray(a) && Array.isArray(b)) {
    for (const field of ['Id', 'id', 'ID']) {
      const indexes = [a, b].map((rows) => {
        const map = new Map<string, string>()
        rows.forEach((row, i) => {
          const id = child(row, field)
          if (typeof id === 'string') map.set(stringify(id)!, String(i))
          else if (isLosslessNumber(id)) {
            // Match 1, 1.0 and 1e0 without converting the identifier to a JS number.
            const { sign, digits, exponent } = splitNumber(id.toString())
            map.set(sign + digits + 'e' + exponent, String(i))
          }
        })
        return map
      })
      const left = indexes[0]!,
        right = indexes[1]!
      if (left.size !== a.length || right.size !== b.length) continue
      return Array.from(new Set([...right.keys(), ...left.keys()]), (id) => ({
        label: field + '=' + stringify(child(child(b, right.get(id)) ?? child(a, left.get(id)), field)),
        left: left.get(id),
        right: right.get(id),
      }))
    }
  }
  const keys = (value: Node) => (container(value) ? Object.keys(value) : [])
  return Array.from(new Set([...keys(b), ...keys(a)]), (key) => ({
    label: key,
    left: child(a, key) === undefined ? undefined : key,
    right: child(b, key) === undefined ? undefined : key,
  }))
}
