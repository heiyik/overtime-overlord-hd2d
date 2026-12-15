import { OverlordSkillDef, RelicDef } from './types';

export const RELIC_DEFS: RelicDef[] = [
  { id: 'relic_poison_spikes', rarity: 'rare', iconId: 'trap_spike' },
  { id: 'relic_golden_lure', rarity: 'common', iconId: 'chest_wood' },
  { id: 'relic_overtime_coffee', rarity: 'common', iconId: 'mon_slime' },
  { id: 'relic_torch_discount', rarity: 'common', iconId: 'obj_torch_wall' },
  { id: 'relic_core_armor', rarity: 'rare', iconId: 'obj_demon_core' },
  { id: 'relic_combo_amp', rarity: 'legendary', iconId: 'trap_flame_vent' },
  { id: 'relic_demon_tax', rarity: 'common', iconId: 'mon_lich' },
  { id: 'relic_mimic_training', rarity: 'rare', iconId: 'chest_mimic' },
];

export const OVERLORD_SKILLS: OverlordSkillDef[] = [
  { id: 'skill_seal', cooldown: 14, duration: 4.5 },
  { id: 'skill_darkness', cooldown: 16, duration: 6.0 },
  { id: 'skill_overtime', cooldown: 18, duration: 6.0 },
];
