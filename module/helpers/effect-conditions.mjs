/**
 * Checking the conditions of an Active Effect change row ("Only while …"). See
 * the note above EFFECTS.effectConditions in config/effects.mjs for what a
 * condition is and how it is stored.
 *
 * A condition is checked against the actor the effect is on, as its data stands
 * when the row is applied. A row whose conditions read what the sheet works out
 * (max HP, the defenses, Speed) is applied in the "final" phase, after that is
 * done (EFFECTS.changePhaseFor). The only rows that cannot wait are flat changes
 * to an attribute: for those, the worked-out values are the ones of the actor's
 * last preparation (`_olConditionState`, kept by OpenLegendActor#prepareData).
 *
 * Conditions about an attack (EFFECTS.isAttackCondition) hold only while one is
 * being resolved against the actor: `context.attack` is then set.
 */
import EFFECTS from "../config/effects.mjs";
import DAMAGE from "../config/damage.mjs";

const lower = value => String(value ?? "").trim().toLowerCase();

/** A damage type as it is compared: lowercased, Lightning read as Electricity. */
function damageTypeId(value) {
  const s = lower(value);
  return (s === "lightning") ? "electricity" : s;
}

/**
 * Whether an attack's damage type (its key, e.g. "fire") is the one a condition
 * names: a type's key or label, or one of the "any physical / any energy"
 * entries.
 * @param {string} attackType   The attack's damage type key ("" when it has none).
 * @param {string} wanted       The condition's value.
 * @returns {boolean}
 */
function damageTypeMatches(attackType, wanted) {
  if ( !attackType ) return false;
  if ( wanted === EFFECTS.CONDITION_PHYSICAL ) return DAMAGE.isPhysicalDamageType(attackType);
  if ( wanted === EFFECTS.CONDITION_ENERGY ) return !DAMAGE.isPhysicalDamageType(attackType);
  if ( !wanted ) return false;
  const labels = DAMAGE.allDamageTypes();
  const key = damageTypeId(attackType);
  const label = damageTypeId(labels[attackType] ?? attackType);
  const target = damageTypeId(wanted);
  return (target === key) || (target === label);
}

/** The number a "number" condition reads. */
function numberOf(type, actor, derived) {
  const c = EFFECTS.effectConditions[type];
  const sys = actor?.system ?? {};
  if ( type === "hpPct" ) {
    const max = Number(derived?.hpMax ?? sys.health?.max);
    const value = Number(sys.health?.value);
    if ( !(max > 0) || !Number.isFinite(value) ) return 0;
    return (value / max) * 100;
  }
  if ( c.derived && derived && (type in derived) ) return Number(derived[type]);
  return Number(foundry.utils.getProperty(actor, c.path)) || 0;
}

function compare(op, a, b) {
  switch ( op ) {
    case "gte": return a >= b;
    case "lte": return a <= b;
    case "gt": return a > b;
    case "lt": return a < b;
    case "eq": return a === b;
    case "ne": return a !== b;
    default: return false;
  }
}

/** Whether the actor holds (owns, carries, wields) what a "has" condition names. */
function has(type, value, actor) {
  const items = actor?.items ?? [];
  const named = item => (lower(item.name) === lower(value)) || (lower(item.system?.baseName) === lower(value));
  switch ( type ) {
    case "bane":
    case "boon": {
      const flag = (type === "bane") ? "fromBane" : "fromBoon";
      return (actor?.effects ?? []).some(e => {
        const source = e.flags?.openlegend?.[flag];
        if ( !source || e.disabled ) return false;
        return (value === EFFECTS.CONDITION_ANY) || (lower(source) === lower(value));
      });
    }
    case "feat":
    case "perk":
    case "flaw":
      return items.some(i => (i.type === type) && named(i));
    case "weaponProperty":
      return items.some(i => (i.type === "weapon") && i.system?.equipped
        && (i.system?.properties ?? []).some(p => lower(p?.key) === lower(value)));
    default:
      return false;
  }
}

/** Whether a "flag" condition's state is true of the actor. */
function flag(type, actor) {
  const items = actor?.items ?? [];
  const equipped = kind => items.filter(i => (i.type === kind) && i.system?.equipped).length;
  switch ( type ) {
    case "armor": return equipped("armor") > 0;
    case "weapon": return equipped("weapon") > 0;
    case "twoWeapons": return equipped("weapon") >= 2;
    case "shapeshifted": return !!actor?.system?.shapeshift;
    default: return false;
  }
}

/**
 * Whether one condition holds.
 * @param {{type: string, op: string, value: (number|string)}} cond
 * @param {Actor} actor
 * @param {object} [context]
 * @param {object} [context.attack]     The attack being resolved: {damageType, defense}.
 * @param {ActiveEffect} [context.effect]  The effect the row belongs to.
 * @param {object} [context.derived]    Worked-out values to read instead of the
 *                                      actor's ({hpMax, guard, toughness, resolve, speed}).
 * @returns {boolean}
 */
export function conditionHolds(cond, actor, { attack = null, effect = null, derived = null } = {}) {
  const c = EFFECTS.effectConditions[cond?.type];
  if ( !c || !actor ) return false;
  // "Chosen when applied" and nothing picked yet: the row waits for the pick.
  if ( cond.value === EFFECTS.CONDITION_ASK ) return false;
  if ( c.attack ) {
    if ( !attack ) return false;
    let match = false;
    if ( cond.type === "attackDamageType" ) match = damageTypeMatches(attack.damageType, cond.value);
    else if ( cond.type === "attackDefense" ) match = lower(attack.defense) === lower(cond.value);
    return (cond.op === "not") ? !match : match;
  }
  switch ( c.kind ) {
    case "number": return compare(cond.op, numberOf(cond.type, actor, derived), Number(cond.value));
    case "flag": return (cond.op === "no") ? !flag(cond.type, actor) : flag(cond.type, actor);
    case "has":
    case "is": {
      if ( !cond.value ) return false;
      const yes = has(cond.type, cond.value, actor);
      return (cond.op === "not") ? !yes : yes;
    }
    default: return false;
  }
}

/**
 * Whether every condition of a list holds (true for an empty list).
 * @param {Array} conds
 * @param {Actor} actor
 * @param {object} [context]  As for {@link conditionHolds}.
 * @returns {boolean}
 */
export function conditionsHold(conds, actor, context = {}) {
  return (conds ?? []).every(cond => conditionHolds(cond, actor, context));
}

/**
 * What a condition can name, for the effect config's pickers: the banes, boons,
 * feats (GM feats included, for whoever can see them), perks and flaws of the
 * system compendiums, and the world's own that are not marked Private (a world
 * item hides the compendium entry of the same name). Sorted by name.
 * @returns {Promise<Record<string, Array<{value: string, label: string, img: string}>>>}
 */
export async function conditionRefLists() {
  const system = "tomucatos-open-legend-rpg-system";
  const packsOf = { bane: ["banes"], boon: ["boons"], feat: ["feats", "gm-feats"], perk: ["perks"], flaw: ["flaws"] };
  const lists = {};
  for ( const [type, packs] of Object.entries(packsOf) ) {
    const byName = new Map();
    for ( const item of game.items ?? [] ) {
      if ( (item.type !== type) || !item.visible || item.system?.private ) continue;
      const name = item.system?.baseName || item.name;
      if ( !byName.has(name) ) byName.set(name, { value: name, label: name, img: item.img });
    }
    for ( const id of packs ) {
      const pack = game.packs?.get(`${system}.${id}`);
      if ( !pack?.visible ) continue;
      try {
        for ( const entry of await pack.getIndex() ) {
          if ( entry.type && (entry.type !== type) ) continue;
          if ( !byName.has(entry.name) ) byName.set(entry.name, { value: entry.name, label: entry.name, img: entry.img });
        }
      } catch ( err ) {
        console.warn(`OpenLegend | Could not read ${pack.collection} for effect conditions`, err);
      }
    }
    lists[type] = [...byName.values()].sort((a, b) => a.label.localeCompare(b.label));
  }
  return lists;
}
