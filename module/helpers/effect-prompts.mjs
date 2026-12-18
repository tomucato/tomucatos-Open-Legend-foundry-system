/**
 * Change rows whose subject the user picks ("Ask the user…" on the effect config
 * sheet): which rows an effect has, what is still to be asked at its current
 * level, and how an answer is written back. See the note above
 * EFFECTS.PROMPT_SUBJECT_KEY in config/effects.mjs for the stored shape.
 *
 * Everything here works on an ActiveEffect document OR on plain effect data (the
 * creation data a bane / boon / effect item is about to be applied with), and
 * touches nothing in Foundry, so it can be run outside it.
 */
import EFFECTS from "../config/effects.mjs";

const int = value => Math.max(0, Math.floor(Number(value) || 0));

/** Entry `index` of a flag array (or of the {0: …} object a form posts). */
function entry(list, index) {
  return (list && (typeof list === "object")) ? list[index] : undefined;
}

/** The stored data of an effect: a document's source, or the plain data itself. */
function sourceOf(effect) {
  return effect?._source ?? effect ?? {};
}

/**
 * The set a user-picked row offers, as tokens. A row saved with the pre-1.3.0
 * placeholder carries no set and means "any attribute".
 * @param {object} flags   The effect's flags.openlegend.
 * @param {string} key     The row's stored key.
 * @param {number} index   The row's index in system.changes.
 * @returns {string[]}     Empty when the row has a fixed subject.
 */
export function promptTokensAt(flags, key, index) {
  if ( !EFFECTS.isPromptKey(key) ) return [];
  const tokens = EFFECTS.normalizePromptTokens(entry(flags?.changePrompts, index));
  if ( !tokens.length && (key === EFFECTS.LEGACY_PROMPT_ATTR_KEY) ) return ["group:attributes"];
  return tokens;
}

/**
 * The feat an effect sits on, when it is an effect document of a feat item.
 * @param {ActiveEffect|object} effect
 * @returns {Item|null}
 */
export function featOf(effect) {
  const parent = effect?.parent;
  return ((parent?.documentName === "Item") && (parent.type === "feat")) ? parent : null;
}

/**
 * The level an effect is at for unlocking its rows: its stack count when it is a
 * stacking condition, otherwise its power level. On a feat the level is the
 * feat's tier (Tier 2 unlocks the Level 2 rows); the effect's Starting Level
 * still counts when it is higher.
 * @param {ActiveEffect|object} effect
 * @returns {number}
 */
export function effectLevel(effect) {
  const flags = sourceOf(effect).flags?.openlegend ?? {};
  if ( flags.stacking ) return int(flags.stackLevel);
  const start = int(flags.powerLevel);
  const feat = featOf(effect);
  return feat ? Math.max(start, int(feat.system?.purchasedTier)) : start;
}

/**
 * Every row of an effect whose subject the user picks.
 * @param {ActiveEffect|object} effect
 * @returns {Array<{index: number, tokens: string[], options: string[], signature: string,
 *   level: number, choice: string}>}  `choice` is "" until a subject the set offers is picked.
 */
export function promptRows(effect) {
  const source = sourceOf(effect);
  const flags = source.flags?.openlegend ?? {};
  const rows = [];
  (source.system?.changes ?? []).forEach((change, index) => {
    if ( !EFFECTS.isPromptKey(change?.key) ) return;
    const tokens = promptTokensAt(flags, change.key, index);
    const options = EFFECTS.expandPromptTokens(tokens);
    const stored = String(entry(flags.changeChoices, index) ?? "");
    rows.push({
      index,
      tokens,
      options,
      signature: [...options].sort().join("|"),
      level: int(entry(flags.changeLevels, index)),
      choice: options.includes(stored) ? stored : ""
    });
  });
  return rows;
}

/**
 * What an effect still needs from the user.
 *
 * One request per distinct set among the rows the effect's level has reached and
 * that have no answer yet: rows offering the same set are asked about together,
 * whatever their level, and a row with another set waits until its own level is
 * reached. Rows that need no question are returned as `fills`: a set already
 * answered on another row, or a set with a single subject.
 * @param {ActiveEffect|object} effect
 * @param {object} [options]
 * @param {boolean} [options.includeAnswered]  Also ask again about the sets already
 *   answered at the current level (each request then carries its `current` pick).
 * @returns {{requests: Array<{signature: string, tokens: string[], options: string[],
 *   level: number, current: string, rows: number[]}>, fills: Record<number, string>}}
 */
export function pendingPrompts(effect, { includeAnswered = false } = {}) {
  const rows = promptRows(effect).filter(r => r.options.length);
  const level = effectLevel(effect);

  const answered = new Map();
  for ( const row of rows ) if ( row.choice && !answered.has(row.signature) ) answered.set(row.signature, row.choice);

  const requests = new Map();
  const fills = {};
  for ( const row of rows ) {
    const known = answered.get(row.signature) ?? "";
    if ( !row.choice ) {
      if ( known ) fills[row.index] = known;
      else if ( row.options.length === 1 ) fills[row.index] = row.options[0];
    }
    // A set with one subject is never a question; one already answered only when asked again.
    if ( row.options.length === 1 ) continue;
    if ( known && !includeAnswered ) continue;
    const existing = requests.get(row.signature);
    if ( existing ) { existing.rows.push(row.index); existing.level = Math.min(existing.level, row.level); }
    else requests.set(row.signature, {
      signature: row.signature, tokens: row.tokens, options: row.options,
      level: row.level, current: known, rows: [row.index]
    });
  }
  // Only the sets some row has unlocked; their higher rows ride along.
  const due = [...requests.values()].filter(r => r.level <= level);
  due.sort((a, b) => (a.level - b.level) || (a.rows[0] - b.rows[0]));
  return { requests: due, fills };
}

/**
 * The effect's flags.openlegend.changeChoices once `answers` are in: every row
 * offering an answered set takes the answer, `fills` are applied, and anything
 * that is not a subject its row offers is cleared.
 * @param {ActiveEffect|object} effect
 * @param {Record<string, string>} [answers]  Subject id per request signature.
 * @param {Record<number, string>} [fills]    From pendingPrompts.
 * @returns {string[]}  One entry per change row ("" for fixed-subject rows).
 */
export function choicesWith(effect, answers = {}, fills = {}) {
  const out = (sourceOf(effect).system?.changes ?? []).map(() => "");
  for ( const row of promptRows(effect) ) {
    const answer = answers[row.signature];
    if ( answer && row.options.includes(answer) ) out[row.index] = answer;
    else if ( !row.choice && fills[row.index] && row.options.includes(fills[row.index]) ) out[row.index] = fills[row.index];
    else out[row.index] = row.choice;
  }
  return out;
}

/* -------------------------------------------- */
/*  Data saved before 1.3.0                      */
/* -------------------------------------------- */

/**
 * Bring one effect's stored data from the pre-1.3.0 "pick an attribute" shape
 * (Bolster) to user-picked rows. Returns the fields to write, or null when the
 * effect needs nothing.
 *
 * Two shapes exist. A TEMPLATE (on a boon item) still has the old placeholder
 * key on its rows. An APPLIED effect had those rows rewritten to "attr.<picked>"
 * when the boon was granted, keeping only the `promptSubject` marker; its rows
 * become user-picked rows already answered with that attribute, so it reads and
 * behaves as one applied today. The old dialog stored its Cancel button as a
 * pick too ("attr.cancel", a subject that does not exist): such rows become
 * user-picked rows still to be answered. An applied effect whose attribute rows
 * do not agree on one key is left as it is, marker cleared.
 * @param {object} data  Effect data: {system: {changes}, flags: {openlegend}}.
 * @returns {{changes: object[], changePrompts: string[][], changeChoices: string[]}|null}
 */
export function migratePromptEffect(data) {
  const flags = data?.flags?.openlegend ?? {};
  const changes = data?.system?.changes ?? [];
  const legacyRows = changes.some(c => c?.key === EFFECTS.LEGACY_PROMPT_ATTR_KEY);
  const marked = flags.promptSubject === "attribute";
  if ( !legacyRows && !marked ) return null;

  const prompts = changes.map((c, i) => promptTokensAt(flags, c?.key, i));
  const choices = choicesWith(data);
  const next = changes.map(c => ({ ...c }));

  if ( legacyRows ) {
    next.forEach((c, i) => {
      if ( c.key !== EFFECTS.LEGACY_PROMPT_ATTR_KEY ) return;
      c.key = EFFECTS.PROMPT_SUBJECT_KEY;
      prompts[i] = ["group:attributes"];
    });
  } else if ( !changes.some(c => EFFECTS.isPromptKey(c?.key)) ) {
    const written = new Set(changes.map(c => String(c?.key ?? "")).filter(k => k.startsWith("attr.")));
    if ( written.size === 1 ) {
      const [key] = written;
      const choice = EFFECTS.effectSubjects[key]?.attr ? key : "";
      next.forEach((c, i) => {
        if ( c.key !== key ) return;
        c.key = EFFECTS.PROMPT_SUBJECT_KEY;
        prompts[i] = ["group:attributes"];
        choices[i] = choice;
      });
    }
  }
  return { changes: next, changePrompts: prompts, changeChoices: choices };
}

/* -------------------------------------------- */
/*  Conditions chosen when applied               */
/* -------------------------------------------- */

/**
 * The conditions of an effect whose value is "Chosen when applied"
 * (EFFECTS.CONDITION_ASK), one per condition type: every row of the effect with
 * a condition of that type shares the pick (flags.openlegend.conditionChoices
 * [type]). Only the rows the effect's level has reached ask; a type whose rows
 * are all above it waits, like a user-picked subject.
 * @param {ActiveEffect|object} effect
 * @param {object} [options]
 * @param {boolean} [options.includeAnswered]  Also return the types already picked
 *   (each with its `current` pick), so a pick can be changed.
 * @returns {Array<{type: string, level: number, current: string, rows: number[]}>}
 */
export function conditionPrompts(effect, { includeAnswered = false } = {}) {
  const source = sourceOf(effect);
  const flags = source.flags?.openlegend ?? {};
  const level = effectLevel(effect);
  const byType = new Map();
  (source.system?.changes ?? []).forEach((change, index) => {
    const conds = EFFECTS.normalizeConditions(entry(flags.changeConditions, index));
    for ( const cond of conds ) {
      if ( cond.value !== EFFECTS.CONDITION_ASK ) continue;
      const rowLevel = int(entry(flags.changeLevels, index));
      const existing = byType.get(cond.type);
      if ( existing ) {
        if ( !existing.rows.includes(index) ) existing.rows.push(index);
        existing.level = Math.min(existing.level, rowLevel);
      } else {
        byType.set(cond.type, {
          type: cond.type, level: rowLevel, rows: [index],
          current: String(flags.conditionChoices?.[cond.type] ?? "")
        });
      }
    }
  });
  return [...byType.values()]
    .filter(r => (r.level <= level) && (includeAnswered || !r.current))
    .sort((a, b) => (a.level - b.level) || (a.rows[0] - b.rows[0]));
}

/**
 * The effect's flags.openlegend.conditionChoices once `answers` are in: the picks
 * already stored, with the new ones laid over them. Types no condition of the
 * effect asks about any more are dropped.
 * @param {ActiveEffect|object} effect
 * @param {Record<string, string>} [answers]  Pick per condition type.
 * @returns {Record<string, string>}
 */
export function conditionChoicesWith(effect, answers = {}) {
  const source = sourceOf(effect);
  const flags = source.flags?.openlegend ?? {};
  const asked = new Set();
  (source.system?.changes ?? []).forEach((_c, index) => {
    for ( const cond of EFFECTS.normalizeConditions(entry(flags.changeConditions, index)) ) {
      if ( cond.value === EFFECTS.CONDITION_ASK ) asked.add(cond.type);
    }
  });
  const out = {};
  for ( const type of asked ) {
    const value = String(answers[type] ?? flags.conditionChoices?.[type] ?? "");
    if ( value ) out[type] = value;
  }
  return out;
}
