/**
 * Open Legend Active Effect configuration.
 * The subject/action/modifier vocabulary an Active Effect change is authored
 * with, the subject metadata table (data paths, roll scopes, phases), and the
 * derived lookups + describe helper. Split out of config.mjs; depends on the
 * attribute data in stats.mjs.
 */
import STATS from "./stats.mjs";

const EFFECTS = {};
export default EFFECTS;

/* -------------------------------------------- */
/*  Active Effects                              */
/* -------------------------------------------- */

/**
 * An Active Effect change is authored as three choices on the config sheet:
 *   - Subject  (the "key" dropdown): WHAT is affected — an attribute, a
 *              defense, a resource, or a roll scope ("All Rolls"/"All Attacks").
 *   - Action   (bonus / penalty / override): how the value is combined.
 *   - Modifier (flat / adv-dis): whether the value changes the stat NUMBER or
 *              grants advantage / disadvantage on the relevant rolls.
 *
 * The subject's `key` is an opaque identifier; the real data path (or roll
 * flag) it resolves to depends on the chosen Modifier — see
 * EFFECTS.effectSubjects below and OpenLegendActiveEffect.applyChange. This
 * decoupling is why the key dropdown no longer lists "Advantage (all rolls)"
 * etc.: advantage is now the Modifier, not the subject.
 */

/** Action choices for the config sheet's "Action" dropdown. @type {Record<string,string>} */
EFFECTS.effectActions = {
  bonus: "Bonus (+)",
  penalty: "Penalty (−)",
  override: "Override (=)",
  half: "Half (×½)",
  double: "Double (×2)"
};

/**
 * Actions that operate on the subject's NUMBER by a fixed factor — no value or
 * modifier-type input (the operation is self-contained). Used by the config
 * sheet to disable those fields and by apply-time resolution. Maps the action to
 * the native multiply factor.
 * @type {Record<string, number>}
 */
EFFECTS.effectFactorActions = { half: 0.5, double: 2 };

/** Modifier-type choices for the config sheet's "Modifier" dropdown. @type {Record<string,string>} */
EFFECTS.effectModifierTypes = {
  flat: "Flat modifier",
  advdis: "Adv/Dis modifier"
};

/**
 * Metadata for every subject an effect change can target. Keyed by the subject
 * id stored in change.key.
 *   - label:    display name.
 *   - flat:     data path for a FLAT modifier (number changed in place), or null
 *               if the subject has no flat form (roll scopes).
 *   - attr:     the attribute key, for per-attribute adv/dis (its rolls only).
 *   - rollScope:"all" | "attack" for the global roll scopes.
 *   - finalPhase:flat changes here must apply in the "final" AE phase, because
 *               the value is recomputed in prepareDerivedData (defenses, max HP).
 *
 * A FLAT modifier applies to `flat` (no-op if null). An ADV/DIS modifier grants
 * advantage (bonus) or disadvantage (penalty) on: that attribute's rolls
 * (attr), or all rolls / all attacks (rollScope); it is a no-op for subjects
 * with neither (a defense, Speed, HP — "adv/dis on a flat number does nothing").
 * @type {Record<string, {label: string, flat: string|null, attr?: string, rollScope?: string, finalPhase?: boolean}>}
 */
EFFECTS.effectSubjects = {
  ...Object.fromEntries(Object.entries(STATS.attributeLabels).map(([k, label]) =>
    [`attr.${k}`, { label, flat: `system.attributes.${k}.value`, attr: k }])),
  guard: { label: "Guard", flat: "system.defenses.guard.value", finalPhase: true },
  toughness: { label: "Toughness", flat: "system.defenses.toughness.value", finalPhase: true },
  resolve: { label: "Resolve", flat: "system.defenses.resolve.value", finalPhase: true },
  hpCurrent: { label: "Hit Points (current)", flat: "system.health.value" },
  hpMax: { label: "Hit Points (max)", flat: "system.health.max", finalPhase: true },
  // Speed is recomputed in prepareDerivedData (encumbrance + armor penalties
  // are folded into system.speed.value in place), so a flat modifier must apply
  // in the "final" phase — otherwise the derivation overwrites it. Like the
  // defenses, the base stays editable and the modifier shows in the effective value.
  speed: { label: "Speed", flat: "system.speed.value", finalPhase: true },
  allRolls: { label: "All Rolls", flat: null, rollScope: "all" },
  allAttacks: { label: "All Attacks", flat: null, rollScope: "attack" },
  // Every action roll that is NOT an attack: attribute checks, boon invocations,
  // and interrupt (defend/improvise) rolls. Fatigued Level 1 uses this.
  allNonAttackRolls: { label: "Non-Attack Action Rolls", flat: null, rollScope: "non-attack" },
  // Strips the ATTRIBUTE bonuses from all three defenses (Agility/Might → Guard,
  // Fortitude/Will → Toughness, Will/Presence → Resolve), keeping armor,
  // extraordinary, and feat bonuses. A TOGGLE subject: a pure on/off boolean flag
  // SET in the INITIAL Active Effect phase (so it's present when prepareDerivedData
  // runs) and read by the actor's defense formula, which drops the attribute terms
  // when set. No Action/Value/Modifier inputs apply (the config sheet disables
  // them and forces override 1 / flat). Fatigued Level 4 uses this.
  // @see OpenLegendActor#prepareDerivedData
  defenseAttrLoss: { label: "Lose Attribute Defense Bonuses", flat: "flags.openlegend.defenseAttrLoss", toggle: true }
};

/**
 * Subjects grouped for the config sheet's "key" (subject) dropdown.
 * @type {Array<{group: string, keys: Record<string, string>}>}
 */
EFFECTS.effectChangeKeys = [
  {
    group: "Attributes",
    keys: Object.fromEntries(Object.keys(STATS.attributeLabels)
      .map(k => [`attr.${k}`, EFFECTS.effectSubjects[`attr.${k}`].label]))
  },
  {
    group: "Defenses",
    keys: {
      guard: "Guard", toughness: "Toughness", resolve: "Resolve",
      defenseAttrLoss: "Lose Attribute Defense Bonuses"
    }
  },
  {
    group: "Resources",
    keys: { hpCurrent: "Hit Points (current)", hpMax: "Hit Points (max)", speed: "Speed" }
  },
  {
    group: "Roll Scopes",
    keys: {
      allRolls: "All Rolls",
      allAttacks: "All Attacks",
      allNonAttackRolls: "Non-Attack Action Rolls"
    }
  }
];

/**
 * Subject ids whose FLAT change targets a value RECOMPUTED in
 * prepareDerivedData (character defenses, max HP). Such flat changes must apply
 * in the "final" Active Effect phase — after derivation — or the derived
 * formula would overwrite them. The effect-config sheet assigns the phase
 * automatically from the chosen subject. Derived from effectSubjects.
 * @type {Set<string>}
 */
EFFECTS.finalPhaseChangeKeys = new Set(
  Object.entries(EFFECTS.effectSubjects).filter(([, s]) => s.finalPhase).map(([k]) => k)
);

/**
 * Subject ids that are pure ON/OFF TOGGLES — a boolean flag, with no meaningful
 * Action / Value / Modifier. When such a subject is chosen, the config sheet
 * disables those fields and the change is stored canonically as override 1 /
 * flat / initial phase, so the flag is reliably truthy. Derived from
 * effectSubjects (`toggle: true`).
 * @type {Set<string>}
 */
EFFECTS.toggleSubjectKeys = new Set(
  Object.entries(EFFECTS.effectSubjects).filter(([, s]) => s.toggle).map(([k]) => k)
);

/* -------------------------------------------- */
/*  Subjects chosen by the user                 */
/* -------------------------------------------- */

/*
 * A change row's subject can be left for the user to pick when the effect is put
 * on a character ("Ask the user…" in the config sheet's Subject list). Such a row
 * stores the placeholder key below in system.changes, and three things in
 * flags.openlegend, each an array parallel to system.changes:
 *
 *   changePrompts[i]  the SET the user picks from: an array of tokens, each a
 *                     named group ("group:defenses") or a single subject id
 *                     ("guard", "attr.agility"). Empty for a fixed-subject row.
 *   changeChoices[i]  the subject id the user picked, "" until they have.
 *
 * Rows offering the same set share one answer, whatever their level; a row with
 * a different set is asked about on its own, once the effect's level reaches it.
 * OpenLegendActiveEffect.prepareDerivedData swaps the placeholder for the pick,
 * so everything downstream (resolveTarget, the panels) sees a normal subject.
 */

/** Subject key of a change row whose subject the user picks. @type {string} */
EFFECTS.PROMPT_SUBJECT_KEY = "__prompt__";

/**
 * The placeholder used up to v1.2.0, when only Bolster picked its subject (always
 * an attribute). Still understood, as "any attribute", so effects in a module or
 * a locked compendium that the world migration cannot rewrite keep working.
 * @type {string}
 */
EFFECTS.LEGACY_PROMPT_ATTR_KEY = "attr.__prompt__";

/** Prefix of a group token in a prompt set. @type {string} */
const GROUP_PREFIX = "group:";

/**
 * The named groups a prompt set can offer. `noun` names one member, for the
 * dialog ("Choose a Defense").
 * @type {Record<string, {label: string, noun: string, subjects: string[]}>}
 */
EFFECTS.effectPromptGroups = {
  attributes: {
    label: "Any Attribute",
    noun: "Attribute",
    subjects: Object.keys(STATS.attributeLabels).map(k => `attr.${k}`)
  },
  ...Object.fromEntries(Object.entries(STATS.categories).map(([id, cat]) => [id, {
    label: `${cat.label} Attributes`,
    noun: `${cat.label} Attribute`,
    subjects: cat.attributes.map(k => `attr.${k}`)
  }])),
  defenses: { label: "Any Defense", noun: "Defense", subjects: ["guard", "toughness", "resolve"] },
  resources: { label: "Hit Points or Speed", noun: "Resource", subjects: ["hpCurrent", "hpMax", "speed"] },
  rollScopes: {
    label: "Any Roll Scope",
    noun: "Roll Scope",
    subjects: ["allRolls", "allAttacks", "allNonAttackRolls"]
  }
};

/** Whether a change key is the "user picks the subject" placeholder (current or legacy). */
EFFECTS.isPromptKey = function(key) {
  return (key === EFFECTS.PROMPT_SUBJECT_KEY) || (key === EFFECTS.LEGACY_PROMPT_ATTR_KEY);
};

/** Whether a subject can be offered in a prompt set: a real subject that takes a value. */
function promptable(id) {
  const subject = EFFECTS.effectSubjects[id];
  return !!subject && !subject.toggle;
}

/**
 * Clean a stored or submitted prompt set: an array, a comma-separated string (the
 * config sheet's hidden input), or a form's {0: "a", 1: "b"} object. Unknown
 * tokens and repeats are dropped, order is kept.
 * @param {string[]|string|object|null} raw
 * @returns {string[]}
 */
EFFECTS.normalizePromptTokens = function(raw) {
  let list = [];
  if ( Array.isArray(raw) ) list = raw;
  else if ( typeof raw === "string" ) list = raw.split(",");
  else if ( raw && (typeof raw === "object") ) list = Object.values(raw);
  const out = [];
  for ( const entry of list ) {
    const token = String(entry ?? "").trim();
    if ( !token || out.includes(token) ) continue;
    const known = token.startsWith(GROUP_PREFIX)
      ? (token.slice(GROUP_PREFIX.length) in EFFECTS.effectPromptGroups)
      : promptable(token);
    if ( known ) out.push(token);
  }
  return out;
};

/**
 * The subject ids a prompt set offers, groups expanded, without repeats.
 * @param {string[]|string|object|null} tokens
 * @returns {string[]}
 */
EFFECTS.expandPromptTokens = function(tokens) {
  const out = [];
  for ( const token of EFFECTS.normalizePromptTokens(tokens) ) {
    const ids = token.startsWith(GROUP_PREFIX)
      ? EFFECTS.effectPromptGroups[token.slice(GROUP_PREFIX.length)].subjects
      : [token];
    for ( const id of ids ) if ( promptable(id) && !out.includes(id) ) out.push(id);
  }
  return out;
};

/**
 * What identifies a prompt set: two rows with the same signature offer the same
 * subjects (however the set was put together) and so share one answer. "" for an
 * empty set.
 * @param {string[]|string|object|null} tokens
 * @returns {string}
 */
EFFECTS.promptSignature = function(tokens) {
  return EFFECTS.expandPromptTokens(tokens).sort().join("|");
};

/** Display label of one prompt-set token ("Any Defense", "Guard"). */
EFFECTS.promptTokenLabel = function(token) {
  if ( String(token).startsWith(GROUP_PREFIX) ) {
    return EFFECTS.effectPromptGroups[token.slice(GROUP_PREFIX.length)]?.label ?? token;
  }
  return EFFECTS.effectSubjects[token]?.label ?? token;
};

/** Display label of a whole prompt set ("Any Defense / Speed"). */
EFFECTS.promptSetLabel = function(tokens) {
  return EFFECTS.normalizePromptTokens(tokens).map(EFFECTS.promptTokenLabel).join(" / ");
};

/**
 * What ONE member of a prompt set is called, for the dialog's field label: the
 * group's noun when the set is a single group, "Attribute" / "Defense" when every
 * subject offered is one, otherwise "Subject".
 * @param {string[]|string|object|null} tokens
 * @returns {string}
 */
EFFECTS.promptSetNoun = function(tokens) {
  const list = EFFECTS.normalizePromptTokens(tokens);
  if ( (list.length === 1) && list[0].startsWith(GROUP_PREFIX) ) {
    return EFFECTS.effectPromptGroups[list[0].slice(GROUP_PREFIX.length)].noun;
  }
  const ids = EFFECTS.expandPromptTokens(list);
  if ( ids.length && ids.every(id => EFFECTS.effectSubjects[id]?.attr) ) return "Attribute";
  if ( ids.length && ids.every(id => EFFECTS.effectPromptGroups.defenses.subjects.includes(id)) ) return "Defense";
  return "Subject";
};

/**
 * The Active Effect phase a change must apply in, from its subject and modifier:
 * a flat change to a value recomputed in prepareDerivedData applies "final",
 * everything else (adv/dis flags, attributes, toggles) "initial".
 * @param {string} key        Subject id.
 * @param {boolean} [advdis]  Whether the row is an adv/dis modifier.
 * @returns {"initial"|"final"}
 */
EFFECTS.changePhaseFor = function(key, advdis = false) {
  const subject = EFFECTS.effectSubjects[key];
  return (!advdis && subject?.flat && subject.finalPhase) ? "final" : "initial";
};

/**
 * A human-readable one-line description of a change row, for read-only displays
 * (the actor Conditions tab, the bane/boon item Effects tab). Decodes the
 * subject + modifier type + signed value into phrasing like:
 *   "Agility — Bonus 3"  /  "All Rolls — Advantage 2"  /  "Speed — Half (×½)"
 * @param {object} change  { key (subject id), value, type, modifierType }
 * @returns {{subject: string, detail: string}}
 */
EFFECTS.describeChange = function(change) {
  const subj = EFFECTS.effectSubjects[change?.key];
  let subject = subj?.label ?? change?.key ?? "—";
  // A subject the user has yet to pick: name what they will pick from.
  if ( EFFECTS.isPromptKey(change?.key) ) {
    const tokens = change?.prompt?.tokens
      ?? ((change.key === EFFECTS.LEGACY_PROMPT_ATTR_KEY) ? ["group:attributes"] : []);
    subject = `Choice of ${EFFECTS.promptSetLabel(tokens) || "…"}`;
  }
  // Boolean toggle subjects (a flag, not a number): describe as on/off, not "Bonus N".
  if ( change?.key === "defenseAttrLoss" ) {
    return { subject: "Defenses", detail: "Lose attribute bonuses" };
  }
  const advdis = (change?.modifierType === "advdis");
  const num = Number(change?.value);
  if ( change?.type === "multiply" ) return { subject, detail: (num === 2) ? "Double (×2)" : "Half (×½)" };
  if ( change?.type === "override" ) return { subject, detail: `Override ${change?.value}` };
  if ( advdis ) {
    const n = Math.abs(Number.isFinite(num) ? num : 0);
    return { subject, detail: (num < 0) ? `Disadvantage ${n}` : `Advantage ${n}` };
  }
  const n = Number.isFinite(num) ? num : 0;
  return { subject, detail: (n < 0) ? `Penalty ${Math.abs(n)}` : `Bonus ${n}` };
};
