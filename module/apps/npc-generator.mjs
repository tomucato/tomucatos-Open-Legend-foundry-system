/**
 * Quick NPC generator (Actors sidebar button, also game.openlegend.generateNpc()).
 *
 * The GM picks a level and an archetype; an NPC actor is created from the NPC
 * Simple Build table (STATS.npcBuild): each archetype names a BAND (low / average
 * / high / max) inside the level's Hit Point and Defense ranges, and which
 * attributes take the level's Primary / Secondary score. Three checkboxes choose
 * whether its weapons, feats and actions are prefilled as well.
 *
 * The same archetypes can be generated as a BOSS (Boss Build table: one Hit Point
 * total per level, its own defense range and scores, plus the Boss Edge).
 *
 * Weapons and feats are copied from the system compendiums; actions are built
 * with the same builders the sheets use (weapon Strike / Defend / listed-bane
 * actions), plus each archetype's own spell-like actions.
 */

import { OPENLEGEND } from "../config/index.mjs";
import { searchableSelect } from "../helpers/searchable-select.mjs";
import { OpenLegendDialog } from "../helpers/dialog.mjs";

const SYSTEM_ID = "tomucatos-open-legend-rpg-system";

/**
 * Where a band sits inside a Simple Build [min, max] range (0 = the minimum,
 * 1 = the maximum).
 * @type {Record<string, number>}
 */
export const NPC_BANDS = { low: 0, average: 1 / 3, high: 2 / 3, max: 1 };

/** The value of a band within a [min, max] range, rounded to a whole number. */
export function bandValue([min, max], band) {
  return Math.round(min + ((max - min) * (NPC_BANDS[band] ?? NPC_BANDS.average)));
}

/**
 * The NPC archetypes.
 *   hp, guard, toughness, resolve   Band keys (see NPC_BANDS).
 *   attributes                      attribute key → "primary" | "secondary" | a fixed score.
 *   weapons                         Weapon compendium names, in equip order.
 *   armor                           Armor compendium names, worn (added with the weapons).
 *   grip                            Grip of the generated weapon actions (default: from the weapon).
 *   feats                           { name (compendium name), tier?, choice?, pick? } — `pick`
 *                                   names the flag that stores a weapon pick ("attackSpec" /
 *                                   "longshot"), keyed by the weapon's base type.
 *   actions                         Archetype actions — see buildArchetypeAction.
 *   group                           "modern" lists the type under the sci-fi / modern
 *                                   heading of the dialog (default: fantasy).
 *   custom                          A blank stat block: its attributes are chosen by the user.
 * @type {Record<string, object>}
 */
export const NPC_ARCHETYPES = {
  brute: {
    label: "Brute",
    hp: "high", guard: "average", toughness: "max", resolve: "low",
    attributes: { might: "primary", fortitude: "primary", agility: "secondary" },
    weapons: ["Great Axe"],
    feats: [
      { name: "Attack Specialization (I - IX)", tier: 1, choice: "Great Axe", pick: "attackSpec" },
      { name: "Brutal Intimidation" }
    ],
    actions: []
  },
  tank: {
    label: "Tank",
    hp: "max", guard: "max", toughness: "average", resolve: "average",
    attributes: { agility: "primary", might: "secondary", fortitude: "secondary", presence: "secondary" },
    weapons: ["Longsword", "Tower Shield"],
    feats: [
      { name: "Sentinel (I - III)", tier: 1 },
      { name: "Defensive Reflexes (I - IX)", tier: 1 }
    ],
    actions: []
  },
  scoundrel: {
    label: "Scoundrel",
    hp: "average", guard: "high", toughness: "low", resolve: "average",
    attributes: { agility: "primary", might: "secondary", deception: "secondary" },
    weapons: ["Dagger", "Dagger"],
    grip: "dual-wield",
    feats: [
      { name: "Skill Specialization (I - V)", tier: 1, choice: "Agility" },
      { name: "Lethal Strike (I - IX)", tier: 1 },
      { name: "Lightning Reflexes (I - V)", tier: 1 }
    ],
    actions: []
  },
  sniper: {
    label: "Sniper",
    hp: "low", guard: "average", toughness: "low", resolve: "average",
    attributes: { agility: "primary", perception: "secondary", deception: "secondary" },
    weapons: ["Longbow"],
    feats: [
      { name: "Vicious Strike" },
      { name: "Lethal Strike (I - IX)", tier: 1 },
      { name: "Longshot", choice: "Longbow", pick: "longshot" }
    ],
    actions: []
  },
  mageFighter: {
    label: "Mage Fighter",
    hp: "average", guard: "average", toughness: "average", resolve: "average",
    attributes: { might: "primary", alteration: "primary", prescience: 1 },
    weapons: ["Longsword"],
    armor: ["Chainmail"],
    feats: [
      { name: "Boon Focus (I - III)", tier: 1, choice: "Resistance" },
      { name: "Attack Specialization (I - IX)", tier: 1, choice: "Longsword", pick: "attackSpec" }
    ],
    actions: [
      { name: "Quicken Body", kind: "boon", boon: "Haste", attribute: "alteration" },
      { name: "Chameleon Skin", kind: "boon", boon: "Concealment", attribute: "alteration" },
      { name: "Iron Skin", kind: "boon", boon: "Resistance", attribute: "alteration", note: "Resistance to forceful (physical) damage." },
      { name: "Bear Form", kind: "boon", boon: "Bolster", attribute: "alteration", note: "Bolsters Might." }
    ]
  },
  blasterMage: {
    label: "Blaster Mage",
    hp: "average", guard: "low", toughness: "low", resolve: "high",
    attributes: { energy: "primary", will: "secondary", movement: "secondary", prescience: 1 },
    weapons: ["Staff"],
    feats: [
      { name: "Multi-Target Attack Specialist (I - V)", tier: 3, choice: "Area" }
    ],
    actions: [
      { name: "Fireball", kind: "damaging", attribute: "energy", damageType: "fire", defense: "guard", area: { shape: "cube", length: 15 } },
      { name: "Combust", kind: "bane", bane: "Persistent Damage", attribute: "energy", area: { shape: "cube", length: 15 }, note: "Persistent fire damage." },
      { name: "Armor of Frost", kind: "boon", boon: "Resistance", attribute: "energy", note: "Resistance to forceful (physical) damage." },
      { name: "Phasing Step", kind: "boon", boon: "Teleport", attribute: "movement" },
      { name: "Firebolt", kind: "damaging", attribute: "energy", damageType: "fire", defense: "guard" }
    ]
  },
  protectionMage: {
    label: "Protection Mage",
    hp: "average", guard: "low", toughness: "low", resolve: "high",
    attributes: { protection: "primary", will: "secondary", alteration: "secondary", prescience: 1 },
    weapons: ["Staff"],
    feats: [
      { name: "Boon Focus (I - III)", tier: 1, choice: "Resistance" },
      { name: "Superior Concentration (I - III)", tier: 1 }
    ],
    actions: [
      { name: "Dispel Affliction", kind: "boon", boon: "Restoration", attribute: "protection" },
      { name: "Armor of Force", kind: "boon", boon: "Resistance", attribute: "protection", note: "Resistance to forceful (physical) damage." },
      { name: "Force Spike Wall", kind: "boon", boon: "Barrier", attribute: "protection", barrier: ["damaging", "hindering"] },
      { name: "Invisibility", kind: "boon", boon: "Concealment", attribute: "alteration" },
      { name: "Evolutionary Boost", kind: "boon", boon: "Bolster", attribute: "alteration", note: "Bolsters Might." },
      { name: "Quicken", kind: "boon", boon: "Haste", attribute: "alteration" }
    ]
  },
  crowdControlMage: {
    label: "Crowd Control Mage",
    hp: "average", guard: "low", toughness: "low", resolve: "high",
    attributes: { energy: "primary", will: "secondary", influence: "secondary", prescience: 1 },
    weapons: ["Staff"],
    feats: [
      { name: "Multi-Target Attack Specialist (I - V)", tier: 3, choice: "Ranged" }
    ],
    // No `defense`: each bane attack targets the defense the bane lists for the attribute.
    actions: [
      { name: "Frost Trap", kind: "bane", bane: "Immobile", attribute: "energy" },
      { name: "Permafrost", kind: "bane", bane: "Slowed", attribute: "energy" },
      { name: "Thunderclap", kind: "bane", bane: "Stunned", attribute: "energy" },
      { name: "Combust", kind: "bane", bane: "Persistent Damage", attribute: "energy", note: "Persistent fire damage." },
      { name: "Don't Taze Me Bro", kind: "bane", bane: "Knockdown", attribute: "energy" },
      { name: "Armor of Frost", kind: "boon", boon: "Resistance", attribute: "energy", note: "Resistance to forceful (physical) damage." },
      { name: "Befriend", kind: "bane", bane: "Charmed", attribute: "influence", defense: "resolve" },
      { name: "Forget Person", kind: "boon", boon: "Concealment", attribute: "influence" },
      { name: "Instill Doubt", kind: "bane", bane: "Demoralized", attribute: "influence", defense: "resolve" },
      { name: "Drop It", kind: "bane", bane: "Disarmed", attribute: "influence", defense: "resolve" }
    ]
  },
  healer: {
    label: "Healer",
    hp: "average", guard: "low", toughness: "low", resolve: "high",
    attributes: { creation: "primary", will: "secondary", prescience: "secondary" },
    weapons: ["Staff"],
    feats: [
      { name: "Boon Focus (I - III)", tier: 1, choice: "Heal" },
      { name: "Hospitaler" }
    ],
    actions: [
      { name: "Heal", kind: "boon", boon: "Heal", attribute: "creation" },
      { name: "Restoration", kind: "boon", boon: "Restoration", attribute: "creation" },
      { name: "Mass Heal", kind: "boon", boon: "Heal", attribute: "creation", targetCount: 3 },
      { name: "Blessing", kind: "boon", boon: "Bolster", attribute: "creation" },
      { name: "See Future", kind: "boon", boon: "Precognition", attribute: "prescience" },
      { name: "Revitalize", kind: "boon", boon: "Regeneration", attribute: "creation" }
    ]
  },
  summoner: {
    label: "Summoner",
    hp: "average", guard: "low", toughness: "low", resolve: "high",
    attributes: { creation: "primary", will: "secondary", alteration: "secondary" },
    weapons: ["Staff"],
    feats: [
      { name: "Boon Focus (I - III)", tier: 2, choice: "Summon Creature" }
    ],
    actions: [
      { name: "Heal", kind: "boon", boon: "Heal", attribute: "creation" },
      { name: "Quicken Body", kind: "boon", boon: "Haste", attribute: "alteration" },
      { name: "Chameleon Skin", kind: "boon", boon: "Concealment", attribute: "alteration" },
      { name: "Iron Skin", kind: "boon", boon: "Resistance", attribute: "alteration", note: "Resistance to forceful (physical) damage." },
      { name: "Bear Form", kind: "boon", boon: "Bolster", attribute: "alteration", note: "Bolsters Might." },
      { name: "Summon Creature", kind: "boon", boon: "Summon Creature", attribute: "creation", summonCount: 3 }
    ]
  },
  // Sci-fi / modern types.
  soldier: {
    label: "Soldier", group: "modern",
    hp: "average", guard: "high", toughness: "average", resolve: "low",
    attributes: { agility: "primary", might: "secondary", fortitude: "secondary" },
    weapons: ["Rifle", "Grenade"],
    armor: ["Kevlar Vest"],
    feats: [
      { name: "Attack Specialization (I - IX)", tier: 1, choice: "Rifle", pick: "attackSpec" },
      { name: "Multi-Target Attack Specialist (I - V)", tier: 1, choice: "Ranged" },
      { name: "Fast Draw" }
    ],
    actions: []
  },
  powerSoldier: {
    label: "Power Soldier", group: "modern",
    hp: "max", guard: "max", toughness: "average", resolve: "low",
    attributes: { agility: "primary", might: "secondary", fortitude: "secondary" },
    weapons: ["Submachine Gun"],
    armor: ["Power Armor"],
    feats: [
      { name: "Resilient" },
      { name: "Diehard" },
      { name: "Area Manipulation (I - V)", tier: 1 }
    ],
    actions: []
  },
  modernSniper: {
    label: "Sniper", group: "modern",
    hp: "low", guard: "average", toughness: "low", resolve: "average",
    attributes: { agility: "primary", perception: "secondary", deception: "secondary" },
    weapons: ["Sniper Rifle"],
    feats: [
      { name: "Vicious Strike" },
      { name: "Lethal Strike (I - IX)", tier: 1 },
      { name: "Untrackable" }
    ],
    actions: []
  },
  thief: {
    label: "Thief", group: "modern",
    hp: "average", guard: "high", toughness: "low", resolve: "average",
    attributes: { agility: "primary", logic: "secondary", deception: "secondary" },
    weapons: ["Bowie Knife", "Bowie Knife"],
    grip: "dual-wield",
    feats: [
      { name: "Skill Specialization (I - V)", tier: 1, choice: "Agility" },
      { name: "Lethal Strike (I - IX)", tier: 1 },
      { name: "Lightning Reflexes (I - V)", tier: 1 }
    ],
    actions: []
  },
  psychic: {
    label: "Psychic", group: "modern",
    hp: "average", guard: "low", toughness: "low", resolve: "high",
    attributes: { influence: "primary", prescience: "secondary", movement: "secondary" },
    weapons: ["Handgun"],
    feats: [
      { name: "Hallucination (I - II)", tier: 1 },
      { name: "Potent Bane", choice: "Demoralized" }
    ],
    actions: [
      { name: "Mind Noise", kind: "bane", bane: "Demoralized", attribute: "influence", defense: "resolve" },
      { name: "Create Hallucinations", kind: "bane", bane: "Phantasm", attribute: "influence", defense: "resolve" },
      { name: "Force Push", kind: "bane", bane: "Forced Move", attribute: "movement", defense: "guard" },
      { name: "Telekinetic Hold", kind: "bane", bane: "Immobile", attribute: "movement", defense: "guard" },
      { name: "Drop It", kind: "bane", bane: "Disarmed", attribute: "influence", defense: "resolve" },
      { name: "Influence Mind", kind: "bane", bane: "Charmed", attribute: "influence", defense: "resolve" },
      { name: "Forget Person", kind: "boon", boon: "Concealment", attribute: "influence" },
      { name: "Quicken", kind: "boon", boon: "Haste", attribute: "movement" },
      { name: "Visions", kind: "boon", boon: "Precognition", attribute: "prescience" },
      { name: "Telepathy", kind: "boon", boon: "Telepathy", attribute: "influence" }
    ]
  },
  // Blank stat blocks: every Hit Point / Defense value in one band, the attributes
  // picked in the dialog (or passed to generateNpc), no weapons, feats or actions.
  allAverage: { label: "All stats average", custom: true, hp: "average", guard: "average", toughness: "average", resolve: "average", attributes: {} },
  allLow: { label: "All stats low", custom: true, hp: "low", guard: "low", toughness: "low", resolve: "low", attributes: {} },
  allMax: { label: "All stats max", custom: true, hp: "max", guard: "max", toughness: "max", resolve: "max", attributes: {} }
};

/* -------------------------------------------- */
/*  Stat block                                  */
/* -------------------------------------------- */

/**
 * The actor `system` data for an archetype at a level: HP and defenses from the
 * archetype's bands within the level's Simple Build ranges, attributes from its
 * primary / secondary / fixed scores. As a boss it reads the Boss Build table
 * instead: that table gives a single Hit Point total per level (the archetype's HP
 * band doesn't apply) and the Boss Edge.
 * @param {object} archetype  An NPC_ARCHETYPES entry.
 * @param {number} level
 * @param {Record<string, string|number>} [ranks]  Attribute ranks to use instead of
 *                                                 the archetype's own.
 * @param {"npc"|"boss"} [kind="npc"]
 * @returns {object}
 */
export function buildNpcSystemData(archetype, level, ranks = archetype.attributes, kind = "npc") {
  const boss = kind === "boss";
  const build = boss ? OPENLEGEND.bossBuildForLevel(level) : OPENLEGEND.npcBuildForLevel(level);
  const hp = boss ? build.hp : bandValue(build.hp, archetype.hp);
  const attributes = {};
  for ( const [key, rank] of Object.entries(ranks ?? {}) ) {
    if ( !(key in (OPENLEGEND.attributeLabels ?? {})) ) continue;
    const score = rank === "primary" ? build.primary : rank === "secondary" ? build.secondary : Number(rank) || 0;
    attributes[key] = { value: score };
  }
  const system = {
    level: build.level,
    health: { value: hp, max: hp, lethal: 0 },
    defenses: {
      guard: { value: bandValue(build.defense, archetype.guard) },
      toughness: { value: bandValue(build.defense, archetype.toughness) },
      resolve: { value: bandValue(build.defense, archetype.resolve) }
    },
    attributes
  };
  if ( boss ) system.bossEdge = build.edge;
  return system;
}

/* -------------------------------------------- */
/*  Items                                       */
/* -------------------------------------------- */

/**
 * Creation data for a named document of the system compendium `packName`, or
 * null when the pack doesn't list it.
 */
async function packItemData(packName, name) {
  const pack = game.packs?.get(`${SYSTEM_ID}.${packName}`);
  if ( !pack ) return null;
  const lower = String(name).toLowerCase();
  const entry = (await pack.getIndex()).find(e => String(e.name).toLowerCase() === lower);
  if ( !entry ) return null;
  const data = (await pack.getDocument(entry._id)).toObject();
  delete data._id;
  return data;
}

/**
 * Creation data for the archetype's weapons, equipped in order while hands last
 * (a versatile weapon is held in two hands only when it is the only weapon), and
 * its worn armor.
 * Names the pack doesn't list are pushed to `missing`.
 */
async function buildWeapons(archetype, missing) {
  const out = [];
  let handsLeft = OPENLEGEND.maxHands ?? 2;
  for ( const name of archetype.weapons ?? [] ) {
    const data = await packItemData("weapons", name);
    if ( !data ) { missing.push(name); continue; }
    data.system.baseType ||= data.name;
    const needs = OPENLEGEND.weaponHandsFor(data.system.categories ?? []);
    const hands = needs === "versatile" ? ((archetype.weapons.length === 1) ? 2 : 1) : needs;
    if ( hands <= handsLeft ) {
      data.system.equipped = true;
      data.system.equipHands = hands;
      handsLeft -= hands;
    }
    out.push(data);
  }
  for ( const name of archetype.armor ?? [] ) {
    const data = await packItemData("armor", name);
    if ( !data ) { missing.push(name); continue; }
    data.system.equipped = true;
    out.push(data);
  }
  return out;
}

/**
 * Creation data for the archetype's feats: the compendium feat at the listed
 * tier, with its choice stored the way the feat automation reads it (the choice
 * value, the decorated "Feat — Choice" name, and the weapon-pick flag).
 */
async function buildFeats(archetype, missing) {
  const out = [];
  for ( const def of archetype.feats ?? [] ) {
    const data = await packItemData("feats", def.name);
    if ( !data ) { missing.push(def.name); continue; }
    const base = data.system.baseName || data.name;
    data.system.baseName = base;
    data.system.purchasedTier = Math.max(1, Math.min(Number(data.system.maxTier) || 1, def.tier ?? 1));
    if ( def.choice ) {
      data.system.choice = { ...(data.system.choice ?? {}), value: def.choice };
      data.name = `${base} — ${def.choice}`;
      if ( def.pick ) {
        foundry.utils.setProperty(data, `flags.openlegend.${def.pick}`, { kind: "weapon", key: def.choice, label: def.choice });
      }
    }
    out.push(data);
  }
  return out;
}

/** The highest of `levels` the score reaches, else the lowest level / fallback. */
function reachablePowerLevel(levels, score, fallback) {
  const sorted = [...new Set(levels.map(n => Math.floor(Number(n))).filter(n => n > 0))].sort((a, b) => a - b);
  const reachable = sorted.filter(l => l <= score);
  if ( reachable.length ) return reachable[reachable.length - 1];
  return sorted[0] ?? Math.max(1, Math.floor(Number(fallback) || 1));
}

/**
 * The lowest power level a bane or boon can be invoked at: its lowest defined
 * level, else its listed power level. An attribute score below it can't invoke it.
 * @param {Item|null} doc
 * @returns {number}
 */
function lowestPowerLevel(doc) {
  return reachablePowerLevel((doc?.system?.powerEffects ?? []).map(pe => pe.powerLevel), 0, doc?.system?.powerLevel);
}

/**
 * Creation data for one archetype action (damaging / bane / boon). Spell-like, so
 * its range is non-physical. A bane or boon is invoked at the highest power level
 * the actor's attribute score reaches — and when the score is below the lowest
 * level it can be invoked at (a level 1 NPC's primary 4 against a power level 5
 * bane), there is no action to build.
 * @param {object} def     An entry of an archetype's `actions`.
 * @param {Actor} actor
 * @returns {Promise<object|null>}  Null when the actor's score can't invoke it.
 */
async function buildArchetypeAction(def, actor) {
  const score = Number(actor.system?.attributes?.[def.attribute]?.value ?? 0);
  const sys = {
    actionCategory: def.kind,
    attribute: def.attribute,
    rangeMode: "non-physical",
    targets: "single",
    description: def.note ? `<p>${def.note}</p>` : ""
  };
  if ( def.area ) {
    sys.targets = "area";
    sys.area = { shape: def.area.shape, length: def.area.length ?? 0, lines: def.area.lines ?? 1 };
  } else if ( def.summonCount ) {
    sys.targets = "summon";
    sys.summonCount = def.summonCount;
  } else if ( def.targetCount ) {
    sys.targets = "multiple";
    sys.targetCount = def.targetCount;
  }

  let img = "icons/svg/dice-target.svg";
  if ( def.kind === "damaging" ) {
    sys.damageType = def.damageType ?? "";
    sys.targetDefense = def.defense ?? "guard";
  }
  else if ( def.kind === "bane" ) {
    const doc = await OPENLEGEND.resolveBaneByName(def.bane);
    if ( doc && (score < lowestPowerLevel(doc)) ) return null;
    const label = String(OPENLEGEND.attributeLabels?.[def.attribute] ?? "").toLowerCase();
    const attack = (doc?.system?.attacks ?? []).find(a => String(a.attackingAttribute).toLowerCase() === label);
    sys.baneUuid = doc?.uuid ?? "";
    sys.baneName = doc?.name ?? def.bane;
    sys.targetDefense = (def.defense ?? attack?.defense ?? "guard").toLowerCase();
    sys.invokePowerLevel = reachablePowerLevel((doc?.system?.powerEffects ?? []).map(pe => pe.powerLevel), score, doc?.system?.powerLevel);
    sys.potent = OPENLEGEND.isPotentBane?.(actor, sys.baneName) ?? false;
    if ( doc?.img ) img = doc.img;
  }
  else if ( def.kind === "boon" ) {
    const doc = await OPENLEGEND.resolveBoonByName(def.boon);
    if ( doc && (score < lowestPowerLevel(doc)) ) return null;
    sys.boonUuid = doc?.uuid ?? "";
    sys.boonName = doc?.name ?? def.boon;
    sys.invokePowerLevel = reachablePowerLevel((doc?.system?.powerEffects ?? []).map(pe => pe.powerLevel), score, doc?.system?.powerLevel);
    if ( def.barrier ) {
      const pool = OPENLEGEND.barrierPropertyPool?.(sys.invokePowerLevel) ?? def.barrier;
      const count = OPENLEGEND.barrierPropertyCount?.(sys.invokePowerLevel) ?? def.barrier.length;
      sys.barrierProperties = def.barrier.filter(k => pool.includes(k)).slice(0, count).join(",");
    }
    if ( doc?.img ) img = doc.img;
  }
  return { name: def.name, type: "action", img, system: sys };
}

/**
 * Creation data for the actions a set of owned weapons generates: per distinct
 * weapon, its Strike, its Defend interrupt (Defensive weapons) and one bane
 * action per bane the weapon lists.
 * @param {Item[]} weapons  The actor's created weapon items.
 * @param {Actor} actor
 * @param {string} [grip]   Overrides the generated grip (e.g. "dual-wield").
 * @returns {Promise<object[]>}
 */
async function buildWeaponActions(weapons, actor, grip) {
  const out = [];
  const seen = new Set();
  for ( const weapon of weapons ) {
    if ( seen.has(weapon.name) ) continue;   // a matched pair shares one set of actions
    seen.add(weapon.name);
    const made = [OPENLEGEND.buildWeaponDamagingAction(weapon, actor)];
    const defend = OPENLEGEND.buildWeaponDefendAction(weapon, actor);
    for ( const bane of weapon.system.banes ?? [] ) {
      made.push(await OPENLEGEND.buildWeaponBaneAction(weapon, actor, bane));
    }
    for ( const action of made.filter(Boolean) ) {
      if ( grip ) action.system.grip = grip;
      out.push(action);
    }
    if ( defend ) out.push(defend);
  }
  return out;
}

/* -------------------------------------------- */
/*  Generation                                  */
/* -------------------------------------------- */

/**
 * Create an NPC or boss actor of an archetype at a level.
 * @param {object} options
 * @param {"npc"|"boss"} [options.kind="npc"]  The actor type to create.
 * @param {string} options.type            A key of NPC_ARCHETYPES.
 * @param {number} options.level           Level (1–20).
 * @param {string} [options.name]          Actor name (default: "<Archetype> (Level N)").
 * @param {Record<string, "primary"|"secondary"|number>} [options.attributes]
 *                                         Attribute ranks replacing the archetype's own
 *                                         (how the blank "All stats …" types get theirs).
 * @param {boolean} [options.weapons=true] Add and equip the archetype's weapons and armor.
 * @param {boolean} [options.feats=true]   Add the archetype's feats.
 * @param {boolean} [options.actions=true] Add the archetype's actions, and (when its
 *                                         weapons are added) each weapon's Strike,
 *                                         Defend and listed-bane actions.
 * @returns {Promise<Actor|null>}
 */
export async function generateNpc({ kind = "npc", type, level, name = "", attributes, weapons = true, feats = true, actions = true } = {}) {
  if ( !["npc", "boss"].includes(kind) ) {
    ui.notifications?.error(`Unknown kind "${kind}" — use npc or boss.`);
    return null;
  }
  const archetype = NPC_ARCHETYPES[type];
  if ( !archetype ) {
    ui.notifications?.error(`Unknown NPC type "${type}".`);
    return null;
  }
  const system = buildNpcSystemData(archetype, level, attributes ?? archetype.attributes, kind);
  const label = (kind === "boss")
    ? (archetype.custom ? "Boss" : `${archetype.label} Boss`)
    : (archetype.custom ? "NPC" : archetype.label);
  const actor = await Actor.implementation.create({
    name: String(name).trim() || `${label} (Level ${system.level})`,
    type: kind,
    system
  });
  if ( !actor ) return null;

  const missing = [];
  const outOfReach = [];   // actions whose bane/boon the attribute score can't invoke
  // Feats before actions: a feat can change what a generated action presets
  // (Potent Bane, weapon picks).
  const gear = [
    ...(weapons ? await buildWeapons(archetype, missing) : []),
    ...(feats ? await buildFeats(archetype, missing) : [])
  ];
  const created = gear.length ? await actor.createEmbeddedDocuments("Item", gear) : [];

  if ( actions ) {
    const owned = created.filter(i => i.type === "weapon");
    const data = [...await buildWeaponActions(owned, actor, archetype.grip)];
    for ( const def of archetype.actions ?? [] ) {
      const action = await buildArchetypeAction(def, actor);
      if ( action ) data.push(action);
      else outOfReach.push(def.name);
    }
    if ( data.length ) await actor.createEmbeddedDocuments("Item", data);
  }

  if ( outOfReach.length ) {
    ui.notifications?.info(`${actor.name}: left out, attribute too low for the power level — ${outOfReach.join(", ")}.`);
  }
  if ( missing.length ) {
    ui.notifications?.warn(`${actor.name}: not found in the system compendiums and skipped — ${missing.join(", ")}.`);
  }
  return actor;
}

/**
 * Ask for the kind (NPC or boss), the level, archetype and what to
 * prefill, then create the actor and open its sheet.
 * @returns {Promise<Actor|null>}
 */
export async function npcGeneratorDialog() {
  const esc = s => foundry.utils.escapeHTML?.(s) ?? s;
  const band = b => b.charAt(0).toUpperCase() + b.slice(1);
  const option = ([key, a]) => `<option value="${key}">${esc(a.label)}</option>`;
  const entries = Object.entries(NPC_ARCHETYPES);
  const types = `<optgroup label="Blank — pick the attributes">${entries.filter(([, a]) => a.custom).map(option).join("")}</optgroup>`
    + `<optgroup label="Ready-made fantasy types">${entries.filter(([, a]) => !a.custom && (a.group !== "modern")).map(option).join("")}</optgroup>`
    + `<optgroup label="Ready-made sci-fi / modern types">${entries.filter(([, a]) => a.group === "modern").map(option).join("")}</optgroup>`;
  // One attribute row of a blank type: which attribute, and Primary or Secondary.
  const attrOptions = Object.entries(OPENLEGEND.attributeLabels ?? {})
    .map(([key, label]) => `<option value="${key}">${esc(label)}</option>`).join("");
  const attrRow = `
    <div class="ol-npc-gen-attr">
      <select name="attrKey"><option value="">— Attribute —</option>${attrOptions}</select>
      <select name="attrRank"><option value="primary">Primary</option><option value="secondary">Secondary</option></select>
      <button type="button" class="ol-npc-gen-attr-remove" data-tooltip="Remove this attribute"><i class="fas fa-trash"></i></button>
    </div>`;
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `<option value="${from + i}">${from + i}</option>`).join("");
  const check = (field, label, hint) =>
    `<label class="ol-npc-gen-check" data-tooltip="${esc(hint)}"><input type="checkbox" name="${field}" checked/> ${label}</label>`;

  const content = `
    <div class="ol-npc-generator">
      <div class="form-group">
        <label>Name</label>
        <input type="text" name="name" placeholder="Optional — defaults to the type and level"/>
      </div>
      <div class="form-group">
        <label>Kind</label>
        <select name="kind">
          <option value="npc">NPC</option>
          <option value="boss">Boss</option>
        </select>
      </div>
      <div class="form-group">
        <label>Level</label>
        <select name="level">${range(1, 20)}</select>
      </div>
      <div class="form-group">
        <label>Type</label>
        <select name="type">${types}</select>
      </div>
      <p class="hint ol-npc-gen-summary"></p>
      <div class="ol-npc-gen-attrs">
        <div class="ol-npc-gen-attr-rows">${attrRow}</div>
        <button type="button" class="ol-npc-gen-attr-add"><i class="fas fa-plus"></i> Add attribute</button>
      </div>
      <div class="form-group ol-npc-gen-prefill">
        <label>Prefill</label>
        <div class="form-fields">
          ${check("weapons", "Weapons & armor", "Add and equip the type's weapons and armor.")}
          ${check("feats", "Feats", "Add the type's feats.")}
          ${check("actions", "Actions", "Add the type's actions. With Weapons checked, each weapon also gets its Strike and one action per bane it lists.")}
        </div>
      </div>
    </div>`;

  const result = await OpenLegendDialog.wait({
    window: { title: "Generate NPC", icon: "fas fa-wand-magic-sparkles" },
    classes: ["openlegend"],
    position: { width: 440 },
    content,
    rejectClose: false,
    render: (event, dialog) => {
      // The second argument is the dialog (v13+) or its element (v12).
      const root = dialog?.element ?? ((dialog instanceof HTMLElement) ? dialog : event?.target?.element);
      const select = root?.querySelector?.('select[name="type"]');
      const summary = root?.querySelector?.(".ol-npc-gen-summary");
      if ( !select || !summary ) return;
      const q = sel => root.querySelector(sel);
      const kind = q('select[name="kind"]');
      const level = q('select[name="level"]');
      const attrs = q(".ol-npc-gen-attrs");
      const rows = q(".ol-npc-gen-attr-rows");
      const prefill = q(".ol-npc-gen-prefill");

      // A blank type shows the attribute rows; a ready-made one the prefill checkboxes.
      const refresh = () => {
        const archetype = NPC_ARCHETYPES[select.value];
        attrs.hidden = !archetype?.custom;
        prefill.hidden = !!archetype?.custom;
        // A boss has one Hit Point total per level, so the type's HP band doesn't apply.
        summary.textContent = `${(kind.value === "boss") ? "HP set by level" : `HP ${band(archetype.hp)}`} · Guard ${band(archetype.guard)}`
          + ` · Toughness ${band(archetype.toughness)} · Resolve ${band(archetype.resolve)}`;
      };
      for ( const el of [kind, select] ) el.addEventListener("change", refresh);
      refresh();

      // Type, level and attribute pickers are searchable ("br" → Brute, "ag" → Agility).
      searchableSelect(select);
      searchableSelect(level, { placeholder: "1–20", commitExact: true });
      searchableSelect(rows.querySelector('select[name="attrKey"]'));
      q(".ol-npc-gen-attr-add").addEventListener("click", () => {
        rows.insertAdjacentHTML("beforeend", attrRow);
        searchableSelect(rows.lastElementChild.querySelector('select[name="attrKey"]'))?.focus();
      });

      rows.addEventListener("click", ev => ev.target.closest(".ol-npc-gen-attr-remove")?.closest(".ol-npc-gen-attr")?.remove());

      // Number keys pick the level while the dialog is open, wherever the focus is
      // except in a text box: digits typed in quick succession combine ("1" then
      // "5" → 15). Captured on the document so the hotbar's number shortcuts
      // don't fire as well; the listener removes itself once the dialog is gone.
      let digits = "";
      let digitTimer = null;
      const onDigit = event => {
        if ( !root.isConnected ) return document.removeEventListener("keydown", onDigit, true);
        if ( !/^\d$/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey ) return;
        const target = event.target;
        if ( target?.closest?.('input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]') ) return;
        // Another window has the focus: leave its keys alone.
        if ( (target !== document.body) && !root.contains(target) ) return;
        event.preventDefault();
        event.stopPropagation();
        const offered = value => [...level.options].some(o => o.value === value);
        const combined = String(Number(digits + event.key));
        digits = offered(combined) ? combined : event.key;
        if ( offered(digits) ) {
          level.value = digits;
          level.dispatchEvent(new Event("change", { bubbles: true }));
        }
        clearTimeout(digitTimer);
        digitTimer = setTimeout(() => { digits = ""; }, 1000);
      };
      document.addEventListener("keydown", onDigit, true);
    },
    buttons: [
      { action: "ok", label: "Generate", icon: "fas fa-check", default: true,
        callback: (ev, button, dialog) => {
          const q = sel => dialog.element.querySelector(sel);
          const type = q('select[name="type"]').value;
          const kind = q('select[name="kind"]').value;
          const data = {
            kind,
            name: q('input[name="name"]').value,
            level: Number(q('select[name="level"]').value),
            type
          };
          if ( NPC_ARCHETYPES[type]?.custom ) {
            // An attribute listed twice keeps its best rank.
            data.attributes = {};
            for ( const row of dialog.element.querySelectorAll(".ol-npc-gen-attr") ) {
              const key = row.querySelector('select[name="attrKey"]').value;
              const rank = row.querySelector('select[name="attrRank"]').value;
              if ( key && (data.attributes[key] !== "primary") ) data.attributes[key] = rank;
            }
            return data;
          }
          return Object.assign(data, {
            weapons: q('input[name="weapons"]').checked,
            feats: q('input[name="feats"]').checked,
            actions: q('input[name="actions"]').checked
          });
        } },
      { action: "cancel", label: "Cancel", icon: "fas fa-times" }
    ]
  });
  if ( !result || (typeof result !== "object") ) return null;

  const actor = await generateNpc(result);
  actor?.sheet?.render(true);
  return actor;
}

/**
 * Add the "Generate NPC" button to the Actors sidebar header, for users who may
 * create actors. Bound to the renderActorDirectory hook.
 * @param {Application} app
 * @param {HTMLElement|jQuery} html
 */
export function addNpcGeneratorButton(app, html) {
  if ( !game.user?.can("ACTOR_CREATE") ) return;
  const root = (html instanceof HTMLElement) ? html : html?.[0];
  const actions = root?.querySelector(".header-actions");
  if ( !actions || actions.querySelector(".ol-generate-npc") ) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ol-generate-npc";
  button.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i> <span>Generate NPC</span>';
  button.addEventListener("click", () => npcGeneratorDialog());
  actions.append(button);
}
