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
 * A shapeshifted character can still change Alternate Form (module/forms.mjs).
 * The Shapeshift stays on: the token keeps the borrowed shape's look (the new
 * form's goes to the look the token remembers, for afterwards), and the payload
 * is worked out again against the new form's own scores and feats — its
 * Alteration and its own movement modes may differ — asking once more which
 * Alteration applies when both have one (see {@link refitShapeshift}).
 */
import { tokenLookOf, tokenLookChanges, damageStateOf, carryDamage, BORROWED_LOOK_FLAG, BORROWED_ITEM_FLAG, isBorrowedItem } from "./forms.mjs";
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

/**
 * The effect that has the actor shapeshifted: its own, enabled effect carrying a
 * shapeshift payload. Reads stored data only, so it is safe to call while the
 * actor is still preparing its data.
 * @param {Actor} actor
 * @returns {ActiveEffect|null}
 */
export function shapeshiftEffect(actor) {
  for ( const effect of (actor?.effects ?? []) ) {
    if ( effect.disabled ) continue;
    const payload = effect.flags?.openlegend?.shapeshift;
    if ( payload && (typeof payload === "object") ) return effect;
  }
  return null;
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
function actionsLine({ actions = [], weapons = 0 } = {}) {
  const extra = weapons ? ` (with ${weapons} weapon${weapons === 1 ? "" : "s"} they use)` : "";
  return { label: "Actions", text: `${actions.join(" · ")}${extra}; removed with the boon` };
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
 * speed. A mode the target has of its own (a feat) is kept, at the new speed.
 *
 * Nothing here is refused: a form stronger than the invoker's Alteration score
 * allows, or a movement mode the level does not reach, is reported in `warnings`
 * for the people at the table to rule on.
 * @param {Actor} target
 * @param {object} form            From {@link describeForm}.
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

  if ( form.highest.score > score ) {
    warnings.push(`${form.name}'s highest attribute (${form.highest.label} ${form.highest.score}) is above the Alteration score of ${score}.`);
  }

  const speed = { value: form.speed.value, climb: 0, fly: 0, swim: 0 };
  const modes = [];
  for ( const mode of MOVEMENT_MODES ) {
    const theirs = form.speed[mode.key];
    if ( cfg[mode.native]?.(target) ) {          // the target's own: kept, at the new speed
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

  return { powerLevel: pl, alteration: score, attributes, alterationChoice, speed, modes, hpMax: form.hpMax, warnings };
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
  if ( plan.hpMax !== null ) return { value: plan.hpMax, note: `${form.name}'s max HP` };
  const derived = !["npc", "boss", "minion", "mount"].includes(target.type);
  if ( !derived ) {
    return { value: wholeNumber(target._source?.system?.health?.max), note: "set on the sheet, unchanged" };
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
 * @param {object} form   From {@link describeForm}.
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
    return (from === to) ? `${labels[key] ?? key} ${to}` : `${labels[key] ?? key} ${from} → ${to}`;
  };
  const lines = [];

  const gained = SHAPESHIFT_GAINED.filter(key => plan.attributes[key] !== null).map(change);
  if ( gained.length ) lines.push({ label: "Attributes", text: gained.join(" · ") });

  const others = extraordinary.filter(key => (key !== "alteration") && (plan.attributes[key] !== null));
  const changed = others.filter(key => nativeScore(target, key) !== plan.attributes[key]).map(change);
  if ( "alteration" in (target.system?.attributes ?? {}) ) {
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

  const modes = plan.modes.map(m => `${m.label} ${m.speed}'${m.halved ? " (half)" : ""}`);
  lines.push({ label: "Speed", text: [`${plan.speed.value}'`, ...modes].join(" · ") });

  const hp = plannedMaxHp(target, form, plan);
  lines.push({ label: "Max HP", text: `${hp.value} (${hp.note}); damage taken carries over` });

  const t = form.token;
  lines.push({ label: "Token", text: `${form.name}'s image, size ${t.width} × ${t.height}` });
  if ( borrowed?.actions?.length ) lines.push(actionsLine(borrowed));
  return lines;
}

/* -------------------------------------------- */
/*  The grant dialog                            */
/* -------------------------------------------- */

/** The boon's power levels (its power-effect breakpoints), lowest first. */
function boonLevels(boon) {
  const levels = (boon?.system?.powerEffects ?? [])
    .map(pe => Math.floor(Number(pe.powerLevel)))
    .filter(l => Number.isFinite(l) && (l >= MIN_PL) && (l <= MAX_PL));
  const unique = [...new Set(levels)].sort((a, b) => a - b);
  return unique.length ? unique : Array.from({ length: MAX_PL - MIN_PL + 1 }, (_, i) => MIN_PL + i);
}

/**
 * Ask what the target shapeshifts into. The power level and the Alteration score
 * are asked for too, unless given: an action's roll decides the level, and the
 * invoker's own score is the Alteration.
 * @param {object} config
 * @param {Actor} config.target
 * @param {Item} config.boon
 * @param {Array<object>} config.forms         From {@link shapeshiftForms}.
 * @param {number|null} [config.powerLevel]    A decided level, or null to ask.
 * @param {number|null} [config.alteration]    A decided score, or null to ask.
 * @param {string} [config.alterationOf]       Whose score that is, for the hint.
 * @param {string} [config.formUuid]           The form to offer first.
 * @param {boolean} [config.copyActions]       Whether "also take its actions" starts ticked.
 * @returns {Promise<{formUuid: string, powerLevel: number, alteration: number, alterationPick: string, copyActions: boolean}|null>}
 */
async function promptShapeshift({ target, boon, forms, powerLevel = null, alteration = null, alterationOf = "", formUuid = "", copyActions = false }) {
  const uid = foundry.utils.randomID();
  const id = key => `ol-shapeshift-${uid}-${key}`;
  const stats = new Map();
  const statsOf = uuid => {
    if ( !stats.has(uuid) ) {
      const doc = foundry.utils.fromUuidSync(uuid, { strict: false });
      stats.set(uuid, doc ? describeForm(doc) : null);
    }
    return stats.get(uuid);
  };

  const levels = boonLevels(boon);
  const fixedLevel = powerLevel ? Math.min(MAX_PL, Math.max(MIN_PL, Math.floor(Number(powerLevel)))) : null;
  const ownAlteration = nativeScore(target, "alteration");
  const startLevel = fixedLevel ?? levels[0];
  const startAlteration = (alteration !== null) ? wholeNumber(alteration) : Math.max(startLevel, ownAlteration);
  const initialForm = forms.some(f => f.uuid === formUuid) ? formUuid : forms[0].uuid;

  const levelField = (fixedLevel !== null)
    ? `<span class="ol-shapeshift-fixed">${fixedLevel}</span><input type="hidden" name="powerLevel" value="${fixedLevel}"/>`
    : `<select id="${id("pl")}" name="powerLevel">${levels.map(l =>
        `<option value="${l}"${l === startLevel ? " selected" : ""}>Power level ${l}</option>`).join("")}</select>`;
  const alterationField = (alteration !== null)
    ? `<span class="ol-shapeshift-fixed">${startAlteration}</span><input type="hidden" name="alteration" value="${startAlteration}"/>`
    : `<input id="${id("alteration")}" type="number" name="alteration" value="${startAlteration}" min="0" max="10" step="1"/>`;
  const alterationHint = (alteration !== null)
    ? `${alterationOf ? `${escape(alterationOf)}'s score, from the invocation` : "From the invocation"}. The new form's highest attribute should not be above it.`
    : "The invoker's Alteration score. The new form's highest attribute should not be above it.";

  const folders = [...new Set(forms.map(f => f.folder))];
  const option = f => {
    const s = statsOf(f.uuid);
    const top = s?.highest?.score ? `, highest ${s.highest.label} ${s.highest.score}` : "";
    return `<option value="${escape(f.uuid)}"${f.uuid === initialForm ? " selected" : ""}>${escape(f.name)} (${escape(f.typeLabel)}${escape(top)})</option>`;
  };
  const formOptions = (folders.length > 1)
    ? folders.map(name => `<optgroup label="${escape(name || "Other")}">${forms.filter(f => f.folder === name).map(option).join("")}</optgroup>`).join("")
    : forms.map(option).join("");

  const content = `
    <p class="ol-shapeshift-intro"><strong>${escape(target.name)}</strong> takes the shape of a creature from the
      Shapeshift forms folder until the boon is removed. Everything goes back to normal then.</p>
    <div class="form-group">
      <label${fixedLevel === null ? ` for="${id("pl")}"` : ""}>Power Level</label>
      <div class="form-fields">${levelField}</div>
      <p class="hint" data-level-hint></p>
    </div>
    <div class="form-group">
      <label${alteration === null ? ` for="${id("alteration")}"` : ""}>Alteration Score</label>
      <div class="form-fields">${alterationField}</div>
      <p class="hint">${alterationHint}</p>
    </div>
    <div class="form-group">
      <label for="${id("form")}">New Form</label>
      <div class="form-fields">
        <select id="${id("form")}" name="formUuid">${formOptions}</select>
      </div>
    </div>
    <div class="form-group ol-shapeshift-alteration" data-alteration-row hidden>
      <label>Alteration While Shifted</label>
      <div class="form-fields">
        <label class="checkbox"><input type="radio" name="alterationPick" value="own"/> <span data-alteration-own></span></label>
        <label class="checkbox"><input type="radio" name="alterationPick" value="form"/> <span data-alteration-form></span></label>
      </div>
      <p class="hint">Both forms have an Alteration score: choose the one that applies while shapeshifted.</p>
    </div>
    <div class="form-group ol-shapeshift-actions">
      <label for="${id("actions")}">Actions</label>
      <div class="form-fields">
        <label class="checkbox" for="${id("actions")}">
          <input id="${id("actions")}" type="checkbox" name="copyActions"${copyActions ? " checked" : ""}/>
          <span>Also take the new form's actions</span>
        </label>
      </div>
      <p class="hint" data-actions-hint></p>
    </div>
    <dl class="ol-shapeshift-preview" data-preview></dl>
    <ul class="ol-shapeshift-warnings" data-warnings hidden></ul>`;

  const read = root => {
    const field = name => root.querySelector(`[name="${name}"]`);
    return {
      formUuid: field("formUuid")?.value ?? "",
      powerLevel: Math.floor(Number(field("powerLevel")?.value) || MIN_PL),
      alteration: wholeNumber(field("alteration")?.value),
      alterationPick: root.querySelector('input[name="alterationPick"]:checked')?.value ?? "",
      copyActions: !!field("copyActions")?.checked && !field("copyActions")?.disabled
    };
  };

  const picked = await OpenLegendDialog.wait({
    window: { title: `${boon.name} — ${target.name}`, icon: "fa-solid fa-paw" },
    classes: ["openlegend", "ol-defense-report", "ol-shapeshift-dialog"],
    // A set width, so the hints and warnings wrap instead of stretching the dialog.
    position: { width: 500 },
    content,
    rejectClose: false,
    render: (event, dialog) => {
      const root = dialog.element;
      for ( const select of root.querySelectorAll("select") ) searchableSelect(select);
      const levelHint = root.querySelector("[data-level-hint]");
      const alterationRow = root.querySelector("[data-alteration-row]");
      const preview = root.querySelector("[data-preview]");
      const warnings = root.querySelector("[data-warnings]");
      const actionsBox = root.querySelector('input[name="copyActions"]');
      const actionsHint = root.querySelector("[data-actions-hint]");
      let pickFor = null;      // the form the Alteration choice was last offered for

      const refresh = () => {
        const now = read(root);
        const form = statsOf(now.formUuid);
        levelHint.textContent = levelSummary(Math.min(MAX_PL, Math.max(MIN_PL, now.powerLevel)));
        if ( !form ) {
          preview.replaceChildren();
          warnings.hidden = true;
          alterationRow.hidden = true;
          actionsBox.disabled = true;
          actionsHint.textContent = "";
          return;
        }
        // The form's actions: offered only when it has some.
        const count = form.actions.length;
        actionsBox.disabled = !count;
        actionsHint.textContent = !count
          ? `${form.name} has no actions to take.`
          : `${form.name} has ${count} action${count === 1 ? "" : "s"}. Ticked, ${count === 1 ? "it is" : "they are"} added to ${target.name}'s Actions tab`
            + `${form.actionWeapons ? `, with the weapon${form.actionWeapons === 1 ? "" : "s"} ${count === 1 ? "it uses" : "they use"}` : ""}, marked as the Shapeshift's, and removed with the boon.`;
        now.copyActions = now.copyActions && !!count;
        // The choice of Alteration starts on the higher score, anew for each form.
        if ( pickFor !== now.formUuid ) {
          for ( const radio of root.querySelectorAll('input[name="alterationPick"]') ) radio.checked = false;
          now.alterationPick = "";
          pickFor = now.formUuid;
        }
        const plan = shapeshiftPlan(target, form, now);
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
      refresh();
    },
    buttons: [
      // An object, so the answer can never be mistaken for a button's name.
      { action: "shift", label: "Shapeshift", icon: "fas fa-paw", default: true,
        callback: (event, button) => read(button.form) },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  if ( !picked || (typeof picked !== "object") || !picked.formUuid ) return null;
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
  return `<div class="ol-shapeshift-note">
    <p><i class="fas fa-paw"></i> <strong>Shapeshifted into ${escape(form.name)}</strong> (power level ${plan.powerLevel}, Alteration ${plan.alteration})</p>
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
  if ( !forms.length ) {
    ui.notifications?.warn("No Shapeshift forms to choose from. File NPC or character sheets in your Shapeshift forms folder (system settings: Shapeshift Forms Folder).");
    return false;
  }

  // Granting it again re-shapes the target: the earlier answer about the actions
  // is the one offered.
  const worn = shapeshiftPayload(actor);
  const picked = await promptShapeshift({
    target: actor, boon, forms, formUuid,
    copyActions: Array.isArray(worn?.items) && (worn.items.length > 0),
    powerLevel: powerLevel || null,
    alteration: ((alteration === null) || (alteration === undefined) || !Number.isFinite(Number(alteration))) ? null : Number(alteration),
    alterationOf: invoker?.name ?? ""
  });
  if ( !picked ) return false;
  const formActor = await fromUuid(picked.formUuid).catch(() => null);
  if ( !formActor || !SHAPESHIFT_FORM_TYPES.includes(formActor.type) ) {
    ui.notifications?.warn("That form no longer exists.");
    return false;
  }

  const form = describeForm(formActor);
  const plan = shapeshiftPlan(actor, form, picked);
  const stamp = foundry.utils.randomID();   // tells one shape from the next, on the token and the borrowed items
  // The form's actions, when asked for: copies marked as this shape's.
  const items = picked.copyActions
    ? borrowedItemData(formActor, { stamp, formName: form.name, formUuid: form.uuid })
    : [];
  const borrowed = borrowedSummary(items);
  const lines = planLines(actor, form, plan, { borrowed });
  const payload = {
    stamp,
    formUuid: form.uuid,
    formName: form.name,
    formType: form.type,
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

  const existing = actor.effects.find(e => e.flags?.openlegend?.shapeshift || (e.flags?.openlegend?.fromBoon === boon.name));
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
  const plan = shapeshiftPlan(actor, form, {
    powerLevel: payload.powerLevel,
    alteration: payload.alteration,
    alterationPick: alterationPick ?? kept
  });
  const borrowed = borrowedSummary(payload.items);
  const note = effectNote(form, plan, planLines(actor, form, plan, { borrowed }));
  await effect.update({
    description: `${String(effect.description ?? "").replace(NOTE_PATTERN, "")}${note}`,
    "flags.openlegend.shapeshift": { attributes: plan.attributes, speed: plan.speed }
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
  const ids = actor.effects.filter(e => e.flags?.openlegend?.shapeshift).map(e => e.id);
  if ( !ids.length ) return false;
  await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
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
    const formName = effect.flags.openlegend.shapeshift.formName;
    follow(actor, effect.uuid).then(() => {
      if ( shapeshiftEffect(actor) ) return;               // still shapeshifted by another effect
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="ol-boon-applied"><strong>${escape(actor.name)}</strong> is no longer shapeshifted${formName ? ` into <strong>${escape(formName)}</strong>` : ""}: attributes, speed, hit points and token are back to normal.</div>`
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
 * "Shapeshift Forms Folder" settings menu. A player picks their own folder; a GM
 * gets one row per user.
 */
export class OpenLegendShapeshiftFolderConfig extends HandlebarsApplicationMixin(ApplicationV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    id: "openlegend-shapeshift-folder-config",
    classes: ["openlegend", "ol-defense-report", "ol-dialog", "ol-shapeshift-folder-config"],
    tag: "form",
    window: { title: "Shapeshift Forms Folder", icon: "fas fa-paw", contentClasses: ["standard-form"] },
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
