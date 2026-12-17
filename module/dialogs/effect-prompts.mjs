/**
 * Asking the user for the subject of an effect's "Ask the user…" change rows.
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
import { pendingPrompts, choicesWith, promptRows } from "../helpers/effect-prompts.mjs";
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
 * The dialog: one searchable picker per request.
 * @param {object} config
 * @param {string} config.name          The effect (or its bane / boon), for the title.
 * @param {string} [config.actorName]   Who it is on.
 * @param {Array<object>} config.requests  From pendingPrompts, each optionally with
 *   `effects` (string[], what its rows do).
 * @returns {Promise<string[]|null>}  The subject id picked per request, or null when dismissed.
 */
export async function promptEffectSubjects({ name, actorName = "", requests }) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const fields = requests.map((request, i) => {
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
  const nouns = requests.map(r => cfg.promptSetNoun(r.tokens));
  const what = (requests.length === 1) ? nouns[0] : "Subjects";
  const on = actorName ? ` on <strong>${escape(actorName)}</strong>` : "";

  const picked = await OpenLegendDialog.wait({
    window: { title: `${name} — Choose ${what}` },
    classes: ["openlegend", "ol-effect-prompt"],
    position: { width: 420 },
    content: `<p class="ol-effect-prompt-intro">Choose what <strong>${escape(name)}</strong> affects${on}.</p>${fields}`,
    rejectClose: false,
    render: (event, dialog) => {
      const selects = [...dialog.element.querySelectorAll(".ol-effect-prompt-field select")];
      selects.forEach(select => searchableSelect(select));
    },
    buttons: [
      { action: "ok", label: "Choose", icon: "fas fa-check", default: true,
        callback: (event, button) => requests.map((r, i) => button.form.elements[`prompt${i}`]?.value ?? "") },
      { action: "cancel", label: "Cancel", icon: "fas fa-times", callback: () => null }
    ]
  });
  if ( !Array.isArray(picked) ) return null;
  return picked.every((id, i) => requests[i].options.includes(id)) ? picked : null;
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
  if ( open.length ) {
    const picked = await promptEffectSubjects({ name, actorName: actor?.name ?? "", requests: open });
    if ( !picked ) return null;
    open.forEach((request, i) => { answers[request.signature] = picked[i]; });
  }

  list.forEach((data, i) => {
    if ( !promptRows(data).length ) return;
    data.flags = { ...(data.flags ?? {}) };
    data.flags.openlegend = {
      ...(data.flags.openlegend ?? {}),
      changeChoices: choicesWith(data, answers, pending[i].fills)
    };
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
  return requests.length > 0;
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
  const answers = {};
  if ( requests.length ) {
    const fl = effect.flags?.openlegend ?? {};
    const picked = await promptEffectSubjects({
      name: fl.fromBane ?? fl.fromBoon ?? effect.name,
      actorName: actorOf(effect)?.name ?? "",
      requests: requests.map(request => ({ ...request, effects: requestEffects(effect, request) }))
    });
    if ( picked ) requests.forEach((request, i) => { answers[request.signature] = picked[i]; });
  }
  if ( !Object.keys(answers).length && !Object.keys(fills).length ) return false;
  // The effect may have changed, or gone, while the dialog was open.
  const live = await fromUuid(effect.uuid).catch(() => null);
  if ( !live ) return false;
  const next = choicesWith(live, answers, pendingPrompts(live).fills);
  const current = live.flags?.openlegend?.changeChoices ?? [];
  if ( (next.length === current.length) && next.every((c, i) => c === current[i]) ) return false;
  await live.update({ "flags.openlegend.changeChoices": next });
  return true;
}

/* -------------------------------------------- */

/** Effect fields whose change can leave a user-picked row waiting for an answer. */
const WATCHED = [
  "flags.openlegend.powerLevel", "flags.openlegend.stackLevel", "flags.openlegend.stacking",
  "flags.openlegend.changePrompts", "flags.openlegend.changeChoices", "flags.openlegend.changeLevels",
  "system.changes", "disabled", "transfer"
];

/** One dialog at a time, and never two for the same effect. */
let chain = Promise.resolve();
const waiting = new Set();

function queuePrompt(effect) {
  if ( !effect || effect.disabled || !effect.isOwner || !effectActsOnActor(effect) ) return;
  const { requests, fills } = pendingPrompts(effect);
  if ( !requests.length && !Object.keys(fills).length ) return;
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
