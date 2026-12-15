import {
  AdventurerClassId,
  ChestId,
  FloorBrushId,
  MonsterId,
  OverlordSkillId,
  TraitId,
  TrapId,
} from '../data/types';

export interface Translations {
  meta: {
    pageTitle: string;
    gameTitle: string;
    gameSubtitle: string;
    tagline: string;
  };
  common: {
    gold: string;
    hp: string;
    day: string;
    cost: string;
    cooldown: string;
    dmg: string;
    atk: string;
    confirm: string;
    cancel: string;
    rotate: string;
    close: string;
    save: string;
    reset: string;
    locked: string;
    unlocked: string;
    free: string;
    sec: string;
    yes: string;
    no: string;
  };
  menu: {
    startNewRun: string;
    codexAndAssets: string;
    saveSettings: string;
    controlsTitle: string;
    controlsPc: string;
    controlsMobile: string;
    bestDayLabel: string;
    totalRunsLabel: string;
    victoriesLabel: string;
  };
  hud: {
    buildPhase: string;
    invasionPhase: string;
    rewardPhase: string;
    phaseBuildShort: string;
    phaseInvasionShort: string;
    phaseRewardShort: string;
    coreHp: string;
    manaGold: string;
    waveRemaining: string;
    pause: string;
    speed1x: string;
    speed2x: string;
    startInvasion: string;
    startInvasionWithDay: string;
    bossTag: string;
    pathBlockedTooltip: string;
    pathBlockedToast: string;
    menuBtn: string;
    rotateCamBtn: string;
    settingsMenuTitle: string;
    codexBtn: string;
    fullscreenBtn: string;
    tiltShiftOn: string;
    tiltShiftOff: string;
    soundOn: string;
    soundOff: string;
    bgmOn: string;
    bgmOff: string;
    langToggle: string;
    overlordSkills: string;
    selectTileForSeal: string;
  };
  dock: {
    tabFloorShort: string;
    tabTrapsShort: string;
    tabMonstersShort: string;
    tabChestsShort: string;
    browseBtn: string;
    rotateObjShort: string;
    toolMoveShort: string;
    toolSellShort: string;
    rotateHint: string;
    refund80: string;
    moveHint: string;
    sellHint: string;
    selectedUnitMove: string;
    inspectMoving: string;
    brushTipMobile: string;
    browseTipMobile: string;
    moveModeTip: string;
    liftedTip: string;
    moveSnapBack: string;
    rotatePlacedBtn: string;
    noOtherWallDir: string;
    activeRelics: string;
  };
  errors: {
    notEnoughGold: string;
    invalidEntityPos: string;
    needWallAdjacent: string;
    cellOccupied: string;
    coreOrEntranceProtected: string;
    cannotSellDuringInvasion: string;
    skillOnCooldown: string;
  };
  skills: Record<
    OverlordSkillId,
    {
      name: string;
      desc: string;
    }
  >;
  floors: Record<
    FloorBrushId,
    {
      name: string;
      desc: string;
      tag: string;
    }
  >;
  traps: Record<
    TrapId,
    {
      name: string;
      desc: string;
      placementLabel: string;
    }
  >;
  monsters: Record<
    MonsterId,
    {
      name: string;
      role: string;
      desc: string;
    }
  >;
  chests: Record<
    ChestId,
    {
      name: string;
      desc: string;
      lureLabel: string;
    }
  >;
  adventurers: Record<
    AdventurerClassId,
    {
      name: string;
      desc: string;
    }
  >;
  bossNames: {
    royal_captain: string;
    inquisitor: string;
  };
  traits: Record<
    TraitId,
    {
      name: string;
      desc: string;
      bubbles: string[];
    }
  >;
  heroQuotes: {
    leonStatue: string;
    leonEnter: string;
    sylvieChest: string;
    sylvieTrapped: string;
    barnabyDrink: string;
    durinTrailing: string;
    overlordPanic: string;
  };
  combos: {
    ignite: string;
    pinball: string;
    ambush: string;
    resist: string;
    dodge: string;
    blocked: string;
    disarmed: string;
    frenzied: string;
  };
  relics: Record<
    string,
    {
      name: string;
      desc: string;
    }
  >;
  unlocks: Record<
    string,
    {
      title: string;
      condition: string;
    }
  >;
  reward: {
    waveCleared: string;
    killBounty: string;
    monsterBonus: string;
    chestDividend: string;
    cursedVaultBonus: string;
    totalEarned: string;
    chooseOne: string;
    reroll: string;
    rerollCost: string;
    rareGuaranteed: string;
    typeTrap: string;
    typeMonster: string;
    typeChest: string;
    typeRelic: string;
    alreadyOwnedGold: string;
  };
  endRun: {
    victoryTitle: string;
    victorySubtitle: string;
    defeatTitle: string;
    defeatSubtitle: string;
    daysSurvived: string;
    totalKills: string;
    goldRemaining: string;
    playAgain: string;
    backToMenu: string;
  };
  codex: {
    title: string;
    tabAtlas: string;
    tabUnlocks: string;
    tabSave: string;
    atlasDesc: string;
    sfxSection: string;
    spritesSection: string;
    playSfx: string;
    combosSection: string;
    unlocksSection: string;
    collectionRate: string;
    mysteryName: string;
    mysteryHint: string;
    blueprintGallery: string;
    exportBase64: string;
    copySuccess: string;
    downloadJson: string;
    importPlaceholder: string;
    importBtn: string;
    uploadJson: string;
    importSuccess: string;
    importError: string;
    resetSave: string;
    resetConfirm: string;
    graphicsAudio: string;
    unlockToastTitle: string;
    eurekaTitle: string;
  };
  sfxNames: Record<string, string>;
  squad: {
    morale: string;
    supportBubble: string;
    alertBubble: string;
    clearBubble: string;
    panicBubble: string;
    cheerBubble: string;
    guardBubble: string;
  };
}
