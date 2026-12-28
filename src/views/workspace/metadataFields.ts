// Mirrors Snap.Hutao/Model/Metadata. Object fields select a child scope, array indices do not.
export interface Fields {
  [name: string]: string | [description: string, children: Fields]
}

function identity(subject: string): Fields {
  return {
    Id: subject + ' ID',
    Name: subject + '名称',
    Description: subject + '说明',
    Icon: subject + '图标资源名',
  }
}
function base(subject: string): Fields {
  return {
    HpBase: subject + '基础生命值',
    AttackBase: subject + '基础攻击力',
    DefenseBase: subject + '基础防御力',
  }
}
function growth(subject: string): Fields {
  return { Type: subject + '成长的战斗属性类型', Value: subject + '使用的成长曲线编号' }
}
function curve(subject: string): Fields {
  return {
    Level: subject + '等级',
    Curves: ['本级成长系数表', { Type: subject + '成长曲线编号', Value: '该等级的成长系数' }],
  }
}
function promote(subject: string): Fields {
  return {
    Id: subject + '突破配置 ID',
    Level: '突破阶段',
    AddProperties: ['突破增加的属性', { Type: '增加的战斗属性类型', Value: '突破加成数值' }],
  }
}
function quantities(subject: string): Fields {
  return { Id: subject + '物品 ID', Count: subject + '数量' }
}
const weaponTypes = '1 单手剑、10 法器、11 双手剑、12 弓、13 长柄武器'
const arkhe = '始基力（0 无、1 荒性、2 芒性、3 圣俗杂座）'
const extraLevel: Fields = {
  Index: '提升的技能（1 普攻、2 元素战技、9 元素爆发）',
  Level: '额外增加的技能等级',
}
function skill(subject: string): Fields {
  return {
    ...identity(subject),
    GroupId: subject + '升级组 ID',
    ExtraLevel: ['附加技能等级', extraLevel],
    Proud: [
      subject + '倍率与成长参数',
      {
        Descriptions: subject + '参数的显示格式与说明',
        Parameters: [
          '各等级参数表',
          {
            Id: subject + '等级参数 ID',
            Level: subject + '等级',
            Parameters: '该等级的倍率等数值，按说明中的占位符顺序排列',
          },
        ],
      },
    ],
  }
}
const avatar: Fields = {
  ...identity('角色'),
  PromoteId: '关联 AvatarPromote 的突破配置 ID',
  Sort: '角色显示顺序',
  Body: '体型（1 少年、2 少女、3 成女、4 成男、5 幼女）',
  SideIcon: '角色侧面头像资源名',
  BeginTime: '角色实装时间，包含时区',
  Quality: '角色星级（4 四星、5 五星、105 特殊五星）',
  Weapon: '角色可用武器类型，' + weaponTypes,
  BaseValue: ['角色初始属性', base('角色')],
  GrowCurves: ['角色属性成长曲线', growth('角色')],
  SkillDepot: [
    '角色技能与命之座',
    {
      Arkhe: arkhe,
      Skills: ['普通攻击、元素战技等主动技能', skill('主动技能')],
      EnergySkill: ['元素爆发', skill('元素爆发')],
      Inherents: ['固有天赋', skill('固有天赋')],
      Talents: [
        '命之座各层效果',
        { ...identity('命之座效果'), ExtraLevel: ['本层提升的技能等级', extraLevel] },
      ],
    },
  ],
  FetterInfo: [
    '角色档案与好感故事',
    {
      Title: '角色称号',
      Detail: '角色详细介绍',
      Association: '角色所属阵营编号',
      Native: '所属地区或组织名称',
      BirthMonth: '生日月份',
      BirthDay: '生日日期',
      VisionBefore: '解锁前的神之眼元素',
      VisionAfter: '解锁后的神之眼元素',
      VisionOverrideLocked: '解锁前替代“神之眼”的标题',
      VisionOverrideUnlocked: '解锁后替代“神之眼”的标题',
      ConstellationBefore: '解锁前的命之座名称',
      ConstellationAfter: '解锁后的命之座名称',
      CvChinese: '中文配音演员',
      CvJapanese: '日文配音演员',
      CvEnglish: '英文配音演员',
      CvKorean: '韩文配音演员',
      CookBonus: [
        '角色特色料理',
        { OriginItemId: '原料理物品 ID', ItemId: '特色料理物品 ID', InputList: '所需食材 ID 列表' },
      ],
      Fetters: ['角色语音条目', { Title: '语音标题', Context: '语音台词' }],
      FetterStories: ['角色故事条目', { Title: '故事标题', Context: '故事正文' }],
    },
  ],
  Costumes: [
    '角色装扮列表',
    {
      Id: '装扮 ID',
      Name: '装扮名称',
      Description: '装扮介绍',
      IsDefault: '是否为默认装扮',
      FrontIcon: '装扮正面头像资源名',
      SideIcon: '装扮侧面头像资源名',
    },
  ],
  CultivationItems: '角色养成材料 ID 列表',
  NameCard: [
    '角色专属名片',
    {
      Name: '名片名称',
      Description: '名片介绍',
      Icon: '名片图标资源名',
      PicturePrefix: '名片背景图资源名前缀',
    },
  ],
  TraceEffect: ['角色绘想游迹特效', { ...identity('游迹特效'), Id: '游迹特效物品 ID' }],
}
function item(subject: string): Fields {
  return {
    ...identity(subject),
    RankLevel: subject + '星级',
    ItemType: subject + '类别编号',
    Rank: subject + '排序权重',
    TypeDescription: subject + '类别的显示文本',
  }
}
const material: Fields = {
  ...item('材料'),
  MaterialType: '材料子类型编号',
  EffectDescription: '使用或消耗后的效果说明',
}
const wave = (half: string): Fields => ({
  Type: half + '波次类型',
  Description: half + '波次说明',
  Monsters: [
    '本波怪物',
    {
      Id: '怪物图鉴 ID',
      Count: '出现数量',
      AttackMonolith: '是否攻击地脉镇石',
      Affixes: ['怪物强化词缀', { Name: '词缀名称', Description: '词缀效果说明' }],
    },
  ],
})
const gadget: Fields = { Name: '机关名称', Description: '机关效果说明' }
const schedule: Fields = { Begin: '本期开始时间', End: '本期结束时间' }
const files: Record<string, Fields> = {
  Avatar: avatar,
  AvatarCurve: curve('角色'),
  AvatarPromote: promote('角色'),
  Achievement: {
    Id: '成就 ID',
    Goal: '所属成就辑 ID，关联 AchievementGoal',
    Order: '成就辑内的排序',
    PreviousId: '前置成就 ID',
    Title: '成就标题',
    Description: '达成条件',
    FinishReward: ['成就完成奖励', quantities('成就奖励')],
    IsDeleteWatcherAfterFinish: '完成后是否移除进度监听',
    Progress: '达成所需的目标进度',
    Icon: '成就图标资源名',
    Version: '成就加入的游戏版本',
    IsDailyQuest: '是否与每日委托相关',
  },
  AchievementGoal: {
    Id: '成就辑 ID',
    Order: '成就辑显示顺序',
    Name: '成就辑名称',
    FinishReward: ['整辑完成奖励', quantities('成就辑奖励')],
    Icon: '成就辑图标资源名',
  },
  Monster: {
    ...identity('怪物'),
    DescribeId: '怪物图鉴 ID，供深境螺旋等数据引用',
    MonsterName: '怪物原始名称',
    Name: '怪物展示名称',
    Title: '怪物称号',
    Type: '怪物类型编号',
    Arkhe: arkhe,
    Affixes: '怪物词缀列表',
    Drops: '掉落物品 ID 列表',
    BaseValue: [
      '怪物初始属性与抗性',
      {
        ...base('怪物'),
        FireSubHurt: '火元素抗性',
        GrassSubHurt: '草元素抗性',
        WaterSubHurt: '水元素抗性',
        ElecSubHurt: '雷元素抗性',
        WindSubHurt: '风元素抗性',
        IceSubHurt: '冰元素抗性',
        RockSubHurt: '岩元素抗性',
        PhysicalSubHurt: '物理抗性',
      },
    ],
    GrowCurves: ['怪物属性成长曲线', growth('怪物')],
  },
  MonsterCurve: curve('怪物'),
  Weapon: {
    ...identity('武器'),
    PromoteId: '关联 WeaponPromote 的突破配置 ID',
    Sort: '武器显示顺序',
    WeaponType: '武器类别，' + weaponTypes,
    RankLevel: '武器星级',
    AwakenIcon: '突破后武器图标资源名',
    CultivationItems: '武器养成材料 ID 列表',
    GrowCurves: ['武器基础属性与副属性成长', { ...growth('武器'), InitValue: '武器该属性的初始数值' }],
    Affix: [
      '武器精炼效果',
      {
        Name: '武器被动技能名称',
        Descriptions: ['各精炼等级的效果', { Level: '精炼等级', Description: '本精炼等级的被动效果说明' }],
      },
    ],
  },
  WeaponCurve: curve('武器'),
  WeaponPromote: promote('武器'),
  DisplayItem: item('展示物品'),
  Item: item('物品'),
  Material: material,
  Combine: {
    Id: '合成配方 ID',
    Type: '合成类别',
    SubType: '合成子类别',
    RecipeType: '配方类型',
    Cost: '合成消耗的摩拉',
    Result: ['合成产物', quantities('产物')],
    Materials: ['消耗的材料', quantities('原料')],
    EffectDescription: '合成效果说明',
  },
  Reliquary: {
    Ids: '同一圣遗物对应的物品 ID 列表',
    RankLevel: '圣遗物星级',
    SetId: '所属套装 ID',
    EquipType: '装备部位',
    ItemType: '物品类型',
    Name: '圣遗物名称',
    Description: '圣遗物说明',
    Icon: '圣遗物图标资源名',
  },
  ReliquarySet: {
    SetId: '圣遗物套装 ID',
    EquipAffixId: '套装效果 ID',
    EquipAffixIds: '扩展套装效果 ID 列表',
    Name: '套装名称',
    Icon: '套装图标资源名',
    NeedNumber: '触发各效果所需件数',
    Descriptions: '对应件数的套装效果说明',
  },
  ReliquaryMainAffix: { Id: '主词条 ID', Type: '主词条战斗属性类型' },
  ReliquaryMainAffixLevel: {
    Rank: '圣遗物星级',
    Level: '强化等级',
    Properties: ['该等级的主词条数值', { Type: '主词条属性类型', Value: '主词条数值' }],
  },
  ReliquarySubAffix: { Id: '副词条 ID', Type: '副词条战斗属性类型', Value: '副词条数值' },
  ProfilePicture: {
    Id: '头像 ID',
    Name: '头像名称',
    Icon: '头像资源名',
    UnlockType: '解锁方式',
    UnlockParameter: '解锁条件参数',
  },
  NameCard: {
    ...identity('名片'),
    RankLevel: '名片星级',
    ItemType: '物品类型',
    Pictures: '名片背景图资源名列表',
  },
  GachaEvent: {
    Name: '祈愿活动名称',
    Version: '游戏版本',
    Order: '本版本祈愿期次',
    Banner: '祈愿海报地址',
    Banner2: '第二张海报地址',
    From: '祈愿开始时间',
    To: '祈愿结束时间',
    Type: '祈愿类型',
    UpOrangeList: '概率提升的五星物品 ID',
    UpPurpleList: '概率提升的四星物品 ID',
  },
  Chapter: {
    Id: '任务章节 ID',
    GroupId: '章节分组 ID',
    BeginQuestId: '起始任务 ID',
    EndQuestId: '结束任务 ID',
    NeedPlayerLevel: '所需冒险等阶',
    Number: '章节序号文本',
    Title: '章节标题',
    Icon: '章节图标',
    ImageTitle: '章节标题图',
    SerialNumberIcon: '序号图标',
    CityId: '所属区域 ID',
    QuestType: '任务类型',
  },
  HyperLinkName: { Id: '超链接词条 ID', Name: '链接显示名称', Description: '词条解释' },
  HardChallengeSchedule: { ...schedule, Id: '幽境危战期数 ID', Name: '挑战名称' },
  RoleCombatSchedule: {
    ...schedule,
    Id: '幻想真境剧诗期数 ID',
    Elements: '允许的元素类型',
    SpecialAvatars: '特邀角色 ID',
    InitialAvatars: '开幕角色 ID',
  },
  TowerSchedule: {
    Id: '深境螺旋期数 ID',
    FloorIds: '本期楼层 ID 列表',
    Open: '开放时间',
    Close: '结束时间',
    BuffName: '渊月祝福名称',
    Descriptions: '祝福效果说明',
    Icon: '祝福图标',
  },
  TowerFloor: {
    Id: '楼层 ID',
    Index: '层数',
    LevelGroupId: '关卡组 ID',
    Background: '楼层背景',
    Descriptions: '地脉异常说明',
    FirstDescriptions: '上半效果说明',
    SecondDescriptions: '下半效果说明',
  },
  TowerLevel: {
    Id: '关卡 ID',
    GroupId: '所属关卡组 ID',
    Index: '间数',
    MonsterLevel: '怪物等级',
    FirstMonsters: '上半怪物图鉴 ID',
    SecondMonsters: '下半怪物图鉴 ID',
    FirstWaves: ['上半波次', wave('上半')],
    SecondWaves: ['下半波次', wave('下半')],
    FirstGadget: ['上半机关', gadget],
    SecondGadget: ['下半机关', gadget],
  },
}

const empty: Fields = {}
const byFile = new Map(Object.entries(files).map(([key, value]) => [key.toLowerCase(), value]))
export function fileFields(path: string): Fields {
  if (/(?:^|\/)Avatar\//i.test(path)) return avatar
  const name =
    path
      .split('/')
      .pop()
      ?.replace(/\.json$/i, '')
      .toLowerCase() ?? ''
  return byFile.get(name) ?? empty
}
export function nested(fields: Fields, key: string): Fields {
  const entry = fields[key]
  return Array.isArray(entry) ? entry[1] : empty
}
export function describe(fields: Fields, key: string) {
  const entry = fields[key]
  return typeof entry === 'string' ? entry : Array.isArray(entry) ? entry[0] : ''
}
