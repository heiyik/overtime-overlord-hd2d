import { audioEngine } from '../audio/audioEngine';
import {
  ActiveAdventurer,
  ActiveProjectile,
  AdventurerClassId,
  CellKind,
  FloatingText,
  PlacedChest,
  PlacedMonster,
  PlacedTrap,
  SpeechBubble,
} from '../data/types';
import { Translations } from '../i18n/types';
import { CORE_POS, DIR_VECTORS, ENTRANCE_POS, inBounds, isWalkable } from './grid';
import {
  countWalkableNeighbors,
  evaluateBaitAttraction,
  findDynamicPathAStar,
  keyOf,
} from './pathfinding';

export interface SimulationState {
  day: number;
  waveElapsed: number;
  coreHp: number;
  maxCoreHp: number;
  gold: number;
  grid: CellKind[][];
  traps: PlacedTrap[];
  monsters: PlacedMonster[];
  chests: PlacedChest[];
  adventurers: ActiveAdventurer[];
  projectiles: ActiveProjectile[];
  dangerMap: Map<string, number>;
  bubbles: SpeechBubble[];
  floatingTexts: FloatingText[];
  relics: string[];
  sealedTiles: Map<string, number>; // key -> remaining seconds
  darknessTimer: number;
  overtimeTimer: number;
  enemyFrenzyTimer: number;
  squadMorale: number;
  waveKills: number;
  waveFled: number;
  waveKillBounty: number;
  waveDamageTaken: number;
  springCombosDelta: number;
  lureEventsDelta: number;
  monsterBlockDelta: number;
  combosTriggeredRun: number;
  overlordPanicCooldown: number;
}

type SquadRole = 'vanguard' | 'skirmisher' | 'backline';

function getUnitRole(classId: AdventurerClassId): SquadRole {
  if (
    classId === 'adv_tank' ||
    classId === 'adv_warrior' ||
    classId === 'hero_durin' ||
    classId === 'hero_leon'
  ) {
    return 'vanguard';
  }
  if (classId === 'adv_rogue' || classId === 'adv_sapper') {
    return 'skirmisher';
  }
  return 'backline';
}

function adjustMorale(state: SimulationState, delta: number): void {
  state.squadMorale = Math.max(0, Math.min(100, Math.round(state.squadMorale + delta)));
}

function addBubble(
  state: SimulationState,
  worldX: number,
  worldZ: number,
  text: string,
  tone: SpeechBubble['tone'] = 'normal',
): void {
  if (state.bubbles.length > 10) {
    state.bubbles.shift();
  }
  state.bubbles.push({
    uid: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    worldX,
    worldZ,
    text,
    tone,
    ttl: 2.2,
  });
}

function tryStatusBubble(
  state: SimulationState,
  adv: ActiveAdventurer,
  text: string,
  tone: SpeechBubble['tone'] = 'normal',
): void {
  if (adv.bubbleCooldown > 0) return;
  adv.bubbleCooldown = 3.2;
  addBubble(state, adv.worldX, adv.worldZ, text, tone);
}

function addFloat(
  state: SimulationState,
  worldX: number,
  worldZ: number,
  text: string,
  color = '#FFF3B0',
): void {
  if (state.floatingTexts.length > 24) {
    state.floatingTexts.shift();
  }
  state.floatingTexts.push({
    uid: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    worldX,
    worldZ,
    text,
    color,
    ttl: 1.05,
  });
}

function addDanger(state: SimulationState, x: number, z: number, amount: number): void {
  const k = keyOf(x, z);
  const prev = state.dangerMap.get(k) ?? 0;
  state.dangerMap.set(k, Math.min(200, prev + amount));
}

function buildBlockedKeys(state: SimulationState): Set<string> {
  const blocked = new Set<string>();
  for (const [k, ttl] of state.sealedTiles.entries()) {
    if (ttl > 0) blocked.add(k);
  }
  return blocked;
}

function assignPath(
  state: SimulationState,
  adv: ActiveAdventurer,
  goal: { x: number; z: number },
): void {
  const sx = Math.round(adv.worldX);
  const sz = Math.round(adv.worldZ);
  const effectiveCaution = state.darknessTimer > 0 ? adv.cautionFactor * 0.25 : adv.cautionFactor;
  const blocked = buildBlockedKeys(state);
  let path = findDynamicPathAStar(
    state.grid,
    { x: sx, z: sz },
    goal,
    state.dangerMap,
    effectiveCaution,
    blocked,
  );
  if (path.length === 0) {
    // Fallback ignoring sealed tiles if path completely blocked so AI walks to barrier
    path = findDynamicPathAStar(
      state.grid,
      { x: sx, z: sz },
      goal,
      state.dangerMap,
      effectiveCaution,
    );
  }
  adv.path = path;
  adv.pathIndex = path.length > 1 ? 1 : 0;
}

function damageAdventurer(
  state: SimulationState,
  adv: ActiveAdventurer,
  rawDmg: number,
  t: Translations,
  opts?: {
    sourceType?: 'physical' | 'fire' | 'magic' | 'trap' | 'true';
    isAmbush?: boolean;
    fromTrap?: PlacedTrap;
    killerIsLich?: boolean;
  },
): number {
  if (adv.hp <= 0) return 0;

  let dmg = rawDmg;

  // Goddess / Captain single-hit shield
  if (adv.shielded && rawDmg >= 12) {
    adv.shielded = false;
    addFloat(state, adv.worldX, adv.worldZ, t.combos.blocked, '#90E0EF');
    return 0;
  }

  // Heavy Tank frontal reduction
  if (adv.classId === 'adv_tank' && opts?.sourceType === 'physical') {
    dmg *= 0.5;
  }

  // Durin spike resistance
  if (
    adv.classId === 'hero_durin' &&
    opts?.fromTrap?.defId === 'TRAP_SPIKE'
  ) {
    dmg *= 0.4;
  }

  // Day 11-14 trap resistance
  if (opts?.sourceType === 'trap' && adv.trapResist > 0) {
    dmg *= 1 - adv.trapResist;
  }

  // Confused / HR KPI def shred
  if (adv.confusedTimer > 0) {
    dmg *= 1.3;
  }

  // Leon admiring statue vulnerability
  if (adv.classId === 'hero_leon' && adv.pauseTimer > 0) {
    dmg *= 1.35;
  }

  // Ambush crit while opening chest
  if (opts?.isAmbush || adv.openingChestUid) {
    const amp = state.relics.includes('relic_combo_amp') ? 1.35 : 1.0;
    dmg *= 1.75 * amp;
    if (adv.openingChestUid) {
      const ch = state.chests.find((c) => c.uid === adv.openingChestUid);
      if (ch) ch.openingProgress = Math.max(0, ch.openingProgress - 0.5);
      adv.openingChestUid = null;
      adv.targetChestUid = null;
      addFloat(state, adv.worldX, adv.worldZ, t.combos.ambush, '#FF9E44');
      state.combosTriggeredRun++;
    }
  }

  // Sapper powder keg detonation on fire
  if (adv.classId === 'adv_sapper' && opts?.sourceType === 'fire') {
    dmg += 60;
    for (const ally of state.adventurers) {
      if (
        ally.uid !== adv.uid &&
        ally.spawned &&
        ally.hp > 0 &&
        Math.hypot(ally.worldX - adv.worldX, ally.worldZ - adv.worldZ) <= 1.8
      ) {
        ally.hp = Math.max(0, ally.hp - 55);
        ally.hitFlashTimer = 0.16;
        addFloat(state, ally.worldX, ally.worldZ, '-55', '#FF5400');
      }
    }
  }

  const finalDmg = Math.max(1, Math.round(dmg));
  adv.hp = Math.max(0, adv.hp - finalDmg);
  adv.hitFlashTimer = 0.14;
  addFloat(state, adv.worldX, adv.worldZ, `-${finalDmg}`, '#FFE066');

  if (adv.hp <= 0) {
    onAdventurerDefeated(state, adv, t, opts?.killerIsLich);
  } else if (!adv.isFleeing && !adv.immuneToFear) {
    const lowMorale = state.squadMorale <= 30;
    const isCoward = adv.traits.includes('COWARD');
    const cowardThreshold = lowMorale ? 0.55 : 0.3;
    if ((isCoward && adv.hp <= adv.maxHp * cowardThreshold) || (lowMorale && adv.hp <= adv.maxHp * 0.3)) {
      triggerFlee(state, adv, t);
    }
  }

  return finalDmg;
}

function triggerFlee(state: SimulationState, adv: ActiveAdventurer, t: Translations): void {
  if (adv.isFleeing || adv.immuneToFear) return;
  adv.isFleeing = true;
  adv.targetChestUid = null;
  adv.openingChestUid = null;
  adjustMorale(state, -8);
  assignPath(state, adv, ENTRANCE_POS);
  const lines = t.traits.COWARD.bubbles;
  addBubble(
    state,
    adv.worldX,
    adv.worldZ,
    lines[Math.floor(Math.random() * lines.length)],
    'panic',
  );
}

function onAdventurerDefeated(
  state: SimulationState,
  adv: ActiveAdventurer,
  t: Translations,
  killerIsLich?: boolean,
): void {
  state.waveKills++;
  const taxBonus = state.relics.includes('relic_demon_tax') ? 5 : 0;
  const lichBonus = killerIsLich ? 15 : 0;
  const totalBounty = adv.bounty + taxBonus + lichBonus;
  state.gold += totalBounty;
  state.waveKillBounty += totalBounty;
  audioEngine.play('sfx_coin_gain');
  addFloat(state, adv.worldX, adv.worldZ, `+${totalBounty}G`, '#FFD166');

  // Squad morale drop on ally defeat
  adjustMorale(state, adv.classId.startsWith('hero_') ? -18 : -14);

  // Nearby allies react to defeat / low morale
  for (const other of state.adventurers) {
    if (!other.spawned || other.hp <= 0 || other.isFleeing) continue;
    const dist = Math.hypot(other.worldX - adv.worldX, other.worldZ - adv.worldZ);
    if (state.squadMorale <= 35 && dist <= 4.5) {
      tryStatusBubble(state, other, t.squad.panicBubble, 'panic');
    }
    if (!other.immuneToFear) {
      const shouldPanicFlee =
        (state.waveKills >= 2 && other.traits.includes('COWARD') && dist <= 5) ||
        (state.squadMorale <= 30 && other.hp <= other.maxHp * 0.35);
      if (shouldPanicFlee) {
        triggerFlee(state, other, t);
      }
    }
  }
}

function triggerTrapAt(
  state: SimulationState,
  trap: PlacedTrap,
  victim: ActiveAdventurer,
  t: Translations,
  isPinballPush = false,
): boolean {
  if (trap.disarmed || trap.cooldownTimer > 0) return false;

  // Rogue 35% floor trap dodge
  if (
    !isPinballPush &&
    victim.classId === 'adv_rogue' &&
    (trap.defId === 'TRAP_SPIKE' ||
      trap.defId === 'TRAP_SLIME_PAD' ||
      trap.defId === 'TRAP_SPRING') &&
    Math.random() < 0.35
  ) {
    addFloat(state, victim.worldX, victim.worldZ, t.combos.dodge, '#80ED99');
    return false;
  }

  const comboAmp = state.relics.includes('relic_combo_amp') ? 1.35 : 1.0;
  const pinballMult = isPinballPush ? 1.5 * comboAmp : 1.0;

  if (isPinballPush) {
    state.gold += 5;
    state.springCombosDelta++;
    state.combosTriggeredRun++;
    addFloat(state, victim.worldX, victim.worldZ, t.combos.pinball, '#FF9E44');
  }

  trap.revealed = true;
  addDanger(state, trap.x, trap.z, 32);

  switch (trap.defId) {
    case 'TRAP_SPIKE': {
      trap.cooldownTimer = 2.5;
      trap.activeAnimTimer = 0.55;
      audioEngine.play('sfx_trap_spike');
      damageAdventurer(state, victim, 35 * pinballMult, t, {
        sourceType: 'trap',
        fromTrap: trap,
      });
      victim.pauseTimer = Math.max(victim.pauseTimer, 0.3);
      if (state.relics.includes('relic_poison_spikes')) {
        victim.poisonTimer = Math.max(victim.poisonTimer, 4.0);
        victim.poisonDps = Math.max(victim.poisonDps, 10);
      }
      return true;
    }
    case 'TRAP_SLIME_PAD': {
      trap.cooldownTimer = 3.0;
      trap.activeAnimTimer = 0.5;
      audioEngine.play('sfx_place_tile');
      damageAdventurer(state, victim, 5 * pinballMult, t, { sourceType: 'trap' });
      victim.slowTimer = Math.max(victim.slowTimer, 4.0);
      victim.flammableTimer = Math.max(victim.flammableTimer, 4.0);
      return true;
    }
    case 'TRAP_ARROW_WALL': {
      trap.cooldownTimer = 3.5;
      trap.activeAnimTimer = 0.45;
      audioEngine.play('sfx_trap_spike');
      const vec = DIR_VECTORS[trap.dir];
      state.projectiles.push({
        uid: `proj_${Date.now()}_${Math.random()}`,
        x: trap.x,
        z: trap.z,
        targetX: trap.x + vec.x * 3,
        targetZ: trap.z + vec.z * 3,
        vx: vec.x * 11,
        vz: vec.z * 11,
        life: 0.32,
        color: '#FFD166',
        kind: 'arrow',
      });
      for (let dist = 0; dist <= 3; dist++) {
        const tx = trap.x + vec.x * dist;
        const tz = trap.z + vec.z * dist;
        if (!inBounds(tx, tz) || !isWalkable(state.grid[tz][tx])) break;
        for (const adv of state.adventurers) {
          if (
            adv.spawned &&
            adv.hp > 0 &&
            Math.hypot(adv.worldX - tx, adv.worldZ - tz) <= 0.72
          ) {
            damageAdventurer(state, adv, 54 * pinballMult, t, {
              sourceType: 'trap',
            });
          }
        }
      }
      return true;
    }
    case 'TRAP_SPRING': {
      trap.cooldownTimer = 4.0;
      trap.activeAnimTimer = 0.55;
      audioEngine.play('sfx_trap_spring');
      if (victim.classId === 'hero_durin') {
        addFloat(state, victim.worldX, victim.worldZ, t.combos.resist, '#ADB5BD');
        return true;
      }
      const vec = DIR_VECTORS[trap.dir];
      let destX = Math.round(victim.worldX);
      let destZ = Math.round(victim.worldZ);
      for (let step = 1; step <= 3; step++) {
        const nx = Math.round(trap.x) + vec.x * step;
        const nz = Math.round(trap.z) + vec.z * step;
        if (inBounds(nx, nz) && isWalkable(state.grid[nz][nx])) {
          destX = nx;
          destZ = nz;
        } else {
          break;
        }
      }
      victim.worldX = destX;
      victim.worldZ = destZ;
      victim.pauseTimer = Math.max(victim.pauseTimer, 0.25);
      state.springCombosDelta++;
      assignPath(
        state,
        victim,
        victim.isFleeing ? ENTRANCE_POS : CORE_POS,
      );
      const landedTrap = state.traps.find(
        (other) =>
          other.uid !== trap.uid && other.x === destX && other.z === destZ,
      );
      if (landedTrap) {
        triggerTrapAt(state, landedTrap, victim, t, true);
      }
      return true;
    }
    case 'TRAP_FLAME_VENT': {
      trap.cooldownTimer = 5.0;
      trap.activeAnimTimer = 1.5;
      audioEngine.play('sfx_trap_spike');
      const vec = DIR_VECTORS[trap.dir];
      state.projectiles.push({
        uid: `flame_${Date.now()}_${Math.random()}`,
        x: trap.x,
        z: trap.z,
        targetX: trap.x + vec.x * 2.5,
        targetZ: trap.z + vec.z * 2.5,
        vx: vec.x * 5,
        vz: vec.z * 5,
        life: 0.65,
        color: '#FF5400',
        kind: 'fire',
      });
      for (let dist = 0; dist <= 2; dist++) {
        const tx = trap.x + vec.x * dist;
        const tz = trap.z + vec.z * dist;
        if (!inBounds(tx, tz) || !isWalkable(state.grid[tz][tx])) break;
        for (const adv of state.adventurers) {
          if (
            adv.spawned &&
            adv.hp > 0 &&
            Math.hypot(adv.worldX - tx, adv.worldZ - tz) <= 0.85
          ) {
            damageAdventurer(state, adv, 45 * pinballMult, t, {
              sourceType: 'fire',
            });
            if (adv.flammableTimer > 0 && adv.hp > 0) {
              adv.flammableTimer = 0;
              state.combosTriggeredRun++;
              addFloat(state, adv.worldX, adv.worldZ, t.combos.ignite, '#FF5400');
              for (const splash of state.adventurers) {
                if (
                  splash.spawned &&
                  splash.hp > 0 &&
                  Math.hypot(splash.worldX - adv.worldX, splash.worldZ - adv.worldZ) <= 1.8
                ) {
                  damageAdventurer(state, splash, 80 * comboAmp, t, {
                    sourceType: 'true',
                  });
                }
              }
            }
          }
        }
      }
      return true;
    }
    case 'TRAP_GRAVITY_RUNE': {
      trap.cooldownTimer = 6.0;
      trap.activeAnimTimer = 1.6;
      for (const adv of state.adventurers) {
        if (
          adv.spawned &&
          adv.hp > 0 &&
          Math.abs(adv.worldX - trap.x) <= 1.5 &&
          Math.abs(adv.worldZ - trap.z) <= 1.5
        ) {
          adv.slowTimer = Math.max(adv.slowTimer, 3.5);
        }
      }
      return true;
    }
  }
}

function handleChestFinish(
  state: SimulationState,
  adv: ActiveAdventurer,
  chest: PlacedChest,
  t: Translations,
): void {
  chest.opened = true;
  chest.triggered = true;
  adv.openingChestUid = null;
  adv.targetChestUid = null;

  if (chest.defId === 'CHEST_WOOD') {
    audioEngine.play('sfx_chest_open');
    const heal = Math.round(adv.maxHp * 0.2);
    adv.hp = Math.min(adv.maxHp, adv.hp + heal);
    addFloat(state, adv.worldX, adv.worldZ, `+${heal} HP`, '#80ED99');
    adjustMorale(state, 10);
    tryStatusBubble(state, adv, t.squad.cheerBubble, 'greedy');
  } else if (chest.defId === 'CHEST_POISON_GAS') {
    audioEngine.play('sfx_chest_open');
    chest.poisonTimer = 5.0;
    for (const other of state.adventurers) {
      if (
        other.spawned &&
        other.hp > 0 &&
        Math.hypot(other.worldX - chest.x, other.worldZ - chest.z) <= 2.2
      ) {
        other.poisonTimer = 5.0;
        other.poisonDps = 18;
      }
    }
    addDanger(state, chest.x, chest.z, 45);
    adjustMorale(state, -10);
    tryStatusBubble(state, adv, t.squad.panicBubble, 'panic');
  } else if (chest.defId === 'CHEST_MIMIC') {
    const isSylvie = adv.classId === 'hero_sylvie';
    audioEngine.play('sfx_mimic_bite', { isSylvie });
    const mimicDmgMult = state.relics.includes('relic_mimic_training') ? 1.3 : 1.0;
    damageAdventurer(state, adv, 90 * mimicDmgMult, t, {
      sourceType: 'physical',
      isAmbush: true,
    });
    adjustMorale(state, isSylvie ? -18 : -10);
    if (adv.hp > 0) {
      if (isSylvie) {
        adv.sylvieTrappedTimer = 5.0;
        adv.rootTimer = 5.0;
        addBubble(state, adv.worldX, adv.worldZ, t.heroQuotes.sylvieTrapped, 'panic');
        // Day-15 formation breach: heroes pause briefly in shock when Sylvie gets chomped
        for (const ally of state.adventurers) {
          if (ally.uid !== adv.uid && ally.spawned && ally.hp > 0) {
            if (ally.classId === 'hero_leon' || ally.classId === 'hero_barnaby') {
              ally.pauseTimer = Math.max(ally.pauseTimer, 1.0);
            }
            tryStatusBubble(state, ally, t.squad.panicBubble, 'panic');
          }
        }
      } else {
        adv.rootTimer = 3.0;
      }
    }
    // Transform chest into allied elite Mimic monster!
    const mimicHpMult = state.relics.includes('relic_mimic_training') ? 1.4 : 1.0;
    state.monsters.push({
      uid: `mimic_ally_${chest.uid}`,
      defId: 'MON_SKELETON_GUARD',
      x: chest.x,
      z: chest.z,
      homeX: chest.x,
      homeZ: chest.z,
      worldX: chest.x,
      worldZ: chest.z,
      hp: Math.round(220 * mimicHpMult),
      maxHp: Math.round(220 * mimicHpMult),
      atk: 32,
      attackInterval: 1.0,
      attackTimer: 0.2,
      hitFlashTimer: 0,
      shieldCharges: 0,
      disguised: false,
      isConvertedMimic: true,
      alive: true,
    });
  } else if (chest.defId === 'CHEST_CURSED_GOLD') {
    audioEngine.play('sfx_chest_open');
    state.enemyFrenzyTimer = 12.0;
    adjustMorale(state, 10);
    addBubble(state, adv.worldX, adv.worldZ, t.combos.frenzied, 'boss');
  }

  if (adv.hp > 0) {
    assignPath(state, adv, adv.isFleeing ? ENTRANCE_POS : CORE_POS);
  }
}

export function stepInvasionSimulation(
  state: SimulationState,
  dt: number,
  t: Translations,
): 'ongoing' | 'victory' | 'defeat' {
  state.waveElapsed += dt;

  // Tick timers
  if (state.darknessTimer > 0) state.darknessTimer = Math.max(0, state.darknessTimer - dt);
  if (state.overtimeTimer > 0) state.overtimeTimer = Math.max(0, state.overtimeTimer - dt);
  if (state.enemyFrenzyTimer > 0) {
    state.enemyFrenzyTimer = Math.max(0, state.enemyFrenzyTimer - dt);
  }
  if (state.overlordPanicCooldown > 0) {
    state.overlordPanicCooldown = Math.max(0, state.overlordPanicCooldown - dt);
  }

  for (const [k, ttl] of Array.from(state.sealedTiles.entries())) {
    if (ttl - dt <= 0) state.sealedTiles.delete(k);
    else state.sealedTiles.set(k, ttl - dt);
  }

  // Tick bubbles & floating texts
  state.bubbles = state.bubbles
    .map((b) => ({ ...b, ttl: b.ttl - dt }))
    .filter((b) => b.ttl > 0);
  state.floatingTexts = state.floatingTexts
    .map((f) => ({ ...f, ttl: f.ttl - dt }))
    .filter((f) => f.ttl > 0);

  // Tick projectiles
  state.projectiles = state.projectiles
    .map((p) => ({
      ...p,
      x: p.x + p.vx * dt,
      z: p.z + p.vz * dt,
      life: p.life - dt,
    }))
    .filter((p) => p.life > 0);

  // Tick traps
  for (const trap of state.traps) {
    if (trap.cooldownTimer > 0) trap.cooldownTimer = Math.max(0, trap.cooldownTimer - dt);
    if (trap.activeAnimTimer > 0) {
      trap.activeAnimTimer = Math.max(0, trap.activeAnimTimer - dt);
    }
    if (
      !trap.disarmed &&
      trap.cooldownTimer <= 0 &&
      (trap.defId === 'TRAP_ARROW_WALL' || trap.defId === 'TRAP_FLAME_VENT')
    ) {
      const vec = DIR_VECTORS[trap.dir];
      const maxRange = trap.defId === 'TRAP_ARROW_WALL' ? 3 : 2;
      let triggered = false;
      for (let d = 0; d <= maxRange && !triggered; d++) {
        const tx = trap.x + vec.x * d;
        const tz = trap.z + vec.z * d;
        if (!inBounds(tx, tz) || !isWalkable(state.grid[tz][tx])) break;
        const target = state.adventurers.find(
          (a) => a.spawned && a.hp > 0 && Math.hypot(a.worldX - tx, a.worldZ - tz) <= 0.72,
        );
        if (target) {
          triggerTrapAt(state, trap, target, t);
          triggered = true;
        }
      }
    }
  }

  // Tick poison clouds from opened poison chests
  for (const ch of state.chests) {
    if (ch.poisonTimer > 0) {
      ch.poisonTimer = Math.max(0, ch.poisonTimer - dt);
    }
  }

  // Spawn staggered adventurers
  for (const adv of state.adventurers) {
    if (!adv.spawned && state.waveElapsed >= adv.spawnDelay) {
      adv.spawned = true;
      adv.worldX = ENTRANCE_POS.x;
      adv.worldZ = ENTRANCE_POS.z;
      assignPath(state, adv, CORE_POS);
      if (adv.classId === 'hero_leon') {
        addBubble(state, adv.worldX, adv.worldZ, t.heroQuotes.leonEnter, 'boss');
      } else if (adv.traits.includes('RECKLESS') && Math.random() < 0.4) {
        const lines = t.traits.RECKLESS.bubbles;
        addBubble(state, adv.worldX, adv.worldZ, lines[0], 'normal');
      }
    }
  }

  // Update Monsters (prioritizing frontline vanguards guarding backliners)
  const monsterAtkSpeedBonus =
    (state.relics.includes('relic_overtime_coffee') ? 1.2 : 1.0) *
    (state.overtimeTimer > 0 ? 1.5 : 1.0);

  for (const mon of state.monsters) {
    if (!mon.alive) continue;
    if (mon.hitFlashTimer > 0) mon.hitFlashTimer = Math.max(0, mon.hitFlashTimer - dt);
    if (mon.attackTimer > 0) {
      mon.attackTimer = Math.max(0, mon.attackTimer - dt * monsterAtkSpeedBonus);
    }

    const isGoblin = mon.defId === 'MON_GOBLIN_ARCHER';
    const isSuccubus = mon.defId === 'MON_SUCCUBUS_HR';
    const isLich = mon.defId === 'MON_LICH_ACCOUNTANT';
    const isGargoyle = mon.defId === 'MON_GARGOYLE';

    const aggro = isGoblin || isLich ? 4.2 : isGargoyle ? 1.9 : 3.0;
    const range = isGoblin ? 4.0 : isLich ? 3.6 : isSuccubus ? 2.8 : 1.35;

    let target: ActiveAdventurer | null = null;
    let bestScore = Infinity;

    for (const adv of state.adventurers) {
      if (!adv.spawned || adv.hp <= 0) continue;
      const dist = Math.hypot(adv.worldX - mon.worldX, adv.worldZ - mon.worldZ);
      if (dist <= aggro) {
        let priority = dist;
        if (isGoblin && adv.openingChestUid) {
          priority -= 5;
        } else if (getUnitRole(adv.classId) === 'vanguard') {
          // Check if vanguard is actively shielding nearby backline/skirmisher allies
          const shieldsAlly = state.adventurers.some(
            (ally) =>
              ally.uid !== adv.uid &&
              ally.spawned &&
              ally.hp > 0 &&
              getUnitRole(ally.classId) !== 'vanguard' &&
              Math.hypot(ally.worldX - adv.worldX, ally.worldZ - adv.worldZ) <= 1.9,
          );
          if (shieldsAlly) priority -= 3.5;
        }
        if (priority < bestScore) {
          bestScore = priority;
          target = adv;
        }
      }
    }

    if (target) {
      state.monsterBlockDelta += dt;
      const dist = Math.hypot(target.worldX - mon.worldX, target.worldZ - mon.worldZ);

      if (isGargoyle && mon.disguised && dist <= 1.65) {
        mon.disguised = false; // Ambush!
      }

      if (dist > range && !isGargoyle) {
        const homeDist = Math.hypot(target.worldX - mon.homeX, target.worldZ - mon.homeZ);
        if (homeDist <= 2.4) {
          const dx = target.worldX - mon.worldX;
          const dz = target.worldZ - mon.worldZ;
          const len = Math.max(0.001, Math.hypot(dx, dz));
          const nx = mon.worldX + (dx / len) * 1.35 * dt;
          const nz = mon.worldZ + (dz / len) * 1.35 * dt;
          if (isWalkable(state.grid[Math.round(nz)]?.[Math.round(nx)] ?? 'VOID')) {
            mon.worldX = nx;
            mon.worldZ = nz;
          }
        }
      } else if (dist <= range && mon.attackTimer <= 0 && (!isGargoyle || !mon.disguised)) {
        mon.attackTimer = mon.attackInterval;
        const ambushMult = isGargoyle && !mon.disguised ? 1.5 : 1.0;

        if (isGoblin) {
          state.projectiles.push({
            uid: `mproj_${Date.now()}_${Math.random()}`,
            x: mon.worldX,
            z: mon.worldZ,
            targetX: target.worldX,
            targetZ: target.worldZ,
            vx: (target.worldX - mon.worldX) * 5,
            vz: (target.worldZ - mon.worldZ) * 5,
            life: 0.2,
            color: '#95D5B2',
            kind: 'arrow',
          });
        } else if (isSuccubus) {
          target.confusedTimer = Math.max(target.confusedTimer, 2.0);
          state.projectiles.push({
            uid: `sproj_${Date.now()}_${Math.random()}`,
            x: mon.worldX,
            z: mon.worldZ,
            targetX: target.worldX,
            targetZ: target.worldZ,
            vx: (target.worldX - mon.worldX) * 5,
            vz: (target.worldZ - mon.worldZ) * 5,
            life: 0.2,
            color: '#F72585',
            kind: 'magic',
          });
        } else if (isLich) {
          state.projectiles.push({
            uid: `lproj_${Date.now()}_${Math.random()}`,
            x: mon.worldX,
            z: mon.worldZ,
            targetX: target.worldX,
            targetZ: target.worldZ,
            vx: (target.worldX - mon.worldX) * 5,
            vz: (target.worldZ - mon.worldZ) * 5,
            life: 0.22,
            color: '#C77DFF',
            kind: 'lich_arc',
          });
          const secondary = state.adventurers.find(
            (a) =>
              a.uid !== target!.uid &&
              a.spawned &&
              a.hp > 0 &&
              Math.hypot(a.worldX - target!.worldX, a.worldZ - target!.worldZ) <= 2.4,
          );
          if (secondary) {
            damageAdventurer(state, secondary, mon.atk * 0.7, t, {
              sourceType: 'magic',
              killerIsLich: true,
            });
          }
        }

        damageAdventurer(state, target, mon.atk * ambushMult, t, {
          sourceType: isLich || isSuccubus ? 'magic' : 'physical',
          isAmbush: isGargoyle,
          killerIsLich: isLich,
        });
      }
    } else if (!mon.isConvertedMimic && Math.hypot(mon.worldX - mon.homeX, mon.worldZ - mon.homeZ) > 0.1) {
      const dx = mon.homeX - mon.worldX;
      const dz = mon.homeZ - mon.worldZ;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      mon.worldX += (dx / len) * Math.min(len, 1.2 * dt);
      mon.worldZ += (dz / len) * Math.min(len, 1.2 * dt);
    }
  }

  // Update Adventurers (with morale scaling & class teamwork synergy)
  const frenzyMult = state.enemyFrenzyTimer > 0 ? 1.4 : 1.0;
  const moraleAtkMult = state.squadMorale >= 75 ? 1.15 : state.squadMorale <= 30 ? 0.85 : 1.0;
  const moraleSpeedMult = state.squadMorale >= 75 ? 1.15 : state.squadMorale <= 30 ? 0.92 : 1.0;

  for (const adv of state.adventurers) {
    if (!adv.spawned || adv.hp <= 0 || adv.fled) continue;

    if (adv.hitFlashTimer > 0) adv.hitFlashTimer = Math.max(0, adv.hitFlashTimer - dt);
    if (adv.slowTimer > 0) adv.slowTimer = Math.max(0, adv.slowTimer - dt);
    if (adv.flammableTimer > 0) adv.flammableTimer = Math.max(0, adv.flammableTimer - dt);
    if (adv.confusedTimer > 0) adv.confusedTimer = Math.max(0, adv.confusedTimer - dt);
    if (adv.rootTimer > 0) adv.rootTimer = Math.max(0, adv.rootTimer - dt);
    if (adv.pauseTimer > 0) adv.pauseTimer = Math.max(0, adv.pauseTimer - dt);
    if (adv.bubbleCooldown > 0) adv.bubbleCooldown = Math.max(0, adv.bubbleCooldown - dt);
    if (adv.sylvieTrappedTimer > 0) {
      adv.sylvieTrappedTimer = Math.max(0, adv.sylvieTrappedTimer - dt);
    }
    if (adv.attackTimer > 0) {
      adv.attackTimer = Math.max(0, adv.attackTimer - dt * frenzyMult);
    }

    // Poison DoT
    if (adv.poisonTimer > 0) {
      adv.poisonTimer = Math.max(0, adv.poisonTimer - dt);
      adv.hp -= adv.poisonDps * dt;
      if (adv.hp <= 0) {
        adv.hp = 0;
        onAdventurerDefeated(state, adv, t);
        continue;
      }
    }

    // Special Hero & Cleric periodic cooperation abilities
    adv.abilityTimer -= dt;
    if (adv.abilityTimer <= 0) {
      if (adv.classId === 'adv_cleric') {
        adv.abilityTimer = 3.8;
        let lowest: ActiveAdventurer | null = null;
        let lowestDist = Infinity;
        for (const ally of state.adventurers) {
          if (ally.spawned && ally.hp > 0 && ally.hp < ally.maxHp) {
            const d = Math.hypot(ally.worldX - adv.worldX, ally.worldZ - adv.worldZ);
            if (d <= 6.5) {
              if (!lowest || ally.hp / ally.maxHp < lowest.hp / lowest.maxHp) {
                lowest = ally;
                lowestDist = d;
              }
            }
          }
        }
        if (lowest && lowestDist <= 4.8) {
          const critical = lowest.hp < lowest.maxHp * 0.35;
          lowest.hp = Math.min(lowest.maxHp, lowest.hp + 45);
          lowest.poisonTimer = 0;
          if (critical) lowest.shielded = true;
          addFloat(state, lowest.worldX, lowest.worldZ, '+45 HP', '#80ED99');
          tryStatusBubble(state, adv, t.squad.supportBubble, 'normal');
        } else if (lowest && lowestDist > 4.8 && !adv.isFleeing && !adv.openingChestUid) {
          // Move closer to support injured teammate
          assignPath(state, adv, {
            x: Math.round(lowest.worldX),
            z: Math.round(lowest.worldZ),
          });
          tryStatusBubble(state, adv, t.squad.supportBubble, 'normal');
        }
      } else if (adv.classId === 'hero_barnaby') {
        adv.abilityTimer = 9.5;
        const heal = Math.round(adv.maxHp * 0.16);
        adv.hp = Math.min(adv.maxHp, adv.hp + heal);
        adv.pauseTimer = 2.0; // Tipsy stumble pause!
        addBubble(state, adv.worldX, adv.worldZ, t.heroQuotes.barnabyDrink, 'normal');
        let lowestAlly: ActiveAdventurer | null = null;
        for (const ally of state.adventurers) {
          if (ally.spawned && ally.hp > 0) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 75);
            if (
              ally.uid !== adv.uid &&
              (!lowestAlly || ally.hp / ally.maxHp < lowestAlly.hp / lowestAlly.maxHp)
            ) {
              lowestAlly = ally;
            }
          }
        }
        if (lowestAlly) {
          lowestAlly.shielded = true;
          addFloat(state, lowestAlly.worldX, lowestAlly.worldZ, t.squad.guardBubble, '#90E0EF');
        }
      } else if (adv.classId === 'hero_leon') {
        adv.abilityTimer = 5.0;
        for (const ally of state.adventurers) {
          if (ally.spawned && ally.hp > 0 && ally.hp < ally.maxHp) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 20);
          }
        }
      } else {
        adv.abilityTimer = 3.5;
      }
    }

    // Check if Leon passes near a Gargoyle statue -> stops 1.5s to admire!
    if (adv.classId === 'hero_leon' && adv.pauseTimer <= 0) {
      const statue = state.monsters.find(
        (m) =>
          m.alive &&
          m.defId === 'MON_GARGOYLE' &&
          !adv.admiredStatueIds.includes(m.uid) &&
          Math.hypot(m.worldX - adv.worldX, m.worldZ - adv.worldZ) <= 2.4,
      );
      if (statue) {
        adv.admiredStatueIds.push(statue.uid);
        adv.pauseTimer = 1.5;
        addBubble(state, adv.worldX, adv.worldZ, t.heroQuotes.leonStatue, 'boss');
      }
    }

    // If rooted / sylvie trapped / paused -> skip movement & combat
    if (adv.sylvieTrappedTimer > 0 || adv.rootTimer > 0 || adv.pauseTimer > 0) {
      continue;
    }

    // Opening chest channel (2.0s; Rogue 2x speed -> 1.0s)
    if (adv.openingChestUid) {
      const chest = state.chests.find((c) => c.uid === adv.openingChestUid);
      if (!chest || chest.opened || chest.triggered) {
        adv.openingChestUid = null;
        adv.targetChestUid = null;
        assignPath(state, adv, adv.isFleeing ? ENTRANCE_POS : CORE_POS);
      } else {
        const rate = adv.classId === 'adv_rogue' ? 2.0 : 1.0;
        chest.openingProgress += (dt * rate) / 2.0;
        if (chest.openingProgress >= 1.0) {
          handleChestFinish(state, adv, chest, t);
        }
        continue;
      }
    }

    // Combat against nearby Monsters (if not fleeing)
    if (!adv.isFleeing) {
      let targetMonster: PlacedMonster | null = null;
      let bestDist = Infinity;
      for (const mon of state.monsters) {
        if (!mon.alive || mon.disguised) continue;
        const d = Math.hypot(mon.worldX - adv.worldX, mon.worldZ - adv.worldZ);
        if (d <= adv.range && d < bestDist) {
          bestDist = d;
          targetMonster = mon;
        }
      }

      if (targetMonster) {
        if (adv.attackTimer <= 0) {
          adv.attackTimer = adv.attackInterval;
          const isRanged = adv.range > 1.8;
          if (isRanged) {
            state.projectiles.push({
              uid: `aproj_${Date.now()}_${Math.random()}`,
              x: adv.worldX,
              z: adv.worldZ,
              targetX: targetMonster.worldX,
              targetZ: targetMonster.worldZ,
              vx: (targetMonster.worldX - adv.worldX) * 5,
              vz: (targetMonster.worldZ - adv.worldZ) * 5,
              life: 0.22,
              color: adv.classId === 'hero_sylvie' ? '#E0AAFF' : '#4CC9F0',
              kind: adv.classId === 'hero_sylvie' ? 'sylvie_beam' : 'magic',
            });
          }

          if (isRanged && targetMonster.shieldCharges > 0) {
            targetMonster.shieldCharges--;
            addFloat(
              state,
              targetMonster.worldX,
              targetMonster.worldZ,
              t.combos.blocked,
              '#90E0EF',
            );
          } else {
            const dealt = Math.round(
              adv.atk * moraleAtkMult * (adv.confusedTimer > 0 ? 0.7 : 1.0),
            );
            targetMonster.hp = Math.max(0, targetMonster.hp - dealt);
            targetMonster.hitFlashTimer = 0.14;
            addFloat(
              state,
              targetMonster.worldX,
              targetMonster.worldZ,
              `-${dealt}`,
              '#FF758F',
            );

            // Leon & Sylvie AoE cleave
            if (adv.classId === 'hero_leon' || adv.classId === 'hero_sylvie') {
              for (const extra of state.monsters) {
                if (
                  extra.uid !== targetMonster.uid &&
                  extra.alive &&
                  !extra.disguised &&
                  Math.hypot(extra.worldX - targetMonster.worldX, extra.worldZ - targetMonster.worldZ) <= 1.5
                ) {
                  extra.hp = Math.max(0, extra.hp - Math.round(dealt * 0.6));
                  extra.hitFlashTimer = 0.14;
                  if (extra.hp <= 0) extra.alive = false;
                }
              }
            }

            if (targetMonster.hp <= 0) {
              targetMonster.alive = false;
              adjustMorale(state, 8);
              if (state.squadMorale >= 75) {
                tryStatusBubble(state, adv, t.squad.cheerBubble, 'boss');
              }
              // Slime splits into 2 mini slimes!
              if (targetMonster.defId === 'MON_SLIME' && !targetMonster.isMiniSlime) {
                for (const offset of [-0.28, 0.28]) {
                  state.monsters.push({
                    uid: `mini_${targetMonster.uid}_${offset}`,
                    defId: 'MON_SLIME',
                    x: targetMonster.x,
                    z: targetMonster.z,
                    homeX: targetMonster.homeX,
                    homeZ: targetMonster.homeZ,
                    worldX: targetMonster.worldX + offset,
                    worldZ: targetMonster.worldZ,
                    hp: Math.round(targetMonster.maxHp * 0.35),
                    maxHp: Math.round(targetMonster.maxHp * 0.35),
                    atk: Math.max(4, Math.round(targetMonster.atk * 0.35)),
                    attackInterval: 1.0,
                    attackTimer: 0.3,
                    hitFlashTimer: 0,
                    shieldCharges: 0,
                    disguised: false,
                    isMiniSlime: true,
                    alive: true,
                  });
                }
              }
            }
          }
        }
        continue;
      }

      // Vanguard body-blocking guard: intercept monster threatening nearby backline ally
      if (
        (adv.classId === 'adv_tank' || adv.classId === 'adv_warrior' || adv.classId === 'hero_durin') &&
        Math.hypot(adv.worldX - CORE_POS.x, adv.worldZ - CORE_POS.z) > 1.8
      ) {
        const threatenedAlly = state.adventurers.find(
          (ally) =>
            ally.uid !== adv.uid &&
            ally.spawned &&
            ally.hp > 0 &&
            getUnitRole(ally.classId) === 'backline' &&
            Math.hypot(ally.worldX - adv.worldX, ally.worldZ - adv.worldZ) <= 2.6,
        );
        if (threatenedAlly) {
          const nearbyThreat = state.monsters.find(
            (m) =>
              m.alive &&
              !m.disguised &&
              Math.hypot(m.worldX - threatenedAlly.worldX, m.worldZ - threatenedAlly.worldZ) <= 2.0 &&
              Math.hypot(m.worldX - adv.worldX, m.worldZ - adv.worldZ) <= 2.4,
          );
          if (nearbyThreat) {
            tryStatusBubble(state, adv, t.squad.guardBubble, 'normal');
            const dx = nearbyThreat.worldX - adv.worldX;
            const dz = nearbyThreat.worldZ - adv.worldZ;
            const dLen = Math.max(0.001, Math.hypot(dx, dz));
            const step = adv.speed * moraleSpeedMult * dt;
            const nx = adv.worldX + (dx / dLen) * Math.min(dLen, step);
            const nz = adv.worldZ + (dz / dLen) * Math.min(dLen, step);
            if (isWalkable(state.grid[Math.round(nz)]?.[Math.round(nx)] ?? 'VOID')) {
              adv.worldX = nx;
              adv.worldZ = nz;
              continue;
            }
          }
        }
      }
    }

    // Sapper active trap clearing: steer to nearby revealed trap to disarm
    if (
      adv.classId === 'adv_sapper' &&
      adv.sapperDisarmedCount < 2 &&
      !adv.isFleeing &&
      !adv.openingChestUid &&
      !adv.targetChestUid
    ) {
      const revealedTrap = state.traps.find(
        (tr) =>
          tr.revealed &&
          !tr.disarmed &&
          Math.hypot(tr.x - adv.worldX, tr.z - adv.worldZ) <= 3.2,
      );
      if (revealedTrap) {
        if (Math.hypot(revealedTrap.x - adv.worldX, revealedTrap.z - adv.worldZ) <= 0.45) {
          revealedTrap.disarmed = true;
          adv.sapperDisarmedCount++;
          adjustMorale(state, 4);
          addFloat(state, revealedTrap.x, revealedTrap.z, t.combos.disarmed, '#90E0EF');
          tryStatusBubble(state, adv, t.squad.clearBubble, 'normal');
          assignPath(state, adv, CORE_POS);
        } else {
          const curGoal = adv.path[adv.path.length - 1];
          if (!curGoal || curGoal.x !== revealedTrap.x || curGoal.z !== revealedTrap.z) {
            assignPath(state, adv, { x: revealedTrap.x, z: revealedTrap.z });
            tryStatusBubble(state, adv, t.squad.clearBubble, 'normal');
          }
        }
      }
    }

    // Evaluate Bait Chest Attraction + squadmate reaction
    if (!adv.isFleeing && !adv.targetChestUid) {
      const relicBonus = state.relics.includes('relic_golden_lure') ? 0.25 : 0;
      const luredChest = evaluateBaitAttraction(
        adv,
        state.chests,
        state.dangerMap,
        relicBonus,
      );
      if (luredChest) {
        adv.targetChestUid = luredChest.uid;
        state.lureEventsDelta++;
        assignPath(state, adv, { x: luredChest.x, z: luredChest.z });
        if (adv.classId === 'hero_sylvie') {
          addBubble(state, adv.worldX, adv.worldZ, t.heroQuotes.sylvieChest, 'greedy');
        } else if (adv.traits.includes('GREEDY')) {
          const lines = t.traits.GREEDY.bubbles;
          addBubble(
            state,
            adv.worldX,
            adv.worldZ,
            lines[Math.floor(Math.random() * lines.length)],
            'greedy',
          );
        }

        // Squad reaction to diverted teammate
        for (const ally of state.adventurers) {
          if (
            ally.uid === adv.uid ||
            !ally.spawned ||
            ally.hp <= 0 ||
            ally.isFleeing ||
            ally.targetChestUid ||
            ally.classId === 'hero_durin'
          ) {
            continue;
          }
          if (Math.hypot(ally.worldX - adv.worldX, ally.worldZ - adv.worldZ) <= 3.5) {
            if (ally.traits.includes('CAUTIOUS')) {
              ally.pauseTimer = Math.max(ally.pauseTimer, 0.85);
              tryStatusBubble(state, ally, t.squad.alertBubble, 'normal');
            } else if (ally.traits.includes('GREEDY') && Math.random() < 0.5) {
              ally.targetChestUid = luredChest.uid;
              assignPath(state, ally, { x: luredChest.x, z: luredChest.z });
            }
          }
        }
      }
    }

    // Check if arrived at targeted chest
    if (adv.targetChestUid) {
      const chest = state.chests.find((c) => c.uid === adv.targetChestUid);
      if (!chest || chest.opened || chest.triggered) {
        adv.targetChestUid = null;
        assignPath(state, adv, CORE_POS);
      } else if (Math.hypot(adv.worldX - chest.x, adv.worldZ - chest.z) <= 0.45) {
        adv.openingChestUid = chest.uid;
        chest.openingProgress = 0;
        continue;
      }
    }

    // Check if fleeing unit escaped at Entrance
    if (
      adv.isFleeing &&
      Math.hypot(adv.worldX - ENTRANCE_POS.x, adv.worldZ - ENTRANCE_POS.z) <= 0.65
    ) {
      adv.fled = true;
      state.waveFled++;
      state.waveKillBounty += Math.round(adv.bounty * 0.6);
      state.gold += Math.round(adv.bounty * 0.6);
      continue;
    }

    // Check if reached Demon Core -> Attack Core! (1.35x strategic pressure)
    if (
      !adv.isFleeing &&
      Math.hypot(adv.worldX - CORE_POS.x, adv.worldZ - CORE_POS.z) <= 0.95
    ) {
      if (state.overlordPanicCooldown <= 0) {
        state.overlordPanicCooldown = 7.0;
        addBubble(state, CORE_POS.x, CORE_POS.z, t.heroQuotes.overlordPanic, 'panic');
      }
      if (adv.attackTimer <= 0) {
        adv.attackTimer = adv.attackInterval;
        const dmg = Math.max(1, Math.round(adv.atk * 1.35 * moraleAtkMult));
        state.coreHp = Math.max(0, state.coreHp - dmg);
        state.waveDamageTaken += dmg;
        audioEngine.play('sfx_core_hit');
        addFloat(state, CORE_POS.x, CORE_POS.z, `-${dmg}`, '#FF4D6D');
        if (state.coreHp <= 0) {
          return 'defeat';
        }
      }
      continue;
    }

    // Movement along path
    if (adv.path.length === 0 || adv.pathIndex >= adv.path.length) {
      assignPath(state, adv, adv.isFleeing ? ENTRANCE_POS : CORE_POS);
    }

    if (adv.pathIndex < adv.path.length) {
      const wp = adv.path[adv.pathIndex];
      const wpKey = keyOf(wp.x, wp.z);
      // If emergency door seal blocks next tile, stop in front of barrier
      if (state.sealedTiles.has(wpKey)) {
        continue;
      }

      // Backline safe spacing: hold/slow behind engaged vanguard instead of stacking on front tile
      let spacingMult = 1.0;
      if (getUnitRole(adv.classId) === 'backline' && !adv.isFleeing && !adv.targetChestUid) {
        const vanguardOnNext = state.adventurers.some(
          (vg) =>
            vg.uid !== adv.uid &&
            vg.spawned &&
            vg.hp > 0 &&
            getUnitRole(vg.classId) === 'vanguard' &&
            Math.hypot(vg.worldX - wp.x, vg.worldZ - wp.z) < 0.78,
        );
        if (vanguardOnNext) {
          const monsterNear = state.monsters.some(
            (m) =>
              m.alive &&
              !m.disguised &&
              Math.hypot(m.worldX - adv.worldX, m.worldZ - adv.worldZ) <= adv.range + 0.7,
          );
          if (monsterNear) {
            continue;
          }
          spacingMult = 0.38;
        }
      }

      const currentCell =
        state.grid[Math.round(adv.worldZ)]?.[Math.round(adv.worldX)] ?? 'STONE';
      const swampSlow = currentCell === 'SWAMP' ? 0.7 : 1.0;
      const slowDebuff = adv.slowTimer > 0 ? 0.55 : 1.0;
      const darknessDebuff = state.darknessTimer > 0 ? 0.75 : 1.0;
      const stepSpeed =
        adv.speed * swampSlow * slowDebuff * darknessDebuff * moraleSpeedMult * spacingMult;

      const dx = wp.x - adv.worldX;
      const dz = wp.z - adv.worldZ;
      const dist = Math.hypot(dx, dz);

      if (dist <= stepSpeed * dt + 0.04) {
        adv.worldX = wp.x;
        adv.worldZ = wp.z;
        adv.pathIndex++;

        const curTileKey = keyOf(wp.x, wp.z);
        if (curTileKey !== adv.lastTileKey) {
          adv.lastTileKey = curTileKey;
          onEnterTile(state, adv, wp.x, wp.z, t);
        }
      } else {
        adv.worldX += (dx / dist) * stepSpeed * dt;
        adv.worldZ += (dz / dist) * stepSpeed * dt;
      }
    }
  }

  // Check wave end condition
  const anyActive = state.adventurers.some((a) => a.hp > 0 && !a.fled);
  if (!anyActive) {
    return 'victory';
  }
  return 'ongoing';
}

function onEnterTile(
  state: SimulationState,
  adv: ActiveAdventurer,
  tx: number,
  tz: number,
  t: Translations,
): void {
  // Cautious trap spotting
  if (adv.traits.includes('CAUTIOUS')) {
    const nearbyHidden = state.traps.find(
      (tr) => !tr.revealed && Math.hypot(tr.x - tx, tr.z - tz) <= 1.2,
    );
    if (nearbyHidden && Math.random() < 0.4) {
      nearbyHidden.revealed = true;
      addDanger(state, nearbyHidden.x, nearbyHidden.z, 40);
      adv.pauseTimer = 0.6;
      const lines = t.traits.CAUTIOUS.bubbles;
      addBubble(state, adv.worldX, adv.worldZ, lines[0], 'normal');
      assignPath(state, adv, adv.isFleeing ? ENTRANCE_POS : CORE_POS);
    }
  }

  // Clumsy intersection detour
  if (adv.traits.includes('CLUMSY') && !adv.targetChestUid && !adv.isFleeing) {
    const neighbors = countWalkableNeighbors(state.grid, tx, tz);
    if (neighbors.length >= 3) {
      adv.intersectionsPassed++;
      if (adv.intersectionsPassed % 3 === 0 && Math.random() < 0.3) {
        const randomBranch = neighbors[Math.floor(Math.random() * neighbors.length)];
        adv.path = [{ x: tx, z: tz }, randomBranch];
        adv.pathIndex = 1;
        const lines = t.traits.CLUMSY.bubbles;
        addBubble(state, adv.worldX, adv.worldZ, lines[0], 'normal');
      }
    }
  }

  // Sapper disarms up to 2 revealed traps
  const trap = state.traps.find((tr) => tr.x === tx && tr.z === tz);
  if (trap) {
    if (
      adv.classId === 'adv_sapper' &&
      trap.revealed &&
      !trap.disarmed &&
      adv.sapperDisarmedCount < 2
    ) {
      trap.disarmed = true;
      adv.sapperDisarmedCount++;
      adjustMorale(state, 4);
      addFloat(state, tx, tz, t.combos.disarmed, '#90E0EF');
      tryStatusBubble(state, adv, t.squad.clearBubble, 'normal');
      return;
    }

    if (
      trap.defId === 'TRAP_SPIKE' ||
      trap.defId === 'TRAP_SLIME_PAD' ||
      trap.defId === 'TRAP_SPRING' ||
      trap.defId === 'TRAP_GRAVITY_RUNE'
    ) {
      triggerTrapAt(state, trap, adv, t);
    }
  }
}
