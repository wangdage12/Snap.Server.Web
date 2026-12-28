import assert from 'node:assert/strict'
import test from 'node:test'
import { stringify } from 'lossless-json'
import { cloneNode, decode, pairs } from '../src/views/workspace/json.ts'
import { avatarTemplate } from '../src/views/workspace/avatarTemplate.ts'
import { describe, fileFields, nested } from '../src/views/workspace/metadataFields.ts'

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
