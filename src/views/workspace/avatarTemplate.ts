function skill(name: string) {
  return {
    Id: 0,
    GroupId: 0,
    Name: name,
    Description: '',
    Icon: '',
    Proud: { Descriptions: [], Parameters: [{ Id: 0, Level: 1, Parameters: [] }] },
  }
}

// Match the required fields of Model/Metadata/Avatar. Placeholder IDs belong to different tables.
export function avatarTemplate(id: number, name: string) {
  return JSON.stringify(
    {
      Id: id,
      PromoteId: 0,
      Sort: 0,
      Body: 0,
      Icon: '',
      SideIcon: '',
      Name: name,
      Description: '',
      BeginTime: '1970-01-01T00:00:00+08:00',
      Quality: 5,
      Weapon: 1,
      BaseValue: { HpBase: 0, AttackBase: 0, DefenseBase: 0 },
      GrowCurves: [
        { Type: 1, Value: 21 },
        { Type: 4, Value: 31 },
        { Type: 7, Value: 41 },
      ],
      SkillDepot: {
        Arkhe: 0,
        Skills: [skill('普通攻击'), skill('元素战技')],
        EnergySkill: skill('元素爆发'),
        Inherents: Array.from({ length: 3 }, () => skill('固有天赋')),
        Talents: Array.from({ length: 6 }, (_, i) => ({
          Id: 0,
          Name: '',
          Description: '',
          Icon: '',
          ...(i === 2 || i === 4 ? { ExtraLevel: { Index: i === 2 ? 2 : 9, Level: 3 } } : {}),
        })),
      },
      FetterInfo: {
        Title: '',
        Detail: '',
        Association: 0,
        Native: '',
        BirthMonth: 1,
        BirthDay: 1,
        VisionBefore: '',
        VisionAfter: null,
        VisionOverrideLocked: null,
        VisionOverrideUnlocked: null,
        ConstellationBefore: '',
        ConstellationAfter: null,
        CvChinese: '',
        CvJapanese: '',
        CvEnglish: '',
        CvKorean: '',
        CookBonus: { OriginItemId: 0, ItemId: 0, InputList: [] },
        Fetters: [{ Title: '', Context: '' }],
        FetterStories: [{ Title: '', Context: '' }],
      },
      Costumes: [{ Id: 0, Name: '', Description: '', IsDefault: true, FrontIcon: '', SideIcon: '' }],
      CultivationItems: [],
      NameCard: { Name: '', Description: '', Icon: '', PicturePrefix: '' },
      TraceEffect: null,
    },
    null,
    2,
  )
}
