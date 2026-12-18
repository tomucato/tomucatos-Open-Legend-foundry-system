/**
 * Asking the user for the subject of an effect's "Ask the user…" change rows,
 * and for the value of its conditions that are "Chosen when applied".
 *
 * Three entry points, all ending in the same dialog:
 *   - resolveEffectDataPrompts  before a bane / boon / effect item is applied, on
 *                               the creation data, so cancelling applies nothing;
 *   - resolveEffectPrompts      on an effect already on a character: when a level
 *                               it reached unlocks a row with a set of its own,
 *                               or to change an earlier pick;
 *   - registerEffectPromptHooks wires the second one to effect creation / updates,
 *                               so every way of raising a level (the effects panel,
 *                               the sheet, the config, a macro) ends up asking.
 *
 * What there is to ask is worked out in helpers/effect-prompts.mjs.
 */
import { pendingPrompts, choicesWith, promptRows, conditionPrompts, conditionChoicesWith } from "../helpers/effect-prompts.mjs";
import { conditionRefLists } from "../helpers/effect-conditions.mjs";
import { searchableSelect } from "../helpers/searchable-select.mjs";
import { OpenLegendDialog } from "../helpers/dialog.mjs";

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");

/** The stored data of an effect: a document's source, or the plain data itself. */
const sourceOf = effect => effect?._source ?? effect ?? {};

/**
 * What a request's rows will do once its subject is picked, e.g.
 * "Advantage 1 from PL 3 · Advantage 2 from PL 6".
 * @param {ActiveEffect|object} effect
 * @param {{rows: number[], options: string[]}} request
 * @returns {string[]}
 */
function requestEffects(effect, request) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const source = sourceOf(effect);
  const flags = source.flags?.openlegend ?? {};
  const unit = flags.stacking ? "level" : "PL";
  return request.rows.map(index => {
    const change = source.system?.changes?.[index] ?? {};
    // Described against a subject the set offers, for the right wording of the detail.
    const { detail } = cfg.describeChange({
      ...change, key: request.options[0], modifierType: flags.changeModes?.[index]
    });
    const level = Math.max(0, Math.floor(Number(flags.changeLevels?.[index]) || 0));
    return level ? `${detail} from ${unit} ${level}` : detail;
  });
}

/** The <option>s of one request, under their group headings when it spans several. */
export function optionsHtml(request) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const selected = request.current || request.options[0];
  const option = id => `<option value="${escape(id)}"${id === selected ? " selected" : ""}>${escape(cfg.effectSubjects[id]?.label ?? id)}</option>`;
  const groups = (cfg.effectChangeKeys ?? [])
    .map(g => ({ label: g.group, ids: request.options.filter(id => id in g.keys) }))
    .filter(g => g.ids.length);
  if ( groups.length < 2 ) return request.options.map(option).join("");
  return groups.map(g => `<optgroup label="${escape(g.label)}">${g.ids.map(option).join("")}</optgroup>`).join("");
}

/**
 * What the rows of a "Chosen when applied" condition do, e.g. "All Defenses —
 * Penalty 3".
 * @param {ActiveEffect|object} effect
 * @param {{rows: number[]}} request
 * @returns {string[]}
 */
function conditionEffects(effect, request) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const source = sourceOf(effect);
  const flags = source.flags?.openlegend ?? {};
  const unit = flags.stacking ? "level" : "PL";
  return request.rows.map(index => {
    const change = source.system?.changes?.[index] ?? {};
    const picked = cfg.isPromptKey?.(change.key) ? (flags.changeChoices?.[index] || "") : change.key;
    const { subject, detail } = cfg.describeChange({ ...change, key: picked || change.key, modifierType: flags.changeModes?.[index] });
    const level = Math.max(0, Math.floor(Number(flags.changeLevels?.[index]) || 0));
    const text = subject ? `${subject} — ${detail}` : detail;
    return level ? `${text} from ${unit} ${level}` : text;
  });
}

/** The banes, boons, feats… a condition can name, read once per dialog. */
let refListsCache = null;

/**
 * What a "Chosen when applied" condition can be set to: its fixed entries
 * ("Any energy type", the damage types, the defenses…) and the banes, boons,
 * feats, perks and flaws of the compendiums and the world.
 * @param {string} type  A condition type.
 * @returns {Promise<Array<{value: string, label: string, img?: string}>>}
 */
async function conditionOptions(type) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const meta = cfg.effectConditions?.[type];
  if ( !meta?.ref ) return [];
  const fixed = Object.entries(cfg.conditionFixedRefOptions?.(meta.ref) ?? {}).map(([value, label]) => ({ value, label }));
  let read = [];
  if ( ["bane", "boon", "feat", "perk", "flaw"].includes(meta.ref) ) {
    refListsCache ??= conditionRefLists().finally(() => setTimeout(() => { refListsCache = null; }, 30000));
    read = (await refListsCache)[meta.ref] ?? [];
  }
  return [...fixed, ...read];
}

/**
 * The condition requests of an effect (or effect data), ready for the dialog.
 * @param {ActiveEffect|object} effect
 * @param {object} [options]  As for conditionPrompts.
 * @returns {Promise<Array<object>>}
 */
async function conditionRequests(effect, options = {}) {
  const out = [];
  for ( const request of conditionPrompts(effect, options) ) {
    const choices = await conditionOptions(request.type);
    if ( !choices.length ) continue;
    out.push({ ...request, choices, effects: conditionEffects(effect, request) });
  }
  return out;
}

/**
 * The dialog: one searchable picker per request.
 * @param {object} config
 * @param {string} config.name          The effect (or its bane / boon), for the title.
 * @param {string} [config.actorName]   Who it is on.
 * @param {Array<object>} config.requests  From pendingPrompts, each optionally with
 *   `effects` (string[], what its rows do).
 * @returns {Promise<string[]|null>}  The subject id picked per request, or null when dismissed.
 */
export async function promptEffectSubjects({ name, actorName = "", requests = [], conditions = [] }) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const subjectFields = requests.map((request, i) => {
    const hint = request.effects?.length ? `<p class="hint">${escape(request.effects.join(" · "))}</p>` : "";
    return `
      <div class="form-group ol-effect-prompt-field">
        <label for="ol-effect-prompt-${i}">${escape(cfg.promptSetNoun(request.tokens))}</label>
        <div class="form-fields">
          <select id="ol-effect-prompt-${i}" name="prompt${i}">${optionsHtml(request)}</select>
        </div>
        ${hint}
      </div>`;
  }).join("");
  // A condition "Chosen when applied": its value, e.g. the attack's damage type.
  const conditionFields = conditions.map((request, i) => {
    const meta = cfg.effectConditions?.[request.type] ?? {};
    const hint = request.effects?.length ? `<p class="hint">Limits: ${escape(request.effects.join(" · "))}</p>` : "";
    const selected = request.current || "";
    const options = [`<option value=""${selected ? "" : " selected"}></option>`, ...request.choices.map(o =>
      `<option value="${escape(o.value)}"${o.value === selected ? " selected" : ""}${o.img ? ` data-img="${escape(o.img)}"` : ""}>${escape(o.label)}</option>`)];
    return `
      <div class="form-group ol-effect-prompt-field">
        <label for="ol-effect-cond-${i}">${escape(meta.label ?? request.type)}</label>
        <div class="form-fields">
          <select id="ol-effect-cond-${i}" name="cond${i}">${options.join("")}</select>
        </div>
        ${hint}
      </div>`;
  }).join("");
  const fields = subjectFields + conditionFields;
  const nouns = [
    ...requests.map(r => cfg.promptSetNoun(r.tokens)),
    ...conditions.map(r => cfg.effectConditions?.[r.type]?.label ?? r.type)
  ];
  const what = (nouns.length === 1) ? nouns[0] : (conditions.length ? "Choices" : "Subjects");
  const on = actorName ? ` on <strong>${escape(actorName)}</strong>` : "";
  const intro = conditions.length
    ? `Choose for <strong>${escape(name)}</strong>${on}.`
    : `Choose what <strong>${escape(name)}</strong> affects${on}.`;

  const picked = await OpenLegendDialog.wait({
    window: { title: `${name} — Choose ${what}` },
    classes: ["openlegend", "ol-effect-prompt"],
    position: { width: 420 },
    content: `<p class="ol-effect-prompt-intro">${intro}</p>${fields}`,
    rejectClose: false,
    render: (event, dialog) => {
      const selects = [...dialog.element.querySelectorAll(".ol-effect-prompt-field select")];
      selects.forEach(select => searchableSelect(select, { allowEmpty: select.name.startsWith("cond") }));
    },
    buttons: [
      { action: "ok", label: "Choose", icon: "fas fa-check", default: true,
        callback: (event, button) => ({
          subjects: requests.map((r, i) => button.form.elements[`prompt${i}`]?.value ?? ""),
          conditions: conditions.map((r, i) => button.form.elements[`cond${i}`]?.value ?? "")
        }) },
      { action: "cancel", label: "Cancel", icon: "fas fa-times", callback: () => null }
    ]
  });
  if ( !picked || !Array.isArray(picked.subjects) ) return null;
  if ( !picked.subjects.every((id, i) => requests[i].options.includes(id)) ) return null;
  // A condition left empty stays to be chosen (its rows wait for it).
  const conditionAnswers = {};
  conditions.forEach((request, i) => {
    const value = picked.conditions[i];
    if ( value && request.choices.some(o => o.value === value) ) conditionAnswers[request.type] = value;
  });
  return { subjects: picked.subjects, conditions: conditionAnswers };
}

/* -------------------------------------------- */

/**
 * What a list of effect CREATION DATA has to ask at the level it is being applied
 * at: one request per distinct set, effects in the list offering the same set
 * sharing it. Each carries `effects`, what its rows will do once answered.
 * @param {object[]} list   Effect creation data.
 * @returns {Array<object>} Requests, as from pendingPrompts, each with `effects` (string[]).
 */
export function effectDataRequests(list) {
  const merged = new Map();
  list.forEach(data => pendingPrompts(data).requests.forEach(request => {
    const effects = requestEffects(data, request);
    const existing = merged.get(request.signature);
    if ( existing ) existing.effects.push(...effects);
    else merged.set(request.signature, { ...request, effects });
  }));
  return [...merged.values()];
}

/**
 * Ask for every subject a list of effect CREATION DATA needs at the level it is
 * being applied at, and write the answers into the data (flags.openlegend
 * .changeChoices). Effects in the list offering the same set share one question.
 * Call it before anything is created, so a dismissed dialog applies nothing.
 * @param {object[]} list       Effect creation data, mutated in place.
 * @param {object} [context]
 * @param {string} [context.name]   The bane / boon / item being applied.
 * @param {Actor}  [context.actor]  Who it is being applied to.
 * @param {Record<string, string>} [context.answers]  Subjects already picked, per
 *   request signature (a dialog that asked for them itself, see
 *   dialogs/apply-invocation.mjs): those sets are not asked about again.
 * @returns {Promise<string[]|null>}  The labels of what was picked (empty when there
 *   was nothing to ask), or null when the dialog was dismissed.
 */
export async function resolveEffectDataPrompts(list, { name = "Effect", actor = null, answers: given = null } = {}) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const pending = list.map(data => pendingPrompts(data));
  const requests = effectDataRequests(list);

  const answers = {};
  for ( const request of requests ) {
    const answer = given?.[request.signature];
    if ( answer && request.options.includes(answer) ) answers[request.signature] = answer;
  }
  const open = requests.filter(request => !(request.signature in answers));
  // Conditions "Chosen when applied", one question per condition type across the list.
  const conditions = [];
  for ( const data of list ) {
    for ( const request of await conditionRequests(data) ) {
      const existing = conditions.find(r => r.type === request.type);
      if ( existing ) existing.effects.push(...request.effects);
      else conditions.push(request);
    }
  }
  let conditionAnswers = {};
  if ( open.length || conditions.length ) {
    const picked = await promptEffectSubjects({ name, actorName: actor?.name ?? "", requests: open, conditions });
    if ( !picked ) return null;
    open.forEach((request, i) => { answers[request.signature] = picked.subjects[i]; });
    conditionAnswers = picked.conditions;
  }

  list.forEach((data, i) => {
    const subjects = promptRows(data).length > 0;
    const conds = Object.keys(conditionChoicesWith(data, conditionAnswers)).length > 0;
    if ( !subjects && !conds ) return;
    data.flags = { ...(data.flags ?? {}) };
    data.flags.openlegend = { ...(data.flags.openlegend ?? {}) };
    if ( subjects ) data.flags.openlegend.changeChoices = choicesWith(data, answers, pending[i].fills);
    if ( conds ) data.flags.openlegend.conditionChoices = conditionChoicesWith(data, conditionAnswers);
  });
  return requests.map(request => cfg.effectSubjects[answers[request.signature]]?.label ?? answers[request.signature]);
}

/* -------------------------------------------- */

/** The actor an effect acts on: its parent, or the owner of the item it transfers from. */
function actorOf(effect) {
  const parent = effect?.parent;
  if ( parent?.documentName === "Actor" ) return parent;
  if ( (parent?.documentName === "Item") && (parent.parent?.documentName === "Actor") ) return parent.parent;
  return null;
}

/**
 * Whether an effect is one that acts on a character (rather than a template
 * waiting on an item to be applied): directly on an actor, or transferred from an
 * item the actor owns. Bane / boon / effect items are templates even when owned
 * (their effects are cloned onto the actor when applied), and so is anything in a
 * compendium.
 * @param {ActiveEffect} effect
 * @returns {boolean}
 */
export function effectActsOnActor(effect) {
  if ( !effect || effect.pack ) return false;
  const parent = effect.parent;
  if ( parent?.documentName === "Actor" ) return true;
  if ( (parent?.documentName !== "Item") || (parent.parent?.documentName !== "Actor") ) return false;
  return !!effect.transfer && !["bane", "boon", "effect"].includes(parent.type);
}

/** Whether an effect has any user-picked row its level has reached (answered or not). */
export function hasReachedPrompts(effect) {
  const { requests } = pendingPrompts(effect, { includeAnswered: true });
  return (requests.length > 0) || (conditionPrompts(effect, { includeAnswered: true }).length > 0);
}

/**
 * Ask for the subjects an effect on a character still needs at its current
 * level, and store the answers on it.
 * @param {ActiveEffect} effect
 * @param {object} [options]
 * @param {boolean} [options.rechoose]  Ask about the answered sets too, so a pick can be changed.
 * @returns {Promise<boolean>}  Whether anything was stored.
 */
export async function resolveEffectPrompts(effect, { rechoose = false } = {}) {
  if ( !effect?.isOwner || !effectActsOnActor(effect) ) return false;
  const { requests, fills } = pendingPrompts(effect, { includeAnswered: rechoose });
  const conditions = await conditionRequests(effect, { includeAnswered: rechoose });
  const answers = {};
  let conditionAnswers = {};
  if ( requests.length || conditions.length ) {
    const fl = effect.flags?.openlegend ?? {};
    const picked = await promptEffectSubjects({
      name: fl.fromBane ?? fl.fromBoon ?? effectOwnerName(effect),
      actorName: actorOf(effect)?.name ?? "",
      requests: requests.map(request => ({ ...request, effects: requestEffects(effect, request) })),
      conditions
    });
    if ( picked ) {
      requests.forEach((request, i) => { answers[request.signature] = picked.subjects[i]; });
      conditionAnswers = picked.conditions;
    }
  }
  if ( !Object.keys(answers).length && !Object.keys(fills).length && !Object.keys(conditionAnswers).length ) return false;
  // The effect may have changed, or gone, while the dialog was open.
  const live = await fromUuid(effect.uuid).catch(() => null);
  if ( !live ) return false;
  const update = {};
  const next = choicesWith(live, answers, pendingPrompts(live).fills);
  const current = live.flags?.openlegend?.changeChoices ?? [];
  if ( !((next.length === current.length) && next.every((c, i) => c === current[i])) ) {
    update["flags.openlegend.changeChoices"] = next;
  }
  const nextConds = conditionChoicesWith(live, conditionAnswers);
  const condsChanged = !foundry.utils.objectsEqual(nextConds, live.flags?.openlegend?.conditionChoices ?? {});
  if ( !Object.keys(update).length && !condsChanged ) return false;
  // Replaced whole, so picks no condition asks for any more are cleared.
  if ( condsChanged ) await live.update({ "flags.openlegend.-=conditionChoices": null });
  if ( condsChanged ) update["flags.openlegend.conditionChoices"] = nextConds;
  await live.update(update);
  await nameFeatAfterPicks(live);
  return true;
}

/**
 * The name to show for an effect in the dialog: the feat (or other item) it sits
 * on when there is one, else the effect's own.
 * @param {ActiveEffect} effect
 * @returns {string}
 */
function effectOwnerName(effect) {
  const parent = effect?.parent;
  return (parent?.documentName === "Item") ? (parent.system?.baseName || parent.name) : effect.name;
}

/**
 * A feat whose effect has conditions "Chosen when applied" and no choice of its
 * own takes the picks in its name ("Vulnerability — Fire"), so two copies taken
 * for different picks read apart on the sheet.
 * @param {ActiveEffect} effect
 */
async function nameFeatAfterPicks(effect) {
  const feat = effect?.parent;
  if ( (feat?.documentName !== "Item") || (feat.type !== "feat") || !feat.isOwner ) return;
  if ( feat.system?.choice?.value ) return;
  const cfg = CONFIG.OPENLEGEND ?? {};
  const picks = Object.entries(effect.flags?.openlegend?.conditionChoices ?? {})
    .map(([type, value]) => cfg.conditionValueLabel?.({ type, op: "", value }) || value)
    .filter(Boolean);
  const base = feat.system?.baseName || feat.name.split(" — ")[0];
  const name = picks.length ? `${base} — ${picks.join(", ")}` : base;
  if ( name !== feat.name ) await feat.update({ name });
}

/* -------------------------------------------- */

/** Effect fields whose change can leave a user-picked row waiting for an answer. */
const WATCHED = [
  "flags.openlegend.powerLevel", "flags.openlegend.stackLevel", "flags.openlegend.stacking",
  "flags.openlegend.changePrompts", "flags.openlegend.changeChoices", "flags.openlegend.changeLevels",
  "flags.openlegend.changeConditions", "system.changes", "disabled", "transfer"
];

/** One dialog at a time, and never two for the same effect. */
let chain = Promise.resolve();
const waiting = new Set();

function queuePrompt(effect) {
  if ( !effect || effect.disabled || !effect.isOwner || !effectActsOnActor(effect) ) return;
  const { requests, fills } = pendingPrompts(effect);
  if ( !requests.length && !Object.keys(fills).length && !conditionPrompts(effect).length ) return;
  const uuid = effect.uuid;
  if ( waiting.has(uuid) ) return;
  waiting.add(uuid);
  chain = chain
    .then(() => resolveEffectPrompts(effect))
    .catch(err => console.error("OpenLegend | Could not ask for an effect's subject:", err))
    .finally(() => waiting.delete(uuid));
}

/**
 * Ask the user who made the change whenever an effect on a character is left
 * with a user-picked row to answer: it was created without going through one of
 * the apply paths (which ask first), its level rose to a row with a set of its
 * own, or its rows were edited. An item gained with such an effect asks too.
 */
export function registerEffectPromptHooks() {
  Hooks.on("createActiveEffect", (effect, options, userId) => {
    if ( userId === game.user?.id ) queuePrompt(effect);
  });
  Hooks.on("updateActiveEffect", (effect, changed, options, userId) => {
    // The world migration rewrites old effects without asking anyone anything.
    if ( (userId !== game.user?.id) || options?.openlegendMigration ) return;
    if ( WATCHED.some(path => foundry.utils.hasProperty(changed, path)) ) queuePrompt(effect);
  });
  Hooks.on("createItem", (item, options, userId) => {
    if ( (userId !== game.user?.id) || (item.parent?.documentName !== "Actor") ) return;
    for ( const effect of item.effects ) queuePrompt(effect);
  });
}
