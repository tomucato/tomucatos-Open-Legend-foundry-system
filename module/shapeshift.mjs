/**
 * Shapeshift (boon): the target borrows the shape of another creature until the
 * boon is removed.
 *
 * The shapes on offer are actors. Every user has ONE "shapeshift forms" Actors
 * folder, remembered on the User document (`flags.<system>.shapeshiftFolder`); the
 * NPC and character sheets filed in it are the forms that user can pick when
 * Shapeshift is granted. The folders work like the summoned-monsters ones (see
 * module/summons.mjs): the GM's client creates each user's once, and any user can
 * point their own setting at another Actors folder from the system settings.
 *
 * Granting the boon asks for the form (plus the power level and the invoker's
 * Alteration score, unless an action's roll already decided them) and puts ONE
 * Active Effect on the target. That effect carries everything borrowed, in
 * `flags.openlegend.shapeshift`:
 *
 *   attributes  The scores laid over the target's own: the form's Agility,
 *               Fortitude, Might and Perception; the extraordinary attributes at 0,
 *               or the form's from power level 7. `null` leaves a score alone.
 *   speed       The form's speed and the movement modes the power level grants.
 *   hpMax       The form's max HP when it is an NPC sheet (set by hand there);
 *               null for a character sheet, whose max HP is worked out from the
 *               attributes as always.
 *   token       The form's token image and settings (size, fit, anchor, scale,
 *               mirroring, opacity).
 *   items       Only when the grant asked for the form's ACTIONS too: copies of
 *               its action items and of the weapons those are linked to, each
 *               marked as borrowed (`flags.openlegend.shapeshift`).
 *
 * Nothing of the target's own data is overwritten: OpenLegendActor reads the
 * payload while it prepares its data, so the moment the effect is deleted (or
 * suspended) the attributes, speed and max HP are the target's own again. Two
 * things live outside the actor's prepared data and are handled here, from the
 * effect's create / update / delete hooks, whichever way the effect comes or goes:
 *
 *   - current HP: damage taken is carried across the change of max HP, as for an
 *     Alternate Form switch (Forms.carryDamage);
 *   - the token(s): each takes the form's look and remembers its own in
 *     `flags.openlegend.shapeshiftPrior`, to get it back afterwards;
 *   - the borrowed actions: the copies in `items` are added to the actor, and
 *     every item marked as borrowed is deleted when the Shapeshift ends.
 *
 * A QUICK FORM needs no sheet: the dialog's "Quick Form" section (open by itself
 * when the folders hold no form) takes a name and the scores of the shape, typed
 * in by hand. Such a shape gives the attributes only — `speed` and `hpMax` are
 * null and `items` empty, so the target keeps its own speed and its max HP
 * follows its sheet's own rule — and the payload is marked `quick` (see
 * {@link describeQuickForm}). Its `token` is null too, leaving the token alone,
 * unless a token image or token settings were chosen for it in the dialog.
 *
 * POLYMORPH (bane) is the same machinery turned on an enemy: the form is picked
 * in the same dialog and worn through the same payload (marked `kind:
 * "polymorph"`), on the bane's own effect, until the bane ends. Its rules differ
 * (see {@link polymorphPlan}): only Agility, Fortitude, Might and Perception
 * change, none drops by more than the power level allows, extraordinary
 * attributes are left alone, no climb / fly / swim speed is gained, and max HP
 * follows the new Fortitude rather than being the form's. A creature both
 * polymorphed and shapeshifted wears the Polymorph; the Shapeshift shows again
 * when the bane ends.
 *
 * A shapeshifted character can still change Alternate Form (module/forms.mjs).
 * The Shapeshift stays on: the token keeps the borrowed shape's look (the new
 * form's goes to the look the token remembers, for afterwards), and the payload
 * is worked out again against the new form's own scores and feats — its
 * Alteration and its own movement modes may differ — asking once more which
 * Alteration applies when both have one (see {@link refitShapeshift}).
 */
import { tokenLookOf, tokenLookChanges, normalizeTokenLook, damageStateOf, carryDamage, BORROWED_LOOK_FLAG, BORROWED_ITEM_FLAG, isBorrowedItem } from "./forms.mjs";
import { promptTokenLook } from "./dialogs/form-token-config.mjs";
import { searchableSelect } from "./helpers/searchable-select.mjs";
import { OpenLegendDialog } from "./helpers/dialog.mjs";

const SYSTEM_ID = "tomucatos-open-legend-rpg-system";

/** World setting: the id of the "Shapeshift Forms" parent folder (created once). */
const ROOT_SETTING = "shapeshiftRootFolder";

/** User flags: the chosen folder id, and whether the GM already made one for the user. */
const FOLDER_FLAG = "shapeshiftFolder";
const CREATED_FLAG = "shapeshiftFolderCreated";

/** Token flag: the look a token had before it took a borrowed shape. */
const PRIOR_FLAG = BORROWED_LOOK_FLAG;

/**
 * Actor flag: the stamp of the shape whose borrowed items (its actions) the actor
 * was given. They are handed out once per shape, so one the user then deletes or
 * edits is not put back.
 */
const ITEMS_FLAG = "shapeshiftItems";

/** The actor types whose sheets can be a shape to take. */
export const SHAPESHIFT_FORM_TYPES = ["npc", "character"];

/** What those types are called in the pickers. */
const FORM_TYPE_LABELS = { npc: "NPC", character: "Character" };

/** The attributes the target always takes from the new form. */
export const SHAPESHIFT_GAINED = ["agility", "fortitude", "might", "perception"];

/** The lowest and highest power level of the boon. */
const MIN_PL = 2;
const MAX_PL = 8;

/** Power level at which the new form's extraordinary attributes are gained. */
const EXTRAORDINARY_PL = 7;

/**
 * Polymorph (bane): its lowest and highest power level, and how far the new form
 * can lower each of the target's scores from a power level up.
 */
const POLYMORPH_MIN_PL = 5;
const POLYMORPH_MAX_PL = 9;
const POLYMORPH_CAPS = [
  { powerLevel: 5, cap: 2, size: "a creature of the same size" },
  { powerLevel: 6, cap: 3, size: "a creature between half and double its size" },
  { powerLevel: 8, cap: 5, size: "a creature between a quarter and four times its size, or an object of its size" },
  { powerLevel: 9, cap: 7, size: "a creature of any size, or an object of its size" }
];

/** The Polymorph tier a power level reaches (the highest one at or below it). */
function polymorphTier(powerLevel) {
  const pl = Math.min(POLYMORPH_MAX_PL, Math.max(POLYMORPH_MIN_PL, Math.floor(Number(powerLevel) || POLYMORPH_MIN_PL)));
  const tier = POLYMORPH_CAPS.filter(t => t.powerLevel <= pl).at(-1);
  return { ...tier, powerLevel: pl };
}

/** The actor types whose max HP is a number set by hand (or fixed by a table), not worked out. */
const SET_HP_TYPES = ["npc", "boss", "minion", "mount"];

/** The highest score an attribute can have. */
const MAX_SCORE = 10;

/** What a quick form is called when it is given no name. */
const QUICK_FORM_NAME = "Quick form";

/**
 * The special movement modes a form can have, the power level that grants each,
 * and how to tell whether a creature has one of its own (the Climbing / Swimming
 * / Flying feats). Below MASTERY_PL a mode that is new to the target is used at
 * half speed.
 */
const MOVEMENT_MODES = [
  { key: "climb", label: "Climb", powerLevel: 3, native: "hasClimbSpeed" },
  { key: "swim", label: "Swim", powerLevel: 3, native: "hasSwimSpeed" },
  { key: "fly", label: "Fly", powerLevel: 5, native: "hasFlySpeed" }
];
const MASTERY_PL = 5;

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");
const wholeNumber = value => Math.max(0, Math.floor(Number(value) || 0));

/** Register the (hidden) world setting behind the one-time parent folder. */
export function registerShapeshiftSettings() {
  game.settings.register(SYSTEM_ID, ROOT_SETTING, {
    scope: "world",
    config: false,
    type: String,
    default: ""
  });
}

/* -------------------------------------------- */
/*  Folders                                     */
/* -------------------------------------------- */

/**
 * A user's shapeshift forms folder, or null if none is set (or it was deleted).
 * @param {User} [user]
 * @returns {Folder|null}
 */
export function userShapeshiftFolder(user = game.user) {
  const folder = game.folders?.get(user?.getFlag(SYSTEM_ID, FOLDER_FLAG) ?? "");
  return (folder?.type === "Actor") ? folder : null;
}

/**
 * Give every user who never had one a shapeshift forms folder. Runs on the active
 * GM's client only (players can't create folders, and two GMs must not both
 * create them). Each user is handled once: the flag stays set even if the folder
 * is deleted or the user picks another one.
 * @returns {Promise<void>}
 */
export async function ensureShapeshiftFolders() {
  const activeGM = game.users.activeGM ?? game.users.find(u => u.isGM && u.active);
  if ( !game.user.isGM || (activeGM && (activeGM.id !== game.user.id)) ) return;
  const pending = game.users.filter(u => !u.getFlag(SYSTEM_ID, CREATED_FLAG));
  if ( !pending.length ) return;

  // The parent folder is itself created only once, ever.
  let rootId = game.settings.get(SYSTEM_ID, ROOT_SETTING);
  if ( !rootId ) {
    const root = await Folder.implementation.create({ name: "Shapeshift Forms", type: "Actor" });
    rootId = root?.id ?? "";
    if ( rootId ) await game.settings.set(SYSTEM_ID, ROOT_SETTING, rootId);
  }
  const parent = game.folders.get(rootId)?.id ?? null;

  for ( const user of pending ) {
    const folder = await Folder.implementation.create({
      name: user.name,
      type: "Actor",
      folder: parent,
      flags: { [SYSTEM_ID]: { shapeshiftOwner: user.id } }
    });
    if ( !folder ) continue;
    await user.update({ [`flags.${SYSTEM_ID}`]: { [FOLDER_FLAG]: folder.id, [CREATED_FLAG]: true } });
  }
}

/**
 * The folders whose forms `user` may pick for a Shapeshift involving `actors`
 * (the target and, when known, the invoker): a player only ever sees their own
 * folder; a GM sees the folder of each player who owns one of the actors (to
 * grant the boon for them), then their own.
 * @param {Array<Actor|null>} [actors]
 * @param {User} [user]
 * @returns {Folder[]}
 */
export function shapeshiftFoldersFor(actors = [], user = game.user) {
  if ( !user?.isGM ) return [userShapeshiftFolder(user)].filter(Boolean);
  const involved = actors.filter(Boolean);
  const owners = game.users.filter(u => !u.isGM && involved.some(a => a.testUserPermission?.(u, "OWNER")));
  return [...new Set([...owners.map(u => userShapeshiftFolder(u)), userShapeshiftFolder(user)].filter(Boolean))];
}

/** The NPC and character actors filed in a folder or any of its sub-folders. */
function formsIn(folder) {
  const ids = new Set([folder.id, ...folder.getSubfolders(true).map(f => f.id)]);
  return game.actors.filter(a => SHAPESHIFT_FORM_TYPES.includes(a.type) && ids.has(a.folder?.id));
}

/** One entry of a form picker. */
function formEntry(actor, folderName = "") {
  return {
    uuid: actor.uuid,
    name: actor.name,
    type: actor.type,
    typeLabel: FORM_TYPE_LABELS[actor.type] ?? actor.type,
    folder: folderName
  };
}

/**
 * The forms `user` may pick for a Shapeshift involving `actors`, sorted by name.
 * @param {Array<Actor|null>} [actors]
 * @param {User} [user]
 * @returns {Array<{uuid: string, name: string, type: string, typeLabel: string, folder: string}>}
 */
export function shapeshiftForms(actors = [], user = game.user) {
  const out = [];
  const seen = new Set();
  for ( const folder of shapeshiftFoldersFor(actors, user) ) {
    for ( const form of formsIn(folder) ) {
      if ( seen.has(form.uuid) ) continue;
      seen.add(form.uuid);
      out.push(formEntry(form, folder.name));
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/* -------------------------------------------- */
/*  Boon / action / effect lookups              */
/* -------------------------------------------- */

/** Whether a boon (or a boon's name) is Shapeshift. */
export function isShapeshiftBoon(boon) {
  const name = (typeof boon === "string") ? boon : boon?.name;
  return String(name ?? "").trim().toLowerCase() === "shapeshift";
}

/** Whether an action invokes the Shapeshift boon. */
export function isShapeshiftAction(sys = {}) {
  return (sys.actionCategory === "boon") && isShapeshiftBoon(sys.boonName);
}

/** Whether a bane (or a bane's name) is Polymorph. */
export function isPolymorphBane(bane) {
  const name = (typeof bane === "string") ? bane : bane?.name;
  return String(name ?? "").trim().toLowerCase() === "polymorph";
}

/** Whether an action invokes the Polymorph bane. */
export function isPolymorphAction(sys = {}) {
  return (sys.actionCategory === "bane") && isPolymorphBane(sys.baneName);
}

/** Whether a payload is a Polymorph's (a bane) rather than a Shapeshift's (a boon). */
function isPolymorph(payload) {
  return payload?.kind === "polymorph";
}

/**
 * The effect that has the actor in a borrowed shape: its own, enabled effect
 * carrying a shapeshift payload. A Polymorph (the bane) comes before a Shapeshift
 * (the boon) when the actor is under both. Reads stored data only, so it is safe
 * to call while the actor is still preparing its data.
 * @param {Actor} actor
 * @returns {ActiveEffect|null}
 */
export function shapeshiftEffect(actor) {
  let found = null;
  for ( const effect of (actor?.effects ?? []) ) {
    if ( effect.disabled ) continue;
    const payload = effect.flags?.openlegend?.shapeshift;
    if ( !payload || (typeof payload !== "object") ) continue;
    if ( isPolymorph(payload) ) return effect;
    found ??= effect;
  }
  return found;
}

/** The payload of {@link shapeshiftEffect}, or null. */
export function shapeshiftPayload(actor) {
  return shapeshiftEffect(actor)?.flags?.openlegend?.shapeshift ?? null;
}

/* -------------------------------------------- */
/*  What a form gives                           */
/* -------------------------------------------- */

/** An actor's own score in an attribute: the one entered on its sheet. */
function nativeScore(actor, key) {
  const source = actor?._source?.system?.attributes?.[key]?.value;
  return wholeNumber(source ?? actor?.system?.attributes?.[key]?.value);
}

/**
 * What a form actor has to offer: the scores on its sheet, its highest one, its
 * speeds, its max HP when that is set by hand, and how its token looks.
 * @param {Actor} form
 * @returns {object}
 */
export function describeForm(form) {
  const labels = CONFIG.OPENLEGEND?.attributeLabels ?? {};
  const attributes = {};
  let highest = { key: "", label: "", score: 0 };
  for ( const key of Object.keys(form.system?.attributes ?? {}) ) {
    const score = nativeScore(form, key);
    attributes[key] = score;
    if ( score > highest.score ) highest = { key, label: labels[key] ?? key, score };
  }
  const speed = form.system?.speed ?? {};
  const proto = form.prototypeToken;
  // A wildcard token image names a set of files, not one: use the portrait then.
  let src = String(proto?.texture?.src ?? "");
  if ( !src || proto?.randomImg || src.includes("*") ) src = form.img;
  const health = form.system?.health ?? {};
  return {
    uuid: form.uuid,
    name: form.name,
    type: form.type,
    attributes,
    highest,
    speed: {
      value: wholeNumber(speed.value),
      climb: wholeNumber(speed.climb),
      fly: wholeNumber(speed.fly),
      swim: wholeNumber(speed.swim)
    },
    // An NPC's max HP is a number its GM typed in; a character's is derived.
    hpMax: (form.type === "npc") ? wholeNumber(health.maxBase ?? health.max) : null,
    token: { src, ...tokenLookOf(proto) },
    // Its actions, by name, and how many weapons they are linked to.
    actions: borrowableItems(form).actions.map(a => a.name),
    actionWeapons: borrowableItems(form).weapons.length
  };
}

/** The extraordinary attributes, in book order. */
function extraordinaryKeys() {
  return CONFIG.OPENLEGEND?.categories?.extraordinary?.attributes ?? [];
}

/**
 * A quick form: a shape made of scores typed into the grant dialog instead of
 * read from a sheet. It is described like a sheet's form ({@link describeForm}),
 * but gives attributes only: no speed, max HP or actions (null / empty), all of
 * which stay the target's own. So does the token, unless the quick form was
 * given a look of its own.
 * @param {object} [quick]
 * @param {string} [quick.name]
 * @param {Record<string, number>} [quick.attributes]  Scores by attribute key: the
 *   four always gained and the extraordinary ones; a missing one is 0.
 * @param {object|null} [quick.token]  The look its token takes: an image (`src`,
 *   empty to keep the token's own) and token settings. Null leaves the token alone.
 * @returns {object}
 */
export function describeQuickForm({ name = "", attributes = {}, token = null } = {}) {
  const labels = CONFIG.OPENLEGEND?.attributeLabels ?? {};
  const scores = {};
  let highest = { key: "", label: "", score: 0 };
  for ( const key of [...SHAPESHIFT_GAINED, ...extraordinaryKeys()] ) {
    const score = Math.min(MAX_SCORE, wholeNumber(attributes?.[key]));
    scores[key] = score;
    if ( score > highest.score ) highest = { key, label: labels[key] ?? key, score };
  }
  return {
    uuid: "",
    name: String(name ?? "").trim() || QUICK_FORM_NAME,
    type: "quick",
    quick: true,
    attributes: scores,
    highest,
    speed: null,
    hpMax: null,
    token: (token && (typeof token === "object")) ? { src: String(token.src ?? ""), ...normalizeTokenLook(token) } : null,
    actions: [],
    actionWeapons: 0
  };
}

/**
 * What a target's token looks like when it wears no borrowed shape: its image and
 * its token settings. A token already dressed in a shape remembers its own look.
 * @param {Actor} target
 * @returns {{src: string} & object}
 */
function ownTokenLook(target) {
  const token = (target.isToken && target.token) ? target.token : target.prototypeToken;
  const prior = token?.flags?.openlegend?.[BORROWED_LOOK_FLAG];
  if ( prior ) return { ...normalizeTokenLook(prior), src: String(prior.src ?? "") };
  const stored = token?._source ?? token;
  let src = String(stored?.texture?.src ?? "");
  if ( !src || token?.randomImg || src.includes("*") ) src = target.img;
  return { ...tokenLookOf(stored), src };
}

/* -------------------------------------------- */
/*  Borrowed actions                            */
/* -------------------------------------------- */

/**
 * What a target can borrow from a form besides its stats: its action items, and
 * the weapons those are linked to (as their weapon, or as the item they invoke a
 * bane or boon from). An action reads its weapon's grip, properties and area when
 * it is rolled, so without the weapon it would roll as a bare attribute attack.
 * @param {Actor} form
 * @returns {{actions: Item[], weapons: Item[]}}
 */
function borrowableItems(form) {
  const actions = (form?.items ?? []).filter(i => i.type === "action");
  const weapons = new Map();
  for ( const action of actions ) {
    for ( const key of ["weaponId", "invokeFromItemId"] ) {
      const linked = form.items.get(action.system?.[key] ?? "");
      if ( linked?.type === "weapon" ) weapons.set(linked.id, linked);
    }
  }
  return { actions, weapons: [...weapons.values()] };
}

/**
 * Creation data for the copies of a form's actions (and their weapons) a target
 * borrows: each with an id of its own, the actions' weapon links pointing at the
 * copied weapons, and marked as borrowed so the sheet can say so, Alternate Forms
 * leave them alone, and the end of the Shapeshift finds them.
 * @param {Actor} form
 * @param {{stamp: string, formName: string, formUuid: string}} mark
 * @returns {object[]}
 */
function borrowedItemData(form, mark) {
  const { actions, weapons } = borrowableItems(form);
  const ids = new Map();
  const copy = item => {
    const data = item.toObject();
    data._id = foundry.utils.randomID();
    ids.set(item.id, data._id);
    data.flags ??= {};
    data.flags.openlegend = { ...(data.flags.openlegend ?? {}), [BORROWED_ITEM_FLAG]: { ...mark } };
    return data;
  };
  const out = weapons.map(copy);
  for ( const action of actions ) {
    const data = copy(action);
    for ( const key of ["weaponId", "invokeFromItemId"] ) {
      const linked = data.system?.[key];
      if ( linked && ids.has(linked) ) data.system[key] = ids.get(linked);
    }
    out.push(data);
  }
  return out;
}

/** The names of the actions among borrowed item data, and how many weapons come with them. */
function borrowedSummary(items = []) {
  const list = Array.isArray(items) ? items : [];
  return {
    actions: list.filter(i => i?.type === "action").map(i => i.name),
    weapons: list.filter(i => i?.type === "weapon").length
  };
}

/** The line that says which actions are borrowed. */
function actionsLine({ actions = [], weapons = 0 } = {}, polymorph = false) {
  const extra = weapons ? ` (with ${weapons} weapon${weapons === 1 ? "" : "s"} they use)` : "";
  return { label: "Actions", text: `${actions.join(" · ")}${extra}; removed with the ${polymorph ? "bane" : "boon"}` };
}

/**
 * Work out what a target gets from a form at a power level.
 *
 * Attributes (the boon): the form's Agility, Fortitude, Might and Perception;
 * every extraordinary attribute but Alteration drops to 0, and from power level 7
 * they are the form's instead. Alteration is the target's own, except from power
 * level 7 when the form has one: then it is the form's, or — when both have one —
 * the one the target chooses.
 *
 * Speed: the form's. A climb or swim speed comes with power level 3 and a fly
 * speed with 5; below 5 a mode the target does not have itself is used at half
 * speed. A mode the target has of its own (a feat, or a speed set by hand on an
 * NPC or boss sheet) is kept, at the new speed.
 *
 * A quick form sets no speed: `speed` is then null and the target keeps its own,
 * movement modes included.
 *
 * Nothing here is refused: a form stronger than the invoker's Alteration score
 * allows, or a movement mode the level does not reach, is reported in `warnings`
 * for the people at the table to rule on. A quick form names every score that is
 * above the Alteration score, since each was typed in by hand.
 * @param {Actor} target
 * @param {object} form            From {@link describeForm} or {@link describeQuickForm}.
 * @param {object} [opts]
 * @param {number} [opts.powerLevel]
 * @param {number} [opts.alteration]       The invoker's Alteration score.
 * @param {string} [opts.alterationPick]   "own" | "form" when both have Alteration.
 * @returns {object}
 */
export function shapeshiftPlan(target, form, { powerLevel = MIN_PL, alteration = 0, alterationPick = "" } = {}) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const pl = Math.min(MAX_PL, Math.max(MIN_PL, Math.floor(Number(powerLevel) || MIN_PL)));
  const score = wholeNumber(alteration);
  const has = key => key in (target.system?.attributes ?? {});
  const extraordinary = cfg.categories?.extraordinary?.attributes ?? [];
  const warnings = [];

  // Every key is always present (null = the target's own score stays), so that a
  // change of form replaces the whole set when the effect is updated in place.
  const attributes = {};
  for ( const key of SHAPESHIFT_GAINED ) attributes[key] = has(key) ? wholeNumber(form.attributes[key]) : null;
  let alterationChoice = null;
  for ( const key of extraordinary ) {
    if ( !has(key) ) { attributes[key] = null; continue; }
    const theirs = wholeNumber(form.attributes[key]);
    if ( key !== "alteration" ) { attributes[key] = (pl >= EXTRAORDINARY_PL) ? theirs : 0; continue; }
    const mine = nativeScore(target, "alteration");
    if ( (pl < EXTRAORDINARY_PL) || (theirs <= 0) ) attributes[key] = null;
    else if ( mine <= 0 ) attributes[key] = theirs;
    else {
      const pick = ["own", "form"].includes(alterationPick) ? alterationPick : ((theirs > mine) ? "form" : "own");
      alterationChoice = { own: mine, form: theirs, pick };
      attributes[key] = (pick === "form") ? theirs : null;
    }
  }

  if ( form.quick ) {
    // Only the scores the power level makes the target take are counted.
    const labels = cfg.attributeLabels ?? {};
    const taken = [...SHAPESHIFT_GAINED, ...((pl >= EXTRAORDINARY_PL) ? extraordinary : [])];
    const over = taken.filter(key => wholeNumber(form.attributes[key]) > score)
      .map(key => `${labels[key] ?? key} ${wholeNumber(form.attributes[key])}`);
    if ( over.length ) {
      warnings.push(`${form.name}: ${over.join(", ")} ${over.length === 1 ? "is" : "are"} above the Alteration score of ${score}.`);
    }
  } else if ( form.highest.score > score ) {
    warnings.push(`${form.name}'s highest attribute (${form.highest.label} ${form.highest.score}) is above the Alteration score of ${score}.`);
  }

  const speed = form.speed ? { value: form.speed.value, climb: 0, fly: 0, swim: 0 } : null;
  const modes = [];
  for ( const mode of (speed ? MOVEMENT_MODES : []) ) {
    const theirs = form.speed[mode.key];
    // The target's own (its feat, or a speed set by hand on an NPC): kept, at the new speed.
    if ( cfg[mode.native]?.(target) || target.speedOverride?.(mode.key) ) {
      speed[mode.key] = speed.value;
      modes.push({ ...mode, speed: speed.value, own: true });
      continue;
    }
    if ( !theirs ) continue;
    if ( pl < mode.powerLevel ) {
      warnings.push(`${form.name}'s ${mode.label.toLowerCase()} speed (${theirs}') is not gained below power level ${mode.powerLevel}.`);
      continue;
    }
    const halved = pl < MASTERY_PL;
    speed[mode.key] = halved ? Math.ceil(theirs / 2) : theirs;
    modes.push({ ...mode, speed: speed[mode.key], halved });
    if ( halved ) {
      warnings.push(`${mode.label} ${speed[mode.key]}' is half of ${form.name}'s: below power level ${MASTERY_PL} a movement mode that is new to ${target.name} is not mastered, and the GM may give disadvantage on rolls that rely on it.`);
    }
  }

  return { kind: "shapeshift", powerLevel: pl, alteration: score, attributes, limited: {}, alterationChoice, speed, modes, hpMax: form.hpMax, hpNote: "", warnings };
}

/**
 * An actor's own max HP when that is a number set by hand: the one on its sheet
 * (the table's for a minion), with its Tough as Nails bonus. Read from stored
 * data, so a shape the actor wears does not show in it.
 */
function ownSetMaxHp(target) {
  if ( target.type === "minion" ) {
    const build = CONFIG.OPENLEGEND?.minionBuildForPowerLevel?.(target.system?.powerLevel);
    if ( build ) return wholeNumber(build.hp);
  }
  return wholeNumber(target._source?.system?.health?.max) + (CONFIG.OPENLEGEND?.toughAsNailsBonus?.(target) ?? 0);
}

/**
 * Work out what a target becomes under Polymorph (the bane) at a power level.
 *
 * Attributes: the target uses the form's Agility, Fortitude, Might and
 * Perception, but the form can lower each of the target's own scores only so far
 * — by 2 at power level 5, 3 at 6, 5 at 8 and 7 at 9. A sniper with Agility 5
 * turned into an ogre with Agility 0 at power level 5 has Agility 3 (`limited`
 * lists such scores, with what the form has). A score the form has higher is the
 * form's. Extraordinary attributes are not touched.
 *
 * Speed: the form's. Its climb, fly and swim speeds are NOT gained, at any power
 * level; a mode the target has of its own is kept, at the new speed. A quick form
 * sets no speed at all.
 *
 * Max HP: never the form's. It follows the new Fortitude — worked out as always
 * on a character sheet; on a sheet whose max HP is typed in, that number moves by
 * 2 per point of Fortitude gained or lost (never below 1).
 * @param {Actor} target
 * @param {object} form            From {@link describeForm} or {@link describeQuickForm}.
 * @param {object} [opts]
 * @param {number} [opts.powerLevel]
 * @returns {object}  Shaped like {@link shapeshiftPlan}'s result.
 */
export function polymorphPlan(target, form, { powerLevel = POLYMORPH_MIN_PL } = {}) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const tier = polymorphTier(powerLevel);
  const has = key => key in (target.system?.attributes ?? {});
  const warnings = [];

  const attributes = {};
  const limited = {};
  for ( const key of SHAPESHIFT_GAINED ) {
    if ( !has(key) ) { attributes[key] = null; continue; }
    const theirs = wholeNumber(form.attributes[key]);
    const least = Math.max(0, nativeScore(target, key) - tier.cap);
    attributes[key] = Math.max(theirs, least);
    if ( theirs < least ) limited[key] = theirs;
  }
  // Present and null, so that nothing of an earlier shape lingers on the effect.
  for ( const key of extraordinaryKeys() ) attributes[key] = null;

  const speed = form.speed ? { value: form.speed.value, climb: 0, fly: 0, swim: 0 } : null;
  const modes = [];
  const withheld = [];
  for ( const mode of (speed ? MOVEMENT_MODES : []) ) {
    if ( cfg[mode.native]?.(target) || target.speedOverride?.(mode.key) ) {
      speed[mode.key] = speed.value;
      modes.push({ ...mode, speed: speed.value, own: true });
    } else if ( form.speed[mode.key] ) {
      withheld.push(mode.label.toLowerCase());
    }
  }
  if ( withheld.length ) {
    warnings.push(`${form.name}'s ${withheld.join(" / ")} speed is not gained: Polymorph gives no special movement mode.`);
  }

  let hpMax = null;
  if ( SET_HP_TYPES.includes(target.type) && (attributes.fortitude !== null) ) {
    const change = 2 * (attributes.fortitude - nativeScore(target, "fortitude"));
    if ( change ) hpMax = Math.max(1, ownSetMaxHp(target) + change);
  }

  return {
    kind: "polymorph", powerLevel: tier.powerLevel, alteration: 0, cap: tier.cap,
    attributes, limited, alterationChoice: null, speed, modes,
    hpMax, hpNote: "2 per point of Fortitude changed", warnings
  };
}

/** The plan of a transformation of either kind. */
function planFor(kind, target, form, opts) {
  return (kind === "polymorph") ? polymorphPlan(target, form, opts) : shapeshiftPlan(target, form, opts);
}

/** What Polymorph does at a power level, for the dialog's hint. */
function polymorphSummary(pl) {
  const tier = polymorphTier(pl);
  return `Agility, Fortitude, Might and Perception become the new form's, but none drops by more than ${tier.cap}. `
    + `The target can become ${tier.size}. No climb, fly or swim speed is gained.`;
}

/** What the system applies at a power level, for the dialog's hint. */
function levelSummary(pl) {
  const attributes = (pl >= EXTRAORDINARY_PL)
    ? "the new form's extraordinary attributes are gained"
    : "extraordinary attributes drop to 0 (Alteration stays)";
  const movement = (pl >= MASTERY_PL) ? "all of its movement modes are gained"
    : ((pl >= 3) ? "its climb and swim speeds are gained at half speed, flight is not" : "no new movement mode is gained");
  return `Agility, Fortitude, Might and Perception become the new form's; ${attributes}; ${movement}.`;
}

/**
 * The max HP a target will have in a form: the form's own when it is an NPC
 * sheet; otherwise whatever the target's sheet works out — from the new Fortitude
 * for a character, the hand-set number (unchanged) for anything else.
 * @returns {{value: number, note: string}}
 */
function plannedMaxHp(target, form, plan) {
  if ( plan.hpMax !== null ) return { value: plan.hpMax, note: plan.hpNote || `${form.name}'s max HP` };
  if ( SET_HP_TYPES.includes(target.type) ) {
    return { value: ownSetMaxHp(target), note: "set on the sheet, unchanged" };
  }
  const now = key => wholeNumber(target.system?.attributes?.[key]?.value);
  const fortitude = plan.attributes.fortitude ?? now("fortitude");
  const tough = CONFIG.OPENLEGEND?.toughAsNailsBonus?.(target) ?? 0;
  return { value: 10 + (2 * (fortitude + now("presence") + now("will"))) + tough, note: "from the new Fortitude" };
}

/**
 * The lines describing a plan: what the dialog previews, and what the effect's
 * notes and the chat message record.
 * @param {Actor} target
 * @param {object} form   From {@link describeForm} or {@link describeQuickForm}.
 * @param {object} plan   From {@link shapeshiftPlan}.
 * @param {object} [opts]
 * @param {{actions: string[], weapons: number}|null} [opts.borrowed]  The form's
 *   actions the target takes too, when it does.
 * @returns {Array<{label: string, text: string}>}
 */
export function planLines(target, form, plan, { borrowed = null } = {}) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const labels = cfg.attributeLabels ?? {};
  const extraordinary = cfg.categories?.extraordinary?.attributes ?? [];
  const change = key => {
    const from = nativeScore(target, key);
    const to = plan.attributes[key];
    const text = (from === to) ? `${labels[key] ?? key} ${to}` : `${labels[key] ?? key} ${from} → ${to}`;
    // Polymorph: a score the form would have lowered further than the level allows.
    return (key in (plan.limited ?? {})) ? `${text} (${form.name} has ${plan.limited[key]}; −${plan.cap} at most)` : text;
  };
  const lines = [];

  const gained = SHAPESHIFT_GAINED.filter(key => plan.attributes[key] !== null).map(change);
  if ( gained.length ) lines.push({ label: "Attributes", text: gained.join(" · ") });

  // Polymorph leaves the extraordinary attributes alone: nothing to say of them.
  const polymorph = plan.kind === "polymorph";
  const others = polymorph ? [] : extraordinary.filter(key => (key !== "alteration") && (plan.attributes[key] !== null));
  const changed = others.filter(key => nativeScore(target, key) !== plan.attributes[key]).map(change);
  if ( !polymorph && ("alteration" in (target.system?.attributes ?? {})) ) {
    const own = nativeScore(target, "alteration");
    if ( plan.attributes.alteration !== null ) {
      changed.unshift(`Alteration ${own} → ${plan.attributes.alteration} (${form.name}'s)`);
    } else if ( own > 0 ) {
      changed.unshift(`Alteration ${own} (${target.name}'s own)`);
    }
  }
  if ( others.length || changed.length ) {
    const rest = (plan.powerLevel >= EXTRAORDINARY_PL) ? "as the new form has them" : "0";
    const text = changed.length ? `${changed.join(" · ")}; the rest ${rest}` : `all ${rest}`;
    lines.push({ label: "Extraordinary", text });
  }

  if ( plan.speed ) {
    const modes = plan.modes.map(m => `${m.label} ${m.speed}'${m.halved ? " (half)" : ""}`);
    lines.push({ label: "Speed", text: [`${plan.speed.value}'`, ...modes].join(" · ") });
  } else {
    lines.push({ label: "Speed", text: `${target.name}'s own, unchanged` });
  }

  const hp = plannedMaxHp(target, form, plan);
  lines.push({ label: "Max HP", text: `${hp.value} (${hp.note}); damage taken carries over` });

  const t = form.token;
  // A quick form's token is the target's own unless it was given an image or settings.
  const image = !form.quick ? `${form.name}'s image` : (t?.src ? "The chosen image" : `${target.name}'s own image`);
  lines.push({ label: "Token", text: t ? `${image}, size ${t.width} × ${t.height}` : `${target.name}'s own, unchanged` });
  if ( borrowed?.actions?.length ) lines.push(actionsLine(borrowed, polymorph));
  return lines;
}

/* -------------------------------------------- */
/*  The grant dialog                            */
/* -------------------------------------------- */

/** A boon's or bane's power levels (its power-effect breakpoints) within a range, lowest first. */
function invocationLevels(item, min = MIN_PL, max = MAX_PL) {
  const levels = (item?.system?.powerEffects ?? [])
    .map(pe => Math.floor(Number(pe.powerLevel)))
    .filter(l => Number.isFinite(l) && (l >= min) && (l <= max));
  const unique = [...new Set(levels)].sort((a, b) => a - b);
  return unique.length ? unique : Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

/**
 * Ask what the target shapeshifts into. The power level and the Alteration score
 * are asked for too, unless given: an action's roll decides the level, and the
 * invoker's own score is the Alteration.
 *
 * The new form is chosen under one "New Form" label with two tabs, and the tab
 * shown when the dialog is confirmed is the shape taken: "Form selection" picks a
 * sheet from the folders; "Quick form" takes a name and the scores of a shape
 * typed in by hand (the four attributes always gained, and the extraordinary ones
 * from the power level that gives them). The dialog opens on the Quick form tab
 * when there is no form to pick. A score above the Alteration score is marked on
 * its box and listed with the warnings.
 *
 * What a row is for is the tooltip of the info icon beside its label, not a line
 * of text under it.
 * @param {object} config
 * @param {Actor} config.target
 * @param {Item} config.boon
 * @param {Array<object>} config.forms         From {@link shapeshiftForms}.
 * @param {number|null} [config.powerLevel]    A decided level, or null to ask.
 * @param {number|null} [config.alteration]    A decided score, or null to ask.
 * @param {string} [config.alterationOf]       Whose score that is, for the hint.
 * @param {string} [config.formUuid]           The form to offer first.
 * @param {boolean} [config.copyActions]       Whether "also take its actions" starts ticked.
 * @param {{name: string, attributes: object, token: object|null}|null} [config.quick]
 *   The quick form to start from (the one the target wears); null starts every
 *   score at 0 and leaves the token alone.
 * @param {boolean} [config.quickOpen]         Whether the dialog opens on the Quick form tab.
 * @param {"shapeshift"|"polymorph"} [config.kind]  Polymorph (the bane, with `boon`
 *   being the bane) asks for no Alteration score and no extraordinary attributes,
 *   and works its preview out with {@link polymorphPlan}.
 * @param {boolean} [config.askPotent]  Polymorph: also ask whether the bane is
 *   Potent (`potent` is how the box starts), when no dialog before this one did.
 * @param {boolean} [config.potent]
 * @returns {Promise<{formUuid: string, quick: {name: string, attributes: object, token: object|null}|null, powerLevel: number, alteration: number, alterationPick: string, copyActions: boolean, potent?: boolean}|null>}
 */
async function promptShapeshift({ target, boon, forms, powerLevel = null, alteration = null, alterationOf = "", formUuid = "", copyActions = false, quick = null, quickOpen = false, kind = "shapeshift", askPotent = false, potent = false }) {
  const polymorph = kind === "polymorph";
  const minPl = polymorph ? POLYMORPH_MIN_PL : MIN_PL;
  const maxPl = polymorph ? POLYMORPH_MAX_PL : MAX_PL;
  const clampPl = value => Math.min(maxPl, Math.max(minPl, Math.floor(Number(value) || minPl)));
  const uid = foundry.utils.randomID();
  const id = key => `ol-shapeshift-${uid}-${key}`;
  const stats = new Map();
  const statsOf = uuid => {
    if ( !uuid ) return null;
    if ( !stats.has(uuid) ) {
      const doc = foundry.utils.fromUuidSync(uuid, { strict: false });
      stats.set(uuid, doc ? describeForm(doc) : null);
    }
    return stats.get(uuid);
  };

  const levels = invocationLevels(boon, minPl, maxPl);
  const fixedLevel = powerLevel ? clampPl(powerLevel) : null;
  const ownAlteration = nativeScore(target, "alteration");
  const startLevel = fixedLevel ?? levels[0];
  const startAlteration = (alteration !== null) ? wholeNumber(alteration) : Math.max(startLevel, ownAlteration);
  const initialForm = forms.some(f => f.uuid === formUuid) ? formUuid : (forms[0]?.uuid ?? "");
  const noForms = !forms.length;

  const levelField = (fixedLevel !== null)
    ? `<span class="ol-shapeshift-fixed">${fixedLevel}</span><input type="hidden" name="powerLevel" value="${fixedLevel}"/>`
    : `<select id="${id("pl")}" name="powerLevel">${levels.map(l =>
        `<option value="${l}"${l === startLevel ? " selected" : ""}>Power level ${l}</option>`).join("")}</select>`;
  const alterationField = (alteration !== null)
    ? `<span class="ol-shapeshift-fixed">${startAlteration}</span><input type="hidden" name="alteration" value="${startAlteration}"/>`
    : `<input id="${id("alteration")}" type="number" name="alteration" value="${startAlteration}" min="0" max="10" step="1"/>`;
  const alterationHint = (alteration !== null)
    ? `${alterationOf ? `${alterationOf}'s score, from the invocation` : "From the invocation"}. The new form's highest attribute should not be above it.`
    : "The invoker's Alteration score. The new form's highest attribute should not be above it.";

  const folders = [...new Set(forms.map(f => f.folder))];
  const option = f => {
    const s = statsOf(f.uuid);
    // The highest score matters against the Alteration score, which Polymorph has none of.
    const top = (!polymorph && s?.highest?.score) ? `, highest ${s.highest.label} ${s.highest.score}` : "";
    return `<option value="${escape(f.uuid)}"${f.uuid === initialForm ? " selected" : ""}>${escape(f.name)} (${escape(f.typeLabel)}${escape(top)})</option>`;
  };
  const formOptions = (folders.length > 1)
    ? folders.map(name => `<optgroup label="${escape(name || "Other")}">${forms.filter(f => f.folder === name).map(option).join("")}</optgroup>`).join("")
    : forms.map(option).join("");

  // An info icon beside a label: what the row is for is its tooltip. `key` names
  // the ones whose text follows the choices made (set in refresh below).
  const tip = (text, key = "") =>
    ` <i class="fas fa-circle-info ol-info-tip" data-tooltip-direction="UP"${key ? ` data-tip="${key}"` : ""} data-tooltip="${escape(text)}"></i>`;

  // The Quick form tab: every score starts at 0, or as the quick form the target
  // wears when it is being re-shaped.
  const labels = CONFIG.OPENLEGEND?.attributeLabels ?? {};
  const extraordinary = extraordinaryKeys();
  const quickStart = key => Math.min(MAX_SCORE, wholeNumber(quick?.attributes?.[key]));
  const quickField = key => `
          <label>${escape(labels[key] ?? key)}
            <input type="number" name="quick-${key}" data-quick-attr="${key}" value="${quickStart(key)}" min="0" max="${MAX_SCORE}" step="1"/>
          </label>`;
  const quickName = (quick?.name && (quick.name !== QUICK_FORM_NAME)) ? quick.name : "";
  // The look the token takes with the quick form: an image and token settings,
  // each chosen or not. With neither, the token is left as it is.
  const ownLook = ownTokenLook(target);
  const quickToken = {
    src: String(quick?.token?.src ?? ""),
    look: quick?.token ? normalizeTokenLook(quick.token) : null
  };
  const quickTokenValue = () => (quickToken.src || quickToken.look)
    ? { ...(quickToken.look ?? normalizeTokenLook(ownLook)), src: quickToken.src }
    : null;
  const startMode = (noForms || quickOpen) ? "quick" : "pick";
  const formTab = (mode, icon, label) => `
        <a class="ol-shapeshift-tab${mode === startMode ? " active" : ""}" role="tab" tabindex="0" data-form-tab="${mode}" aria-selected="${mode === startMode}"><i class="fas ${icon}"></i> ${label}</a>`;
  const formTip = `The tab shown is the form taken. Form selection: an NPC or character sheet filed in the Shapeshift forms folder. `
    + `Quick form: a shape without a sheet, made of the scores typed in; ${target.name} takes these attributes`
    + `${polymorph ? " (none drops by more than the power level allows)" : ""} and keeps its own speed.`
    + `${polymorph ? "" : ` From power level ${EXTRAORDINARY_PL} the shape's extraordinary attributes are typed in too.`}`;
  const formBlock = `
    <div class="ol-shapeshift-form" data-form-block>
      <input type="hidden" name="formMode" value="${startMode}"/>
      <div class="ol-shapeshift-form-head">
        <label>New Form${tip(formTip)}</label>
        <nav class="ol-shapeshift-tabs" role="tablist">${formTab("pick", "fa-folder-open", "Form selection")}${formTab("quick", "fa-pen-to-square", "Quick form")}
        </nav>
      </div>
      <div class="ol-shapeshift-tab-panel" role="tabpanel" data-form-panel="pick"${startMode === "pick" ? "" : " hidden"}>
        ${noForms
          ? `<p class="ol-shapeshift-no-forms">No form in the Shapeshift forms folder yet. File NPC or character sheets in it (system settings: Shapeshift & Polymorph Forms Folder), or use the Quick form tab.</p>`
          : `<div class="form-fields"><select id="${id("form")}" name="formUuid" aria-label="New form">${formOptions}</select></div>`}
      </div>
      <div class="ol-shapeshift-tab-panel" role="tabpanel" data-form-panel="quick"${startMode === "quick" ? "" : " hidden"}>
        <div class="form-group">
          <label for="${id("quick-name")}">Name</label>
          <div class="form-fields">
            <input id="${id("quick-name")}" type="text" name="quickName" value="${escape(quickName)}" placeholder="${QUICK_FORM_NAME}" maxlength="60"/>
          </div>
        </div>
        <div class="form-group ol-shapeshift-quick-token">
          <label>Token${tip(`The image and the token settings (size, image fit, anchor, scale, mirroring, opacity) the token takes with this form. Leave both alone and the token of ${target.name} stays as it is.`)}</label>
          <div class="form-fields">
            <a class="ol-shapeshift-token-img" role="button" tabindex="0" data-quick-token-pick data-tooltip="Choose the token image"><img src="${escape(quickToken.src || ownLook.src)}" alt=""/></a>
            <button type="button" class="ol-shapeshift-token-settings" data-quick-token-settings><i class="fas fa-gear"></i> Token settings</button>
            <a class="ol-shapeshift-token-clear" role="button" tabindex="0" data-quick-token-clear data-tooltip="Back to ${escape(target.name)}'s own token" aria-label="Back to the target's own token" hidden><i class="fas fa-rotate-left"></i></a>
          </div>
        </div>
        <div class="ol-shapeshift-quick-grid">${SHAPESHIFT_GAINED.map(quickField).join("")}
        </div>
        ${polymorph ? "" : `<div class="ol-shapeshift-quick-extra" data-quick-extra hidden>
          <p class="ol-shapeshift-quick-heading">Extraordinary attributes</p>
          <div class="ol-shapeshift-quick-grid">${extraordinary.map(quickField).join("")}
          </div>
        </div>`}
      </div>
    </div>`;

  const content = `
    <p class="ol-shapeshift-intro"><strong>${escape(target.name)}</strong> ${polymorph ? "is turned into" : "takes the shape of"} a creature from the
      Shapeshift forms folder, or ${polymorph ? "into" : "of"} a quick form, until the ${polymorph ? "bane ends" : "boon is removed"}. Everything goes back to normal then.</p>
    <div class="form-group">
      <label${fixedLevel === null ? ` for="${id("pl")}"` : ""}>Power Level${tip("", "level")}</label>
      <div class="form-fields">${levelField}</div>
    </div>
    ${polymorph ? "" : `<div class="form-group">
      <label${alteration === null ? ` for="${id("alteration")}"` : ""}>Alteration Score${tip(alterationHint)}</label>
      <div class="form-fields">${alterationField}</div>
    </div>`}${(polymorph && askPotent) ? `<div class="form-group">
      <label for="${id("potent")}">Potent${tip(`A potent bane is harder to shake off: ${target.name} rolls to resist it at disadvantage 1.`)}</label>
      <div class="form-fields">
        <label class="checkbox" for="${id("potent")}">
          <input id="${id("potent")}" type="checkbox" name="potent"${potent ? " checked" : ""}/>
          <span>Resisted at disadvantage 1</span>
        </label>
      </div>
    </div>` : ""}${formBlock}
    <div class="form-group ol-shapeshift-alteration" data-alteration-row hidden>
      <label>Alteration While Shifted${tip("Both forms have an Alteration score: choose the one that applies while shapeshifted.")}</label>
      <div class="form-fields">
        <label class="checkbox"><input type="radio" name="alterationPick" value="own"/> <span data-alteration-own></span></label>
        <label class="checkbox"><input type="radio" name="alterationPick" value="form"/> <span data-alteration-form></span></label>
      </div>
    </div>
    <div class="form-group ol-shapeshift-actions">
      <label for="${id("actions")}">Actions${tip("", "actions")}</label>
      <div class="form-fields">
        <label class="checkbox" for="${id("actions")}">
          <input id="${id("actions")}" type="checkbox" name="copyActions"${copyActions ? " checked" : ""}/>
          <span>Also take the new form's actions</span>
        </label>
      </div>
    </div>
    <dl class="ol-shapeshift-preview" data-preview></dl>
    <ul class="ol-shapeshift-warnings" data-warnings hidden></ul>`;

  const read = root => {
    const field = name => root.querySelector(`[name="${name}"]`);
    const powerLevel = clampPl(field("powerLevel")?.value);
    // The quick form, while its tab is the one shown. Below the level that gives
    // them the extraordinary scores are not asked for, and not kept.
    let quickForm = null;
    if ( field("formMode")?.value === "quick" ) {
      const attributes = {};
      for ( const input of root.querySelectorAll("[data-quick-attr]") ) {
        const key = input.dataset.quickAttr;
        const asked = SHAPESHIFT_GAINED.includes(key) || (!polymorph && (powerLevel >= EXTRAORDINARY_PL));
        attributes[key] = asked ? Math.min(MAX_SCORE, wholeNumber(input.value)) : 0;
      }
      quickForm = { name: String(field("quickName")?.value ?? "").trim(), attributes, token: quickTokenValue() };
    }
    return {
      formUuid: quickForm ? "" : (field("formUuid")?.value ?? ""),
      quick: quickForm,
      powerLevel,
      alteration: wholeNumber(field("alteration")?.value),
      alterationPick: root.querySelector('input[name="alterationPick"]:checked')?.value ?? "",
      copyActions: !quickForm && !!field("copyActions")?.checked && !field("copyActions")?.disabled,
      // Only when the dialog asked: otherwise Potent stays what the invocation made it.
      ...(field("potent") ? { potent: !!field("potent").checked } : {})
    };
  };

  const picked = await OpenLegendDialog.wait({
    window: { title: `${boon.name} — ${target.name}`, icon: polymorph ? "fa-solid fa-frog" : "fa-solid fa-paw" },
    classes: ["openlegend", "ol-defense-report", "ol-shapeshift-dialog"],
    // A set width, so the hints and warnings wrap instead of stretching the dialog.
    position: { width: 500 },
    content,
    rejectClose: false,
    render: (event, dialog) => {
      const root = dialog.element;
      for ( const select of root.querySelectorAll("select") ) searchableSelect(select);
      const formMode = root.querySelector('input[name="formMode"]');
      const confirm = root.querySelector('button[data-action="shift"]');
      const quickExtra = root.querySelector("[data-quick-extra]");
      const levelTip = root.querySelector('[data-tip="level"]');
      const alterationRow = root.querySelector("[data-alteration-row]");
      const preview = root.querySelector("[data-preview]");
      const warnings = root.querySelector("[data-warnings]");
      const actionsBox = root.querySelector('input[name="copyActions"]');
      const actionsTip = root.querySelector('[data-tip="actions"]');
      let pickFor = null;      // the form the Alteration choice was last offered for

      const refresh = () => {
        const now = read(root);
        const form = now.quick ? describeQuickForm(now.quick) : statsOf(now.formUuid);
        levelTip.dataset.tooltip = polymorph ? polymorphSummary(now.powerLevel) : levelSummary(now.powerLevel);
        // The two tabs: the one shown is the shape taken. With no form in the
        // folders, the Form selection tab has nothing to confirm.
        const usingQuick = !!now.quick;
        if ( confirm ) confirm.disabled = !form;
        if ( quickExtra ) quickExtra.hidden = now.powerLevel < EXTRAORDINARY_PL;
        // A score typed in above the Alteration score is marked on its box.
        for ( const input of root.querySelectorAll("[data-quick-attr]") ) {
          const over = !polymorph && usingQuick && (wholeNumber(input.value) > now.alteration);
          input.classList.toggle("is-over", over);
          if ( over ) input.dataset.tooltip = `Above the Alteration score of ${now.alteration}`;
          else delete input.dataset.tooltip;
        }
        if ( !form ) {
          preview.replaceChildren();
          warnings.hidden = true;
          alterationRow.hidden = true;
          actionsBox.disabled = true;
          actionsTip.dataset.tooltip = "The new form's actions can be taken along with its shape.";
          return;
        }
        // The form's actions: offered only when it has some.
        const count = form.actions.length;
        actionsBox.disabled = !count;
        actionsTip.dataset.tooltip = form.quick ? "A quick form has no actions to take."
          : !count
          ? `${form.name} has no actions to take.`
          : `${form.name} has ${count} action${count === 1 ? "" : "s"}. Ticked, ${count === 1 ? "it is" : "they are"} added to ${target.name}'s Actions tab`
            + `${form.actionWeapons ? `, with the weapon${form.actionWeapons === 1 ? "" : "s"} ${count === 1 ? "it uses" : "they use"}` : ""}, marked as the ${polymorph ? "Polymorph" : "Shapeshift"}'s, and removed with the ${polymorph ? "bane" : "boon"}.`;
        now.copyActions = now.copyActions && !!count;
        // The choice of Alteration starts on the higher score, anew for each form.
        const shape = usingQuick ? "quick" : now.formUuid;
        if ( pickFor !== shape ) {
          for ( const radio of root.querySelectorAll('input[name="alterationPick"]') ) radio.checked = false;
          now.alterationPick = "";
          pickFor = shape;
        }
        const plan = planFor(kind, target, form, now);
        alterationRow.hidden = !plan.alterationChoice;
        if ( plan.alterationChoice ) {
          const { own, form: theirs, pick } = plan.alterationChoice;
          root.querySelector("[data-alteration-own]").textContent = `${target.name}'s own (${own})`;
          root.querySelector("[data-alteration-form]").textContent = `${form.name}'s (${theirs})`;
          const radio = root.querySelector(`input[name="alterationPick"][value="${pick}"]`);
          if ( radio ) radio.checked = true;
        }
        const borrowed = now.copyActions ? { actions: form.actions, weapons: form.actionWeapons } : null;
        preview.innerHTML = planLines(target, form, plan, { borrowed })
          .map(line => `<dt>${escape(line.label)}</dt><dd>${escape(line.text)}</dd>`).join("");
        warnings.hidden = !plan.warnings.length;
        warnings.innerHTML = plan.warnings
          .map(text => `<li><i class="fas fa-triangle-exclamation"></i> ${escape(text)}</li>`).join("");
      };
      root.addEventListener("change", refresh);
      root.addEventListener("input", refresh);
      // The quick form's token: its image (a file picker) and its settings (the
      // dialog the alternate forms use), and a way back to the target's own token.
      const tokenImage = root.querySelector("[data-quick-token-pick] img");
      const tokenClear = root.querySelector("[data-quick-token-clear]");
      const showToken = () => {
        tokenImage.src = quickToken.src || ownLook.src;
        tokenImage.closest("a").classList.toggle("is-chosen", !!quickToken.src);
        tokenClear.hidden = !(quickToken.src || quickToken.look);
        refresh();          // the preview's Token line says what the token takes
      };
      const onPress = (element, work) => {
        element.addEventListener("click", event => { event.preventDefault(); work(); });
        if ( element.tagName === "BUTTON" ) return;
        element.addEventListener("keydown", event => {
          if ( (event.key !== "Enter") && (event.key !== " ") ) return;
          event.preventDefault();
          work();
        });
      };
      onPress(root.querySelector("[data-quick-token-pick]"), () => {
        const FP = foundry.applications.apps.FilePicker?.implementation ?? FilePicker;
        new FP({
          type: "image",
          current: quickToken.src || ownLook.src,
          callback: path => { quickToken.src = String(path ?? ""); showToken(); }
        }).browse();
      });
      onPress(root.querySelector("[data-quick-token-settings]"), async () => {
        const name = String(root.querySelector('[name="quickName"]')?.value ?? "").trim() || QUICK_FORM_NAME;
        const look = await promptTokenLook({
          name,
          look: quickToken.look ?? ownLook,
          intro: `How the token of <strong>${escape(target.name)}</strong> looks while it is <strong>${escape(name)}</strong>. It gets its own look back afterwards.`,
          save: "Use"
        });
        if ( !look || !root.isConnected ) return;
        quickToken.look = normalizeTokenLook(look);
        showToken();
      });
      onPress(tokenClear, () => {
        quickToken.src = "";
        quickToken.look = null;
        showToken();
      });

      // The tabs: showing one makes it the shape taken.
      const showTab = mode => {
        formMode.value = mode;
        for ( const tab of root.querySelectorAll("[data-form-tab]") ) {
          const on = tab.dataset.formTab === mode;
          tab.classList.toggle("active", on);
          tab.setAttribute("aria-selected", String(on));
        }
        for ( const panel of root.querySelectorAll("[data-form-panel]") ) panel.hidden = panel.dataset.formPanel !== mode;
        refresh();
      };
      for ( const tab of root.querySelectorAll("[data-form-tab]") ) {
        tab.addEventListener("click", () => showTab(tab.dataset.formTab));
        tab.addEventListener("keydown", event => {
          if ( (event.key !== "Enter") && (event.key !== " ") ) return;
          event.preventDefault();
          showTab(tab.dataset.formTab);
        });
      }
      showToken();
    },
    buttons: [
      // An object, so the answer can never be mistaken for a button's name.
      { action: "shift", label: polymorph ? "Polymorph" : "Shapeshift", icon: polymorph ? "fas fa-frog" : "fas fa-paw", default: true,
        callback: (event, button) => read(button.form) },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  if ( !picked || (typeof picked !== "object") || !(picked.formUuid || picked.quick) ) return null;
  return picked;
}

/* -------------------------------------------- */
/*  Granting and ending                         */
/* -------------------------------------------- */

/** The notes a shapeshift effect carries: what was borrowed, and what to rule on. */
function effectNote(form, plan, lines) {
  const items = lines.map(line => `<li><strong>${escape(line.label)}:</strong> ${escape(line.text)}</li>`).join("");
  const warnings = plan.warnings
    .map(text => `<li><i class="fas fa-triangle-exclamation"></i> ${escape(text)}</li>`).join("");
  const heading = (plan.kind === "polymorph")
    ? `<i class="fas fa-frog"></i> <strong>Polymorphed into ${escape(form.name)}</strong> (power level ${plan.powerLevel}; no score lowered by more than ${plan.cap})`
    : `<i class="fas fa-paw"></i> <strong>Shapeshifted into ${escape(form.name)}</strong> (power level ${plan.powerLevel}, Alteration ${plan.alteration})`;
  return `<div class="ol-shapeshift-note">
    <p>${heading}</p>
    <ul>${items}</ul>${warnings ? `<ul class="ol-shapeshift-warnings">${warnings}</ul>` : ""}
  </div>`;
}

/**
 * Grant Shapeshift to an actor: ask for the form (and whatever of the power
 * level and Alteration score is not decided yet), then put the boon's effect on
 * the actor with the borrowed stats, or re-shape an actor that is already
 * shapeshifted (its one effect is updated: boons do not stack). The hooks below
 * do the rest. A dismissed dialog applies nothing.
 * @param {Actor} actor                 The recipient.
 * @param {Item} boon                   The Shapeshift boon.
 * @param {object} [opts]
 * @param {number|null} [opts.powerLevel]   A decided level (an action's roll), or null to ask.
 * @param {number|null} [opts.alteration]   The invoker's Alteration score, or null to ask.
 * @param {string} [opts.formUuid]          The form assigned to the action, offered first.
 * @param {string} [opts.invokerUuid]       The invoking actor or token, when known.
 * @param {Function} opts.effectData        (powerLevel) → the boon's effect creation data.
 * @returns {Promise<boolean>}  Whether the actor was shapeshifted.
 */
export async function applyShapeshift(actor, boon, { powerLevel = null, alteration = null, formUuid = "", invokerUuid = "", effectData } = {}) {
  if ( !actor?.system?.attributes ) {
    ui.notifications?.warn(`${actor?.name ?? "That actor"} has no attributes to shapeshift.`);
    return false;
  }
  const invokerDoc = invokerUuid ? await fromUuid(invokerUuid).catch(() => null) : null;
  const invoker = invokerDoc?.actor ?? invokerDoc ?? null;

  // The forms on offer, never the target itself. A form assigned to the action
  // stays offered even when it has since left the folder.
  const forms = shapeshiftForms([actor, invoker]).filter(f => f.uuid !== actor.uuid);
  if ( formUuid && (formUuid !== actor.uuid) && !forms.some(f => f.uuid === formUuid) ) {
    const assigned = foundry.utils.fromUuidSync(formUuid, { strict: false });
    if ( assigned && SHAPESHIFT_FORM_TYPES.includes(assigned.type) ) forms.unshift(formEntry(assigned, assigned.folder?.name ?? ""));
  }
  // No form at all is no obstacle: the dialog then opens on its Quick Form section.

  // Granting it again re-shapes the target: the earlier answer about the actions
  // is the one offered, and so is the quick form it wears, if it wears one.
  // The Shapeshift the actor already has, which this one re-shapes: never a
  // Polymorph, which is a bane's effect and not this boon's to rewrite.
  const existing = actor.effects.find(e => {
    const carried = e.flags?.openlegend?.shapeshift;
    return carried ? !isPolymorph(carried) : (e.flags?.openlegend?.fromBoon === boon.name);
  });
  const worn = existing?.flags?.openlegend?.shapeshift ?? null;
  const wornQuick = worn?.quick ? { name: String(worn.formName ?? ""), attributes: worn.form?.attributes ?? {}, token: worn.token ?? null } : null;
  const picked = await promptShapeshift({
    target: actor, boon, forms, formUuid,
    quick: wornQuick,
    quickOpen: !!wornQuick && !forms.some(f => f.uuid === formUuid),
    copyActions: Array.isArray(worn?.items) && (worn.items.length > 0),
    powerLevel: powerLevel || null,
    alteration: ((alteration === null) || (alteration === undefined) || !Number.isFinite(Number(alteration))) ? null : Number(alteration),
    alterationOf: invoker?.name ?? ""
  });
  if ( !picked ) return false;
  // A quick form is made of what was typed in; any other is read from its sheet.
  const formActor = picked.quick ? null : await fromUuid(picked.formUuid).catch(() => null);
  if ( !picked.quick && (!formActor || !SHAPESHIFT_FORM_TYPES.includes(formActor.type)) ) {
    ui.notifications?.warn("That form no longer exists.");
    return false;
  }

  const form = formActor ? describeForm(formActor) : describeQuickForm(picked.quick);
  const plan = shapeshiftPlan(actor, form, picked);
  const stamp = foundry.utils.randomID();   // tells one shape from the next, on the token and the borrowed items
  // The form's actions, when asked for: copies marked as this shape's.
  const items = (picked.copyActions && formActor)
    ? borrowedItemData(formActor, { stamp, formName: form.name, formUuid: form.uuid })
    : [];
  const borrowed = borrowedSummary(items);
  const lines = planLines(actor, form, plan, { borrowed });
  const payload = {
    kind: "shapeshift",
    stamp,
    formUuid: form.uuid,
    formName: form.name,
    formType: form.type,
    // A quick form: scores only, so `speed`, `hpMax` and `token` below are null.
    quick: !!form.quick,
    powerLevel: plan.powerLevel,
    alteration: plan.alteration,
    attributes: plan.attributes,
    speed: plan.speed,
    hpMax: plan.hpMax,
    token: form.token,
    items,
    // What the form offered when the boon was granted: the plan is worked out
    // again from this when the target changes Alternate Form.
    form: { attributes: form.attributes, speed: form.speed, highest: form.highest }
  };

  const [data] = effectData(plan.powerLevel);
  const name = `${boon.name} (${form.name}) PL ${plan.powerLevel}`;
  const description = `${String(boon.system?.description ?? "").trim()}${effectNote(form, plan, lines)}`;

  if ( existing ) {
    await existing.update({
      name, description, disabled: false,
      "flags.openlegend.powerLevel": plan.powerLevel,
      "flags.openlegend.shapeshift": payload
    });
  } else {
    data.name = name;
    data.description = description;
    data.flags ??= {};
    data.flags.openlegend = { ...(data.flags.openlegend ?? {}), shapeshift: payload };
    await actor.createEmbeddedDocuments("ActiveEffect", [data]);
  }
  // The hooks carry the damage over and dress the token: wait for them, so the
  // message below reports the actor as it now is.
  await shapeshiftSettled(actor);
  if ( isPolymorph(shapeshiftPayload(actor)) ) {
    ui.notifications?.info(`${actor.name} is polymorphed: the Shapeshift shows once the Polymorph ends.`);
  }

  const warnings = plan.warnings.length
    ? `<ul class="ol-shapeshift-warnings">${plan.warnings.map(text => `<li><i class="fas fa-triangle-exclamation"></i> ${escape(text)}</li>`).join("")}</ul>`
    : "";
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="ol-boon-applied"><strong>${escape(actor.name)}</strong> shapeshifts into <strong>${escape(form.name)}</strong> (PL ${plan.powerLevel}, Alteration ${plan.alteration})${borrowed.actions.length ? `, taking its actions too (${escape(borrowed.actions.join(", "))})` : ""}.${warnings}</div>`
  });
  actor.sheet?.render(false);
  return true;
}

/**
 * Polymorph (the bane): ask what the target is turned into, and work out what its
 * effect must carry. Nothing is written here — applying a bane has its own flow
 * (module/dice/action-roll.mjs: immunity, the embedded bane, Potent, the Undo
 * card), which puts the payload returned on the bane's effect; the hooks below
 * then do the rest, exactly as for a Shapeshift. A dismissed dialog returns null.
 * @param {Actor} actor                 The target.
 * @param {Item} bane                   The Polymorph bane.
 * @param {object} [opts]
 * @param {number|null} [opts.powerLevel]   A decided level (an action's roll), or null to ask.
 * @param {string} [opts.invokerUuid]       The invoking actor or token, when known: a
 *   GM is then offered the forms of the player who owns it too.
 * @param {string} [opts.formUuid]          The form assigned to the action, offered first.
 * @param {boolean} [opts.askPotent]        Also ask whether the bane is Potent (the
 *   answer comes back as `potent`), starting from `opts.potent`.
 * @param {boolean} [opts.potent]
 * @returns {Promise<{powerLevel: number, formName: string, payload: object, note: string, warnings: string[], borrowed: {actions: string[], weapons: number}, potent?: boolean}|null>}
 */
export async function preparePolymorph(actor, bane, { powerLevel = null, invokerUuid = "", formUuid = "", askPotent = false, potent = false } = {}) {
  if ( !actor?.system?.attributes ) {
    ui.notifications?.warn(`${actor?.name ?? "That actor"} has no attributes to polymorph.`);
    return null;
  }
  const invokerDoc = invokerUuid ? await fromUuid(invokerUuid).catch(() => null) : null;
  const invoker = invokerDoc?.actor ?? invokerDoc ?? null;
  const forms = shapeshiftForms([actor, invoker]).filter(f => f.uuid !== actor.uuid);
  // A form assigned to the action stays offered even when it has since left the folder.
  if ( formUuid && (formUuid !== actor.uuid) && !forms.some(f => f.uuid === formUuid) ) {
    const assigned = foundry.utils.fromUuidSync(formUuid, { strict: false });
    if ( assigned && SHAPESHIFT_FORM_TYPES.includes(assigned.type) ) forms.unshift(formEntry(assigned, assigned.folder?.name ?? ""));
  }

  const picked = await promptShapeshift({ kind: "polymorph", target: actor, boon: bane, forms, formUuid, powerLevel: powerLevel || null, askPotent, potent });
  if ( !picked ) return null;
  const formActor = picked.quick ? null : await fromUuid(picked.formUuid).catch(() => null);
  if ( !picked.quick && (!formActor || !SHAPESHIFT_FORM_TYPES.includes(formActor.type)) ) {
    ui.notifications?.warn("That form no longer exists.");
    return null;
  }

  const form = formActor ? describeForm(formActor) : describeQuickForm(picked.quick);
  const plan = polymorphPlan(actor, form, picked);
  const stamp = foundry.utils.randomID();
  const items = (picked.copyActions && formActor)
    ? borrowedItemData(formActor, { stamp, formName: form.name, formUuid: form.uuid })
    : [];
  const borrowed = borrowedSummary(items);
  const payload = {
    kind: "polymorph",
    stamp,
    formUuid: form.uuid,
    formName: form.name,
    formType: form.type,
    quick: !!form.quick,
    powerLevel: plan.powerLevel,
    alteration: 0,
    attributes: plan.attributes,
    speed: plan.speed,
    hpMax: plan.hpMax,
    token: form.token,
    items,
    form: { attributes: form.attributes, speed: form.speed, highest: form.highest }
  };
  return {
    powerLevel: plan.powerLevel,
    formName: form.name,
    payload,
    note: effectNote(form, plan, planLines(actor, form, plan, { borrowed })),
    warnings: plan.warnings,
    borrowed,
    ...((typeof picked.potent === "boolean") ? { potent: picked.potent } : {})
  };
}

/** The part of a shapeshift effect's notes written by {@link effectNote} (always last). */
const NOTE_PATTERN = /<div class="ol-shapeshift-note">[\s\S]*$/;

/**
 * The form a shapeshift payload was made from, as {@link describeForm} gave it
 * then. A payload saved before it kept that falls back to the form actor as it is
 * now; null when that is gone too.
 * @param {object} payload
 * @returns {object|null}
 */
function storedForm(payload) {
  const kept = payload?.form;
  // A quick form has scores only, and no sheet to fall back to.
  if ( payload?.quick ) return describeQuickForm({ name: payload.formName, attributes: kept?.attributes ?? {}, token: payload.token ?? null });
  if ( kept?.attributes && kept?.speed ) {
    return {
      uuid: payload.formUuid,
      name: payload.formName,
      type: payload.formType,
      attributes: kept.attributes,
      highest: kept.highest ?? { key: "", label: "", score: 0 },
      speed: kept.speed,
      hpMax: payload.hpMax ?? null,
      token: payload.token
    };
  }
  const actor = payload?.formUuid ? foundry.utils.fromUuidSync(payload.formUuid, { strict: false }) : null;
  return (actor && SHAPESHIFT_FORM_TYPES.includes(actor.type)) ? describeForm(actor) : null;
}

/**
 * Work a Shapeshift out again for the actor as it is NOW, and save what changed
 * on its effect. The borrowed shape, power level and Alteration score stay; what
 * depends on the actor's own scores and feats is redone: which Alteration applies,
 * and which movement modes are its own.
 * @param {Actor} actor
 * @param {string|null} [alterationPick]  "own" | "form" to settle the choice of
 *   Alteration; null keeps the form's when it applied before, else the higher one.
 * @returns {Promise<object|null>}  The choice of Alteration there is to make
 *   ({own, form, pick, stamp, shape}), or null when there is none.
 */
async function refit(actor, alterationPick = null) {
  const effect = shapeshiftEffect(actor);
  const payload = effect?.flags?.openlegend?.shapeshift;
  const form = storedForm(payload);
  if ( !form ) return null;
  const kept = ((payload.attributes?.alteration ?? null) !== null) ? "form" : "";
  // A Polymorph is worked out from the actor's own scores (none drops by more
  // than the level allows), and its max HP from them too: both are redone.
  const polymorph = isPolymorph(payload);
  const plan = planFor(payload.kind, actor, form, {
    powerLevel: payload.powerLevel,
    alteration: payload.alteration,
    alterationPick: alterationPick ?? kept
  });
  const borrowed = borrowedSummary(payload.items);
  const note = effectNote(form, plan, planLines(actor, form, plan, { borrowed }));
  const changes = { attributes: plan.attributes, speed: plan.speed };
  if ( polymorph ) changes.hpMax = plan.hpMax;
  await effect.update({
    description: `${String(effect.description ?? "").replace(NOTE_PATTERN, "")}${note}`,
    "flags.openlegend.shapeshift": changes
  });
  return plan.alterationChoice ? { ...plan.alterationChoice, stamp: payload.stamp, shape: form.name } : null;
}

/**
 * Ask which Alteration applies while shapeshifted, when the actor and the
 * borrowed shape both have one.
 * @param {Actor} actor
 * @param {{own: number, form: number, pick: string, shape: string}} choice
 * @returns {Promise<"own"|"form"|null>}  Null when dismissed.
 */
async function promptAlterationChoice(actor, choice) {
  const radio = (value, label) => `
        <label class="checkbox"><input type="radio" name="alterationPick" value="${value}"${choice.pick === value ? " checked" : ""}/> <span>${escape(label)}</span></label>`;
  const picked = await OpenLegendDialog.wait({
    window: { title: `Shapeshift — ${actor.name}`, icon: "fa-solid fa-paw" },
    classes: ["openlegend", "ol-defense-report", "ol-shapeshift-dialog"],
    position: { width: 460 },
    content: `
    <p class="ol-shapeshift-intro"><strong>${escape(actor.name)}</strong> changed form while shapeshifted into
      <strong>${escape(choice.shape)}</strong>. The Shapeshift stays on.</p>
    <div class="form-group ol-shapeshift-alteration">
      <label>Alteration While Shifted</label>
      <div class="form-fields">${radio("own", `${actor.name}'s own (${choice.own})`)}${radio("form", `${choice.shape}'s (${choice.form})`)}
      </div>
      <p class="hint">Both forms have an Alteration score: choose the one that applies while shapeshifted.</p>
    </div>`,
    rejectClose: false,
    buttons: [
      { action: "choose", label: "Choose", icon: "fas fa-check", default: true,
        callback: (event, button) => button.form.querySelector('input[name="alterationPick"]:checked')?.value ?? null },
      { action: "cancel", label: "Keep As Is", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  return ["own", "form"].includes(picked) ? picked : null;
}

/**
 * Re-fit an actor's Shapeshift after it changed Alternate Form: the boon stays
 * on, and what depends on the actor's own scores and feats is worked out again
 * for the form it is in now (see {@link refit}). When both the new form and the
 * borrowed shape have an Alteration score, the choice between them is asked
 * again. The question is asked outside the actor's queue, so the Shapeshift can
 * still be ended while it is open.
 * @param {Actor} actor
 * @returns {Promise<void>}  Resolves once the answer, if one was needed, is applied.
 */
export async function refitShapeshift(actor) {
  if ( !shapeshiftEffect(actor) ) return;
  const choice = await enqueue(actor, () => refit(actor));
  if ( !choice ) return;
  const pick = await promptAlterationChoice(actor, choice);
  if ( !pick || (pick === choice.pick) ) return;
  // Only if the actor still wears the shape the question was about.
  await enqueue(actor, async () => {
    if ( shapeshiftPayload(actor)?.stamp === choice.stamp ) await refit(actor, pick);
  });
}

/**
 * End an actor's Shapeshift: remove the effect(s) that carry one. The delete hook
 * gives the token its look back and carries the damage taken over.
 * @param {Actor} actor
 * @returns {Promise<boolean>}  Whether there was a Shapeshift to end.
 */
export async function endShapeshift(actor) {
  if ( !actor ) return false;
  if ( !game.user?.isGM && !actor.isOwner ) {
    ui.notifications?.warn("You don't have permission to end this actor's Shapeshift.");
    return false;
  }
  // The shape the actor wears is the one ended: under both a Polymorph and a
  // Shapeshift that is the Polymorph, and the Shapeshift then shows again.
  const polymorph = isPolymorph(shapeshiftPayload(actor));
  const ending = actor.effects.filter(e => {
    const carried = e.flags?.openlegend?.shapeshift;
    return !!carried && (isPolymorph(carried) === polymorph);
  });
  if ( !ending.length ) return false;
  const banes = new Set(ending.map(e => e.flags?.openlegend?.fromBane).filter(Boolean));
  await actor.deleteEmbeddedDocuments("ActiveEffect", ending.map(e => e.id));
  // A bane's effect comes with a copy of the bane on the actor: it goes too.
  const spent = actor.items.filter(i => (i.type === "bane") && banes.has(i.name)
    && !actor.effects.some(e => e.flags?.openlegend?.fromBane === i.name)).map(i => i.id);
  if ( spent.length ) await actor.deleteEmbeddedDocuments("Item", spent);
  await shapeshiftSettled(actor);
  return true;
}

/* -------------------------------------------- */
/*  Hit points and tokens                       */
/* -------------------------------------------- */

/** Damage state read just BEFORE a shapeshift effect changes, by change key. */
const pendingDamage = new Map();

/** The work queued for each actor (by uuid), so two changes never interleave. */
const chains = new Map();

/** Run `work` once everything already queued for the actor is done. */
function enqueue(actor, work) {
  const key = actor.uuid;
  const run = (chains.get(key) ?? Promise.resolve()).then(work).catch(err => {
    console.error("Open Legend | Shapeshift update failed", err);
  });
  chains.set(key, run);
  run.finally(() => { if ( chains.get(key) === run ) chains.delete(key); });
  return run;
}

/**
 * Resolves once the follow-up of the actor's latest shapeshift change (its HP
 * and its tokens) is done.
 * @param {Actor} actor
 * @returns {Promise<void>}
 */
export function shapeshiftSettled(actor) {
  return chains.get(actor?.uuid) ?? Promise.resolve();
}

/**
 * Bring an actor's borrowed items in line with it: the copies its Shapeshift
 * carries (the form's actions and their weapons) are added once per shape, and
 * every borrowed item goes when the actor is no longer shapeshifted, or wears
 * another shape. Runs on the client that changed the effect.
 * @param {Actor} actor
 * @returns {Promise<void>}
 */
async function syncItems(actor) {
  const shift = shapeshiftPayload(actor);
  const made = actor.flags?.openlegend?.[ITEMS_FLAG] ?? "";
  if ( shift && (made === shift.stamp) ) return;        // this shape's were handed out already
  const stale = actor.items.filter(isBorrowedItem).map(i => i.id);
  if ( stale.length ) await actor.deleteEmbeddedDocuments("Item", stale);
  if ( !shift ) {
    if ( made ) await actor.update({ [`flags.openlegend.-=${ITEMS_FLAG}`]: null });
    return;
  }
  const wanted = (Array.isArray(shift.items) ? shift.items : []).filter(i => i?._id && !actor.items.has(i._id));
  // keepId: the copies keep the ids they were given, so the actions' weapon links
  // hold, and so do hotbar macros across a suspended and resumed Shapeshift.
  if ( wanted.length ) await actor.createEmbeddedDocuments("Item", foundry.utils.deepClone(wanted), { keepId: true });
  await actor.update({ [`flags.openlegend.${ITEMS_FLAG}`]: shift.stamp });
}

/** Whether an actor's borrowed items are out of step with it (see {@link syncItems}). */
function itemsOutOfStep(actor) {
  const shift = shapeshiftPayload(actor);
  const made = actor.flags?.openlegend?.[ITEMS_FLAG] ?? "";
  return shift ? (made !== shift.stamp) : (!!made || actor.items.some(isBorrowedItem));
}

/**
 * Bring one token in line with its actor: wearing the borrowed shape's look while
 * the actor is shapeshifted (remembering its own the first time), and its own
 * again otherwise.
 * @param {TokenDocument} token
 * @returns {Promise<void>}
 */
async function syncToken(token) {
  const actor = token?.actor;
  if ( !actor ) return;
  const shift = shapeshiftPayload(actor);
  const prior = token.flags?.openlegend?.[PRIOR_FLAG];
  if ( shift?.token ) {
    if ( prior?.stamp === shift.stamp ) return;            // already wearing this shape
    // The token's own look is read from its STORED data: a token still animating
    // towards a new size or image reports values from somewhere along the way.
    const stored = token._source ?? token;
    const mine = prior ?? { src: stored.texture?.src ?? "", ...tokenLookOf(stored) };
    const changes = tokenLookChanges(shift.token);
    if ( shift.token.src ) changes["texture.src"] = shift.token.src;
    changes[`flags.openlegend.${PRIOR_FLAG}`] = { ...mine, stamp: shift.stamp };
    await token.update(changes);
  } else if ( prior ) {
    const changes = tokenLookChanges(prior);
    if ( prior.src ) changes["texture.src"] = prior.src;
    changes[`flags.openlegend.-=${PRIOR_FLAG}`] = null;
    await token.update(changes);
  }
}

/**
 * Bring every token of an actor in line with it, on every scene (see
 * {@link syncToken}). An unlinked token follows its own copy of the actor.
 * @param {Actor} actor
 * @returns {Promise<void>}
 */
export async function syncShapeshiftTokens(actor) {
  // Only tokens of the world's own scenes: a scene being previewed or cloned
  // registers copies of its tokens with the actor too.
  const tokens = actor.isToken ? [actor.token] : (actor.getDependentTokens?.({ concreteOnly: true }) ?? []);
  for ( const token of tokens ) {
    try { await syncToken(token); }
    catch ( err ) { console.warn(`Open Legend | Could not update the token of ${actor.name} for its Shapeshift`, err); }
  }
}

/** Whether an effect on an actor carries a shapeshift payload. */
function carriesShapeshift(effect) {
  return (effect?.parent instanceof Actor) && !!effect.flags?.openlegend?.shapeshift;
}

/** Whether an update turns a shapeshift on or off, or changes the shape. */
function reshapes(effect, changed) {
  if ( !(effect?.parent instanceof Actor) ) return false;
  if ( foundry.utils.hasProperty(changed, "flags.openlegend.shapeshift") ) return true;
  return carriesShapeshift(effect) && ("disabled" in changed);
}

/**
 * Follow a shapeshift effect that was just created, changed or deleted: carry
 * the damage read before the change onto the max HP the actor has now, hand out
 * (or take back) the borrowed actions, then dress (or undress) its tokens. A
 * creature already at 0 HP stays there.
 */
function follow(actor, key) {
  const before = pendingDamage.get(key);
  pendingDamage.delete(key);
  return enqueue(actor, async () => {
    if ( before ) await carryDamage(actor, before, { floor: (before.value > 0) ? 1 : 0 });
    await syncItems(actor);
    await syncShapeshiftTokens(actor);
  });
}

/**
 * Wire the hooks that follow a shapeshift effect. Each change is followed up on
 * the client of the user who made it, who can therefore write to the actor: a
 * "pre" hook reads the damage taken while the old max HP still stands, the
 * matching hook carries it over.
 */
export function registerShapeshiftHooks() {
  const mine = userId => userId === game.user?.id;

  Hooks.on("preCreateActiveEffect", effect => {
    if ( carriesShapeshift(effect) ) pendingDamage.set(`create:${effect.parent.uuid}`, damageStateOf(effect.parent));
  });
  Hooks.on("createActiveEffect", (effect, options, userId) => {
    if ( mine(userId) && carriesShapeshift(effect) ) follow(effect.parent, `create:${effect.parent.uuid}`);
  });

  Hooks.on("preUpdateActiveEffect", (effect, changed) => {
    if ( reshapes(effect, changed) ) pendingDamage.set(effect.uuid, damageStateOf(effect.parent));
  });
  Hooks.on("updateActiveEffect", (effect, changed, options, userId) => {
    if ( mine(userId) && reshapes(effect, changed) ) follow(effect.parent, effect.uuid);
  });

  Hooks.on("preDeleteActiveEffect", effect => {
    if ( carriesShapeshift(effect) ) pendingDamage.set(effect.uuid, damageStateOf(effect.parent));
  });
  Hooks.on("deleteActiveEffect", (effect, options, userId) => {
    if ( !mine(userId) || !carriesShapeshift(effect) ) return;
    const actor = effect.parent;
    const { formName } = effect.flags.openlegend.shapeshift;
    const was = isPolymorph(effect.flags.openlegend.shapeshift) ? "polymorphed" : "shapeshifted";
    follow(actor, effect.uuid).then(() => {
      // Another shape may remain: a Shapeshift under the Polymorph that just ended.
      const left = shapeshiftPayload(actor);
      const now = left
        ? `it is ${isPolymorph(left) ? "still polymorphed" : "shapeshifted"} into <strong>${escape(left.formName || "another form")}</strong>.`
        : "attributes, speed, hit points and token are back to normal.";
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="ol-boon-applied"><strong>${escape(actor.name)}</strong> is no longer ${was}${formName ? ` into <strong>${escape(formName)}</strong>` : ""}: ${now}</div>`
      });
    });
  });

  // A shapeshifted actor that changes Alternate Form stays shapeshifted.
  Hooks.on("openlegend.formSwitched", actor => { refitShapeshift(actor); });

  // A token placed while its actor is shapeshifted takes the borrowed shape too.
  Hooks.on("createToken", (token, options, userId) => {
    if ( !mine(userId) || !token.actor || !shapeshiftPayload(token.actor) ) return;
    enqueue(token.actor, () => syncToken(token));
  });

  // Safety net, on the active GM's client: a token out of step with its actor
  // (the client that started or ended the Shapeshift went away mid-way, or the
  // token sat on a scene that user could not write to) is put right when its
  // scene is shown.
  Hooks.on("canvasReady", () => {
    if ( game.users?.activeGM !== game.user ) return;
    for ( const token of (canvas?.scene?.tokens ?? []) ) {
      if ( !token.actor ) continue;
      const prior = token.flags?.openlegend?.[PRIOR_FLAG];
      const shift = shapeshiftPayload(token.actor);
      const inStep = shift?.token ? (prior?.stamp === shift.stamp) : !prior;
      if ( !inStep ) enqueue(token.actor, () => syncToken(token));
      // An unlinked token's own copy of the actor, for its borrowed actions.
      if ( !token.isLinked && itemsOutOfStep(token.actor) ) enqueue(token.actor, () => syncItems(token.actor));
    }
  });
  // The same for borrowed actions left on (or missing from) an actor in the sidebar.
  Hooks.once("ready", () => {
    if ( game.users?.activeGM !== game.user ) return;
    for ( const actor of game.actors ) {
      if ( itemsOutOfStep(actor) ) enqueue(actor, () => syncItems(actor));
    }
  });
}

/* -------------------------------------------- */
/*  Settings menu                               */
/* -------------------------------------------- */

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * "Shapeshift & Polymorph Forms Folder" settings menu. A player picks their own folder; a GM
 * gets one row per user.
 */
export class OpenLegendShapeshiftFolderConfig extends HandlebarsApplicationMixin(ApplicationV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    id: "openlegend-shapeshift-folder-config",
    classes: ["openlegend", "ol-defense-report", "ol-dialog", "ol-shapeshift-folder-config"],
    tag: "form",
    window: { title: "Shapeshift & Polymorph Forms Folder", icon: "fas fa-paw", contentClasses: ["standard-form"] },
    position: { width: 480 },
    form: { handler: OpenLegendShapeshiftFolderConfig.#onSubmit, closeOnSubmit: true }
  };

  /** @override */
  static PARTS = {
    body: { template: "systems/tomucatos-open-legend-rpg-system/templates/apps/shapeshift-folder-config.html" }
  };

  /** The full path of a folder ("Shapeshift Forms / Ana"). */
  static #path(folder) {
    return [...folder.ancestors].reverse().concat(folder).map(f => f.name).join(" / ");
  }

  /**
   * The Actors folders `user` may pick. A GM picks among all of them. A player
   * picks among the folders made for them and the ones they can see into — never
   * another player's private folder.
   */
  static #choices(user, current) {
    const folders = game.folders.filter(f => f.type === "Actor");
    const allowed = game.user.isGM ? folders : folders.filter(f =>
      (f.id === current?.id)
      || (f.getFlag(SYSTEM_ID, "shapeshiftOwner") === user.id)
      || game.actors.some(a => (a.folder?.id === f.id) && a.testUserPermission(user, "LIMITED")));
    return allowed
      .map(f => ({ id: f.id, label: OpenLegendShapeshiftFolderConfig.#path(f), selected: f.id === current?.id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /** @override */
  async _prepareContext() {
    const users = game.user.isGM ? game.users.contents : [game.user];
    return {
      isGM: game.user.isGM,
      rows: users.map(user => {
        const current = userShapeshiftFolder(user);
        return {
          id: user.id,
          name: user.name,
          forms: current ? formsIn(current).length : 0,
          hasFolder: !!current,
          choices: OpenLegendShapeshiftFolderConfig.#choices(user, current)
        };
      })
    };
  }

  /** @override — the folder pickers are searchable boxes. */
  _onRender(context, options) {
    super._onRender?.(context, options);
    for ( const select of this.element.querySelectorAll("select") ) searchableSelect(select);
  }

  /** Save each row's folder on its user (a player can only write their own). */
  static async #onSubmit(event, form, formData) {
    const picks = foundry.utils.expandObject(formData.object).folder ?? {};
    for ( const [userId, picked] of Object.entries(picks) ) {
      const folderId = (picked === "none") ? "" : picked;
      const user = game.users.get(userId);
      if ( !user || (!game.user.isGM && (user.id !== game.user.id)) ) continue;
      if ( (user.getFlag(SYSTEM_ID, FOLDER_FLAG) ?? "") === folderId ) continue;
      await user.setFlag(SYSTEM_ID, FOLDER_FLAG, folderId);
    }
    // Open Shapeshift action sheets list the forms of the folder: refresh them.
    for ( const app of foundry.applications.instances.values() ) {
      if ( app.document?.type === "action" ) app.render();
    }
  }
}
