// Shapes from Genshin metadata. Keep placeholders independent of published IDs,
// translations and resources. Nested arrays reuse the same structure as their parent.
const named = { Id: 0, Name: '', Description: '', Icon: '' }
const item = { ...named, RankLevel: 1, Rank: 0, ItemType: 2, TypeDescription: '' }
const quantity = { Id: 0, Count: 1 }
const property = { Type: 0, Value: 0 }
const curve = { Level: 1, Curves: [property] }
const promote = { Id: 0, Level: 0, AddProperties: [property] }
const time = '1970-01-01T00:00:00+08:00'
const schedule = { Id: 0, Begin: time, End: time }
const wave = { Type: 0, Monsters: [{ AttackMonolith: false, Id: 0, Count: 1 }] }
const skill = {
  ...named,
  GroupId: 0,
  SpecialEnergyType: 0,
  Proud: { Descriptions: [], Parameters: [{ Id: 0, Level: 1, Parameters: [] }], Display: 0 },
}
const story = { Title: '', Context: '' }
const avatar = {
  GrowCurves: [property],
  SkillDepot: {
    Skills: [{ ...skill, CdTime: 0 }],
    EnergySkill: { ...skill, CdTime: 0 },
    Inherents: [skill],
    Talents: [named],
  },
  FetterInfo: { Fetters: [story], FetterStories: [story] },
  Costumes: [{ Id: 0, Name: '', Description: '', IsDefault: false, FrontIcon: '', SideIcon: '' }],
}

const files: Record<string, [string, object]> = {
  Achievement: [
    '成就',
    {
      Id: 0,
      Goal: 0,
      Order: 0,
      PreviousId: 0,
      Title: '',
      Description: '',
      FinishReward: quantity,
      IsDeleteWatcherAfterFinish: true,
      Progress: 1,
      Icon: '',
      Version: '',
      IsDailyQuest: false,
    },
  ],
  AchievementGoal: ['成就辑', { Id: 0, Order: 0, Name: '', FinishReward: quantity, Icon: '' }],
  AvatarCurve: ['角色成长曲线', curve],
  AvatarPromote: ['角色突破', promote],
  Weapon: [
    '武器',
    {
      ...named,
      PromoteId: 0,
      Sort: 0,
      WeaponType: 1,
      RankLevel: 5,
      AwakenIcon: '',
      GrowCurves: [
        { InitValue: 0, Type: 4, Value: 0 },
        { InitValue: 0, ...property },
      ],
      Affix: {
        Name: '',
        Descriptions: Array.from({ length: 5 }, (_, Level) => ({ Level, Description: '' })),
      },
      CultivationItems: [],
    },
  ],
  WeaponCurve: ['武器成长曲线', curve],
  WeaponPromote: ['武器突破', promote],
  Monster: [
    '怪物',
    {
      Id: 0,
      DescribeId: 0,
      MonsterName: '',
      Name: '',
      Title: '',
      Description: '',
      Icon: '',
      Type: 0,
      Arkhe: 0,
      Affixes: [],
      Drops: [],
      BaseValue: {
        FireSubHurt: 0,
        GrassSubHurt: 0,
        WaterSubHurt: 0,
        ElecSubHurt: 0,
        WindSubHurt: 0,
        IceSubHurt: 0,
        RockSubHurt: 0,
        PhysicalSubHurt: 0,
        HpBase: 0,
        AttackBase: 0,
        DefenseBase: 0,
      },
      GrowCurves: [1, 4, 7].map((Type) => ({ Type, Value: 0 })),
    },
  ],
  MonsterCurve: ['怪物成长曲线', curve],
  Material: ['材料', { ...item, MaterialType: 0, EffectDescription: '' }],
  Item: ['物品', item],
  DisplayItem: ['展示物品', { ...item, ItemType: 5 }],
  Combine: [
    '合成配方',
    {
      Id: 0,
      Type: 0,
      SubType: 0,
      Result: quantity,
      Cost: 0,
      Materials: [quantity],
      EffectDescription: '',
      RecipeType: 0,
    },
  ],
  CookRecipe: [
    '料理食谱',
    {
      ...named,
      EffectDescription: [],
      CookMethod: 0,
      FoodType: 0,
      IsDefaultUnlocked: false,
      MaxProficiency: 0,
      RankLevel: 1,
      QualityOutput: [quantity, quantity, quantity],
      Input: [quantity],
    },
  ],
  NameCard: ['名片', { ...named, RankLevel: 4, ItemType: 2, Pictures: [], SpecialDescription: '' }],
  ProfilePicture: ['头像', { Id: 0, Icon: '', Name: '', UnlockType: 0, UnlockParameter: 0 }],
  Reliquary: [
    '圣遗物',
    {
      Ids: [],
      RankLevel: 5,
      SetId: 0,
      EquipType: 0,
      ItemType: 3,
      Name: '',
      Description: '',
      Icon: '',
      SortOrder: 0,
    },
  ],
  ReliquarySet: [
    '圣遗物套装',
    {
      SetId: 0,
      EquipAffixId: 0,
      EquipAffixIds: [],
      NeedNumber: [2, 4],
      Name: '',
      Icon: '',
      Descriptions: ['', ''],
    },
  ],
  ReliquaryAffixWeight: [
    '圣遗物词条权重',
    {
      AvatarId: 0,
      HpPercent: 0,
      AttackPercent: 0,
      DefensePercent: 0,
      Critical: 0,
      CriticalHurt: 0,
      ElementMastery: 0,
      ChargeEfficiency: 0,
      HealAdd: 0,
      PhysicalAddHurt: 0,
      AddHurt: 0,
      ElementType: 0,
    },
  ],
  ReliquaryMainAffix: ['圣遗物主词条', { Id: 0, Type: 0 }],
  ReliquaryMainAffixLevel: ['圣遗物主词条等级', { Rank: 0, Level: 1, Properties: [property] }],
  ReliquarySubAffix: ['圣遗物副词条', { ...property, Id: 0 }],
  GachaEvent: [
    '祈愿活动',
    {
      Name: '',
      Version: '',
      Order: 1,
      Banner: '',
      Banner2: '',
      From: time,
      To: time,
      Type: 0,
      UpOrangeList: [],
      UpPurpleList: [],
    },
  ],
  HardChallengeSchedule: ['幽境危战', { ...schedule, Name: '' }],
  RoleCombatSchedule: ['幻想真境剧诗', { ...schedule, Elements: [], SpecialAvatars: [], InitialAvatars: [] }],
  TowerSchedule: [
    '深境螺旋期次',
    { Id: 0, FloorIds: [], Open: time, Close: time, BuffName: '', Descriptions: [], Icon: '' },
  ],
  TowerFloor: [
    '深境螺旋楼层',
    {
      Id: 0,
      Index: 1,
      LevelGroupId: 0,
      Background: '',
      Descriptions: [],
      FirstDescriptions: [],
      SecondDescriptions: [],
    },
  ],
  TowerLevel: [
    '深境螺旋关卡',
    {
      Id: 0,
      GroupId: 0,
      Index: 1,
      MonsterLevel: 1,
      Goal: 0,
      FirstMonsters: [],
      SecondMonsters: [],
      FirstWaves: [wave],
      SecondWaves: [wave],
    },
  ],
  Chapter: [
    '任务章节',
    {
      Id: 0,
      GroupId: 0,
      BeginQuestId: 0,
      EndQuestId: 0,
      NeedPlayerLevel: 0,
      Number: '',
      Title: '',
      Icon: '',
      ChapterIcon: '',
      ImageTitle: '',
      SerialNumberIcon: '',
      CityId: 0,
      QuestType: 0,
    },
  ],
  MainQuest: [
    '主线任务',
    {
      Id: 0,
      Type: 0,
      Title: '',
      Description: '',
      UnlockDescription: '',
      ChapterId: 0,
      SortWeight: 0,
      RecommendLevel: 0,
      ActivityId: 0,
      MainQuestTag: 0,
      ShowType: 0,
      Repeatable: false,
      Series: 0,
      TaskId: 0,
      RewardList: [quantity],
    },
  ],
  Anecdote: [
    '逸闻',
    {
      Id: 0,
      NpcId: 0,
      AvatarId: 0,
      Name: '',
      Hint: '',
      Description: '',
      Type: 0,
      SceneId: 0,
      Position: [0, 0, 0],
      StoryIds: [],
      NpcIds: [],
      IsHidden: false,
    },
  ],
  Cutscene: ['过场动画', { Path: '', Size: 0, Md5: '', Traveler: 0, QuestId: 0, ChapterId: 0, Version: '' }],
  HyperLinkName: ['词条', { Id: 0, Name: '', Description: '' }],
  BeyondItem: ['千星奇域物品', { ...named, Type: 0, RankLevel: 1 }],
  BeyondOutfitMembership: ['千星奇域装扮', { Id: 0, Units: [{ CostumeId: 0, SlotOptions: [] }] }],
  Furniture: [
    '摆设',
    {
      ...named,
      Types: [],
      SurfaceType: 0,
      IsSpecial: false,
      SpecialType: 0,
      Comfort: 0,
      Cost: 0,
      DiscountCost: 0,
      CanFloat: false,
      IsUnique: false,
      ItemIcon: '',
      RankLevel: 1,
      GroupRecordType: 0,
      SourceTexts: [],
      Rank: 0,
      Suits: [],
    },
  ],
  FurnitureMake: ['摆设制作', { Id: 0, ItemId: 0, Experience: 0, Materials: [quantity] }],
  FurnitureSuite: [
    '摆设套装',
    { Id: 0, Types: [], Name: '', Description: '', ItemIcon: '', Units: [], FavoriteNpcs: [], MapIcon: '' },
  ],
  FurnitureType: [
    '摆设分类',
    {
      Id: 0,
      Category: 0,
      Name: '',
      Name2: '',
      TabIcon: '',
      SceneType: 0,
      BagPageOnly: false,
      IsShowInBag: false,
      Sort: 0,
    },
  ],
}

const nestedNames: Record<string, string> = {
  GrowCurves: '属性成长',
  Curves: '成长系数',
  AddProperties: '突破属性',
  Properties: '词条属性',
  Descriptions: '精炼效果',
  Skills: '主动技能',
  Inherents: '固有天赋',
  Talents: '命之座',
  Parameters: '技能等级参数',
  Costumes: '装扮',
  Fetters: '角色语音',
  FetterStories: '角色故事',
  FirstWaves: '上半波次',
  SecondWaves: '下半波次',
  Monsters: '波次怪物',
  Materials: '材料',
  Input: '食材',
  QualityOutput: '料理产物',
  RewardList: '奖励',
  Units: '装扮部件',
}

const byFile = new Map(Object.entries(files).map(([name, entry]) => [name.toLowerCase(), entry]))

// An undefined step represents an array index. Resolve the entire trail so that
// identically named fields in unrelated objects never select the wrong template.
export function arrayTemplate(path: string, steps: (string | undefined)[] = []) {
  const file =
    path
      .split('/')
      .pop()
      ?.replace(/\.json$/i, '') ?? ''
  const entry = byFile.get(file.toLowerCase())
  let value: unknown = /(?:^|\/)Avatar\//i.test(path) ? avatar : entry && [entry[1]]
  for (const step of steps) {
    if (step === undefined && Array.isArray(value)) value = value[0]
    else if (
      step !== undefined &&
      value &&
      typeof value === 'object' &&
      Object.prototype.hasOwnProperty.call(value, step)
    )
      value = (value as Record<string, unknown>)[step]
    else return
  }
  if (!Array.isArray(value) || !value[0] || typeof value[0] !== 'object' || Array.isArray(value[0])) return
  const key = steps[steps.length - 1]
  const name = key ? (nestedNames[key] ?? key) : entry![0]
  return { name, text: JSON.stringify(value[0], null, 2) }
}
