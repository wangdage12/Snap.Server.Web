import assert from 'node:assert/strict'
import test from 'node:test'
import { stringify } from 'lossless-json'
import { cloneNode, decode, pairs, restoreArrayItem } from '../src/views/workspace/json.ts'
import { arrayTemplate } from '../src/views/workspace/arrayTemplate.ts'
import { avatarTemplate } from '../src/views/workspace/avatarTemplate.ts'
import { describe, fileFields, nested } from '../src/views/workspace/metadataFields.ts'
import { buildLookup, integerAt, preferredKind, referenceAt } from '../src/views/workspace/references.ts'

test('reference lookup ranks IDs by context and accepts names without losing large integers', () => {
  const lookup = buildLookup([
    { id: '5001', kind: '怪物', name: '测试怪物' },
    { id: '5001', kind: '物品', name: '测试物品' },
    { id: '9007199254740993', kind: '角色', name: '测试角色' },
  ])
  const kind = preferredKind('Genshin/CHS/Achievement.json', 'Id', 'FinishReward')
  assert.equal(lookup.search('500', kind)[0].name, '测试物品')
  assert.equal(lookup.names('5001', kind), '物品 · 测试物品')
  assert.equal(lookup.search('5001').length, 2)
  assert.equal(lookup.search('角色')[0].id, '9007199254740993')
  assert.equal(lookup.names('9999'), '')
})

test('Monaco replaces the full integer and excludes JSON strings and fractional values', () => {
  const line = '  "ItemId": 12345,'
  assert.deepEqual(integerAt(line, 15), { id: '12345', start: 13, end: 18, field: 'ItemId' })
  assert.equal(integerAt('  "Drops": [12, 345]', 19).field, 'Drops')
  for (const value of ['"12345"', '12.345', '123e3', '-1234']) assert.equal(integerAt(value, 4), undefined)
})

test('exact names and same-name alternatives rank above partial matches before limiting results', () => {
  const lookup = buildLookup([
    ...Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1), kind: '物品', name: '测试原石' + i })),
    { id: '101', kind: '物品', name: '原石碎片' },
    { id: '102', kind: '展示物品', name: '原石' },
    { id: '9007199254740993123', kind: '物品', name: '原石' },
    { id: '104', kind: '物品', name: "Hero's Wit" },
  ])
  const results = lookup.search('原石', '物品')
  assert.equal(results.length, 20)
  assert.deepEqual(
    results.slice(0, 3).map((item) => item.id),
    ['9007199254740993123', '102', '101'],
  )
  assert.equal(lookup.search("hero's w")[0].id, '104')
})

test('bare names in JSON values have a full replacement range and preserve surrounding content', () => {
  for (const [line, name, field] of [
    ['{"Name":"✨原石", "ItemId": 原石  }', '原石', 'ItemId'],
    ['  "Drops": [123, Hero’s Wit, 456]', 'Hero’s Wit', 'Drops'],
    ['    神里绫华,', '神里绫华', ''],
    ['[武器·试作2号]', '武器·试作2号', ''],
    ['"ItemId": "a\\"b", "AvatarId": 胡桃', '胡桃', 'AvatarId'],
  ]) {
    const start = line.lastIndexOf(name)
    const token = referenceAt(line, start + name.length + 1)
    assert.deepEqual(token, {
      query: name,
      numeric: false,
      start: start + 1,
      end: start + name.length + 1,
      field,
    })
    assert.deepEqual(referenceAt(line, start + 2), token)
    assert.equal(line.slice(token.start - 1, token.end - 1), name)
  }
})

test('name completion skips strings, keys, JSON literals, exponents and fractions', () => {
  for (const line of [
    '{"原石": "原石"}',
    '{"Name":"转义\\"后, 原石: [原石]"}',
    '"Name": "未闭合, 原石',
    '{原石: true, 胡桃: false}',
    '[true, false, null, -1234, 12.3, 1e3, -2.5E-4, 1e+]',
  ]) {
    for (let column = 1; column <= line.length + 1; column++)
      assert.equal(referenceAt(line, column), undefined, line + ' at ' + column)
  }
})

test('restoring an unchanged node never shares the baseline or rounds its numbers', () => {
  const text = '{"items":[{"Id":9007199254740993123,"ratio":1.00000000000000001,"name":"old"}]}'
  const original = decode(text)
  const draft = cloneNode(original)
  assert.equal(stringify(draft), text)
  draft.items[0].name = 'edited'
  assert.equal(stringify(original), text)
  assert.equal(cloneNode(undefined), undefined)
  assert.equal(cloneNode(null), null)
})

test('numeric identifiers match across decimal notation and remain distinct from strings', () => {
  const left = decode('[{"Id":1.0},{"Id":2.00},{"Id":"1"},{"Id":9007199254740993}]')
  const right = decode('[{"Id":2e0},{"Id":1},{"Id":9007199254740993.0},{"Id":"1"}]')
  assert.deepEqual(
    pairs(left, right).map((row) => row.left),
    ['1', '0', '3', '2'],
  )
})

function note(file, ...parts) {
  const key = parts.pop()
  return describe(parts.reduce(nested, fileFields('Genshin/EN/' + file + '.json')), key)
}

function differences(a, b) {
  return pairs(a, b).filter((row) => row.moved || stringify(a[row.left]) !== stringify(b[row.right]))
}

test('middle insertions and removals leave subsequent records aligned, even with duplicate or missing IDs', () => {
  for (const [source, item] of [
    ['[{"Id":1},{"Id":2},{"Id":3}]', '{"Id":4}'],
    ['[{"Id":1},{"Id":2},{"Id":3}]', '{}'],
    ['[{"Id":0,"Name":"a"},{"Id":0,"Name":"b"}]', '{"Id":0,"Name":"new"}'],
    ['[{"Name":"a"},{"Name":"b"},{"Name":"c"}]', '{"Name":"c"}'],
    ['[1,2,3,1,2]', '1'],
    ['[["a"],["b"],["c"]]', '[null]'],
  ]) {
    const a = decode(source),
      b = cloneNode(a)
    b.splice(1, 0, decode(item))
    for (const [before, after] of [
      [a, b],
      [b, a],
    ]) {
      const diff = differences(before, after)
      assert.equal(diff.length, 1)
      assert.equal(diff[0].left, before === a ? undefined : '1')
      assert.equal(diff[0].right, before === a ? '1' : undefined)
      const draft = cloneNode(after)
      restoreArrayItem(before, draft, pairs(before, draft), diff[0])
      assert.equal(stringify(draft), stringify(before))
    }
  }
  assert.equal(differences(decode('[1,2,3,4]'), decode('[1,3,2,3,5,4]')).length, 2)
})

test('edits, moves and single-row restores use real draft indices after insertion', () => {
  const a = decode('[{"Id":1},{"Id":2,"n":9007199254740993},{"Id":3},{"Id":4}]')
  const b = decode('[{"Id":1},{"Id":5},{"Id":2,"n":1},{"Id":4},{"Id":3}]')
  const diff = differences(a, b)
  assert.deepEqual(
    diff.map((p) => [p.label, p.moved]),
    [
      ['Id=5', false],
      ['Id=2', false],
      ['Id=4', true],
    ],
  )
  restoreArrayItem(a, b, pairs(a, b), diff[1])
  assert.equal(stringify(b[2]), '{"Id":2,"n":9007199254740993}')
  assert.notEqual(b[2], a[1])
  restoreArrayItem(a, b, pairs(a, b), diff[2])
  assert.deepEqual(
    differences(a, b).map((p) => p.label),
    ['Id=5'],
  )
  b.splice(2, 1)
  const rows = pairs(a, b)
  restoreArrayItem(
    a,
    b,
    rows,
    rows.find((p) => p.label === 'Id=2'),
  )
  assert.equal(stringify(b[2]), stringify(a[1]))
  assert.equal(stringify(b[1]), '{"Id":5}')
})

test('unkeyed edits stay within the gap between unchanged records', () => {
  const a = decode('["a","b","c","d"]')
  const b = decode('["a","x","b","C","d"]')
  assert.deepEqual(
    differences(a, b).map((p) => [p.left, p.right]),
    [
      [undefined, '1'],
      ['2', '3'],
    ],
  )
  const monsters = decode('[{"Id":0,"DescribeId":5},{"Id":0,"DescribeId":6}]')
  assert.equal(pairs(monsters, monsters)[1].label, 'DescribeId=6')
})

test('restoring the last original record keeps later additions at the end', () => {
  const a = decode('[{"Id":1},{"Id":2},{"Id":3}]')
  for (const text of ['[{"Id":1},{"Id":3},{"Id":2},{"Id":4}]', '[{"Id":1},{"Id":2},{"Id":4}]']) {
    const b = decode(text)
    const rows = pairs(a, b)
    restoreArrayItem(
      a,
      b,
      rows,
      rows.find((p) => p.label === 'Id=3'),
    )
    assert.equal(stringify(b), '[{"Id":1},{"Id":2},{"Id":3},{"Id":4}]')
  }
})

test('array templates use the full metadata path and avoid scalar arrays', () => {
  const template = (file, ...steps) => JSON.parse(arrayTemplate('Genshin/EN/' + file + '.json', steps).text)
  assert.deepEqual(template('Achievement').FinishReward, { Id: 0, Count: 1 })
  assert.equal(template('Weapon').Affix.Descriptions.length, 5)
  assert.equal(template('Monster').BaseValue.PhysicalSubHurt, 0)
  assert.equal(template('Material').MaterialType, 0)
  assert.equal(template('Weapon', undefined, 'GrowCurves').InitValue, 0)
  assert.deepEqual(template('Weapon', undefined, 'Affix', 'Descriptions'), { Level: 0, Description: '' })
  assert.equal(template('Avatar/10000002', 'SkillDepot', 'Skills').Proud.Parameters[0].Level, 1)
  assert.equal(template('TowerLevel', undefined, 'FirstWaves', undefined, 'Monsters').Count, 1)
  assert.equal(arrayTemplate('Genshin/CHS/Monster.json', [undefined, 'Drops']), undefined)
  assert.equal(arrayTemplate('Genshin/CHS/Weapon.json', ['GrowCurves']), undefined)
  assert.equal(arrayTemplate('Genshin/CHS/Unknown.json'), undefined)
  const modified = template('Weapon')
  modified.Affix.Descriptions[0].Description = 'changed'
  assert.equal(template('Weapon').Affix.Descriptions[0].Description, '')
})

test('field descriptions distinguish files and nested objects', () => {
  const avatar = 'Avatar/10000999'
  assert.equal(note(avatar, 'Id'), '角色 ID')
  assert.equal(note(avatar, 'Costumes', 'Id'), '装扮 ID')
  assert.equal(note(avatar, 'NameCard', 'Name'), '名片名称')
  assert.equal(note(avatar, 'SkillDepot', 'EnergySkill', 'Proud', 'Parameters', 'Id'), '元素爆发等级参数 ID')
  assert.equal(note(avatar, 'SkillDepot', 'Skills', 'Id'), '主动技能 ID')
  assert.equal(note('Weapon', 'Affix', 'Name'), '武器被动技能名称')
  assert.equal(note('Weapon', 'Affix', 'Descriptions', 'Level'), '精炼等级')
  assert.equal(note('Monster', 'BaseValue', 'HpBase'), '怪物基础生命值')
  assert.equal(note('Achievement', 'FinishReward', 'Id'), '成就奖励物品 ID')
  assert.equal(note('Material', 'Name'), '材料名称')
  assert.equal(note('DisplayItem', 'Name'), '展示物品名称')
  assert.equal(note('Unknown', 'Id'), '')
  assert.equal(note(avatar, 'Unknown', 'Id'), '')
})

test('all fields in a new avatar draft have contextual descriptions', () => {
  const model = JSON.parse(avatarTemplate(10000999, '示例角色'))
  assert.equal(model.Id, 10000999)
  assert.equal(model.Name, '示例角色')
  assert.equal(model.SkillDepot.Talents.length, 6)
  function check(value, fields, path) {
    if (Array.isArray(value)) return value.forEach((item) => check(item, fields, path))
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      assert.ok(describe(fields, key), path + '.' + key)
      check(child, nested(fields, key), path + '.' + key)
    }
  }
  check(model, fileFields('Genshin/CHS/Avatar/10000999.json'), 'Avatar')
})
