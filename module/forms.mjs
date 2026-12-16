/**
 * Alternate Forms (SRD: Alternate Form feat) — implemented as IN-PLACE form swaps on
 * a SINGLE actor / token. A "form" is a stored snapshot of the choices that differ
 * between personae: attribute values, and the feat, action, perk and flaw items
 * (the feat: "each form is treated as a completely different character for
 * mechanical purposes — possessing different attributes, feats, perks, flaws").
 * Switching forms writes the target form's attributes onto the actor and replaces
 * those items; the actor and everything else (inventory, the actor's own name and
 * picture) stay the same. An alternate form has a name and images of its own, and
 * a switch gives the actor's TOKEN the new form's token image and name (see
 * {@link applyFormToToken}).
 *
 * Storage (all in flags — no schema/template.json change):
 *   flags.openlegend.forms      Array<{ id, name, attributes, items, perksFlaws }>
 *   flags.openlegend.activeForm The id of the currently-loaded form.
 *
 * A form entry also carries its own imagery: `img` (portrait), `tokenImg` and,
 * once token settings have been saved for any form, `token` — how the form's
 * token looks (X / Y / Z size, image fit, anchor, scale, mirroring, opacity; see
 * {@link normalizeTokenLook}).
 *
 * `perksFlaws: true` marks a form whose `items` hold its OWN perks and flaws. Forms
 * saved while perks and flaws were still shared by all forms lack it; they are
 * given a copy of the actor's (see {@link ensureFormPerksFlaws}).
 *
 * forms[0] is always the permanent "Main Character" (id "main"). Additional entries
 * are alternate forms. Damage TAKEN is carried across a switch (current HP is
 * re-expressed against the new form's max). A character's max HP and defenses are
 * derived from the (swapped) attributes; an NPC's are numbers the GM sets, so each
 * of an NPC's forms keeps its own (`profile.hpMax` and `profile.defenses`, see
 * {@link storesFormStats}) and a switch writes the target's onto the actor. Per
 * the feat, a switch never drops HP below 1 — the shortfall is banked in
 * flags.openlegend.formHpExcess so the true damage total survives switching back
 * (no HP refund from the floor).
 */

/** The id of the permanent base form. */
export const MAIN_FORM_ID = "main";

/** The compendium base name of the feat that unlocks alternate forms. */
export const ALTERNATE_FORM_FEAT = "Alternate Form (I - II)";

/** Item types that belong to a form (swapped on switch). Everything else is shared. */
export const SWAP_ITEM_TYPES = ["feat", "action", "perk", "flaw"];

/** The form-owned item types that every form shared until forms got their own. */
export const PERK_FLAW_TYPES = ["perk", "flaw"];

/** Whether a serialized/live item is the Alternate Form feat (matched by baseName). */
function isAlternateFormFeat(item) {
  const sys = item?.system ?? {};
  return (item?.type === "feat") && ((sys.baseName || item.name) === ALTERNATE_FORM_FEAT);
}

/**
 * Whether the actor currently has the Alternate Form feat in its LOADED items (i.e.
 * the active form holds it). Used to decide whether the feat is selectable on this
 * form (you take it on Main, not on a secondary form).
 * @param {Actor} actor
 * @returns {boolean}
 */
export function activeFormHasFeat(actor) {
  return (actor?.items ?? []).some(isAlternateFormFeat);
}

/**
 * Whether ANY of the actor's forms grants alternate-form capability — the live items
 * OR any stored form's serialized items. This is what gates the form bar, so switching
 * to a secondary form that lacks the feat doesn't strand you (you can still switch back
 * to a form that has it).
 * @param {Actor} actor
 * @returns {boolean}
 */
export function hasAlternateFormFeat(actor) {
  if ( activeFormHasFeat(actor) ) return true;
  const stored = actor?.flags?.openlegend?.forms;
  if ( !Array.isArray(stored) ) return false;
  return stored.some(f => (f.items ?? []).some(isAlternateFormFeat));
}

/**
 * A blank attribute map (every attribute at 0), used to seed a new empty form so the
 * actor's attribute keys all exist after a switch.
 * @param {Actor} actor
 * @returns {object}
 */
function blankAttributes(actor) {
  const out = {};
  for ( const key of Object.keys(actor.system?.attributes ?? {}) ) out[key] = { value: 0 };
  return out;
}

/** The defenses an NPC's forms each keep for themselves (see {@link storesFormStats}). */
export const FORM_DEFENSES = ["guard", "toughness", "resolve"];

/**
 * Whether each of this actor's forms keeps its OWN max HP and defenses. True for
 * NPCs: those are numbers the GM types in (`system.health.max`,
 * `system.defenses.*.value`), not derived from the attributes, so without per-form
 * values every form would share them — and the feat makes each form a different
 * character mechanically. Characters derive both from the swapped attributes and
 * store nothing.
 * @param {Actor} actor
 * @returns {boolean}
 */
export function storesFormStats(actor) {
  return actor?.type === "npc";
}

/** The actor's stored (GM-set, unreduced) max HP — the ACTIVE form's, for an NPC. */
function storedHpMax(actor) {
  return Math.max(0, Number(actor?._source?.system?.health?.max ?? actor?.system?.health?.max ?? 0) || 0);
}

/**
 * A form's own max HP, or null when it has none: a character's form (derived), or an
 * NPC form saved before forms kept their own HP that the world migration did not
 * reach (e.g. one imported from an old export). A form without one leaves the
 * actor's max HP as it is when switched to, and picks it up from there.
 * @param {object} form   A form entry from {@link getForms}.
 * @returns {number|null}
 */
export function formHpMax(form) {
  const raw = form?.profile?.hpMax;
  if ( (raw === undefined) || (raw === null) || (raw === "") ) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : null;
}

/** The actor's stored (GM-set) defenses — the ACTIVE form's, for an NPC. */
function storedDefenses(actor) {
  const out = {};
  for ( const key of FORM_DEFENSES ) {
    out[key] = Number(actor?._source?.system?.defenses?.[key]?.value ?? actor?.system?.defenses?.[key]?.value ?? 0) || 0;
  }
  return out;
}

/**
 * A form's own defenses ({guard, toughness, resolve}, only those it has), or null
 * when it has none — for the same reasons as {@link formHpMax}, and with the same
 * result: a defense the form lacks stays as the actor has it.
 * @param {object} form   A form entry from {@link getForms}.
 * @returns {object|null}
 */
export function formDefenses(form) {
  const stored = form?.profile?.defenses;
  if ( !stored || (typeof stored !== "object") ) return null;
  const out = {};
  for ( const key of FORM_DEFENSES ) {
    const raw = stored[key];
    if ( (raw === undefined) || (raw === null) || (raw === "") || !Number.isFinite(Number(raw)) ) continue;
    out[key] = Number(raw);
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Per-form profile fields that are NOT shared between forms: archetype, BASE speed
 * and — for actors whose stats are set by hand ({@link storesFormStats}) — max HP
 * and defenses. (Initiative is fully derived from Agility, so it follows the
 * swapped attributes automatically — nothing to store.) All of them are read from
 * SOURCE (the editable base), never the derived/penalized value. `name` is still
 * captured for reference/labels but is NEVER written back to the actor — the
 * actor's name and portrait are shared identity across all forms.
 * @param {Actor} actor
 * @returns {{name:string, archetype:string, speed:number, hpMax?:number, defenses?:object}}
 */
function currentProfile(actor) {
  const profile = {
    name: actor.name,
    archetype: actor._source?.system?.archetype ?? actor.system?.archetype ?? "",
    speed: Number(actor._source?.system?.speed?.value ?? actor.system?.speed?.value ?? 0)
  };
  if ( storesFormStats(actor) ) {
    profile.hpMax = storedHpMax(actor);
    profile.defenses = storedDefenses(actor);
  }
  // Climb / fly / swim speeds set by hand (NPC and boss sheets) are the form's too:
  // a dragon form flies, the human one does not.
  if ( actor?.hasSpeedOverrides ) profile.speedModes = storedSpeedModes(actor);
  return profile;
}

/** The movement modes whose speed an NPC or boss sheet can set by hand. */
export const SPEED_MODES = ["climb", "fly", "swim"];

/** The actor's stored climb / fly / swim speeds set by hand (null = none) — the ACTIVE form's. */
function storedSpeedModes(actor) {
  const stored = actor?._source?.system?.speed?.override ?? actor?.system?.speed?.override ?? {};
  return Object.fromEntries(SPEED_MODES.map(mode => [mode, speedModeValue(stored[mode])]));
}

/** A hand-set movement speed as stored: a whole number of feet, or null for none. */
export function speedModeValue(value) {
  const feet = Number(value);
  return ((value === null) || (value === "") || !Number.isFinite(feet) || (feet <= 0)) ? null : Math.ceil(feet);
}

/**
 * The updates that give an actor a form's hand-set climb / fly / swim speeds.
 * A form saved before these existed has none stored, and had none: it clears
 * them, rather than keeping those of the form the actor is leaving.
 */
function speedModeUpdates(actor, profile) {
  const updates = {};
  if ( !actor?.hasSpeedOverrides ) return updates;
  for ( const mode of SPEED_MODES ) {
    updates[`system.speed.override.${mode}`] = speedModeValue(profile?.speedModes?.[mode]);
  }
  return updates;
}

/**
 * Plain {key: {value}} snapshot of the actor's attribute scores, read from SOURCE:
 * the scores entered on the sheet, which are what a switch writes back. The
 * prepared values would also carry whatever is laid over them for the moment (an
 * Active Effect, a substituted score, the borrowed attributes of a Shapeshift),
 * and storing those in a form would make them permanent.
 */
function currentAttributes(actor) {
  const out = {};
  const source = actor._source?.system?.attributes ?? {};
  for ( const [key, a] of Object.entries(actor.system?.attributes ?? {}) ) {
    out[key] = { value: Number(source[key]?.value ?? a?.value ?? 0) || 0 };
  }
  return out;
}

/**
 * Item flag (`flags.openlegend.shapeshift`): the item is BORROWED from another
 * creature for as long as a Shapeshift lasts (its actions, and the weapons they
 * use — see module/shapeshift.mjs). A borrowed item belongs to no form: it is
 * never stored in a form's snapshot, and a change of form leaves it on the actor.
 */
export const BORROWED_ITEM_FLAG = "shapeshift";

/** Whether an item (a document, or its serialized data) is borrowed. */
export function isBorrowedItem(item) {
  return !!item?.flags?.openlegend?.[BORROWED_ITEM_FLAG];
}

/** Whether an item is one of the active form's own: swapped when the form changes. */
function isFormOwned(item) {
  return SWAP_ITEM_TYPES.includes(item.type) && !isBorrowedItem(item);
}

/**
 * Serialized data for the actor's current form-owned items (feats, actions, perks
 * and flaws), KEEPING each item's _id so re-entering a form restores its items with the same
 * ids (recreated via {keepId: true}). Stable ids mean external references — hotbar
 * macros, weapon→action links — survive form switches. Items borrowed with a
 * Shapeshift are left out ({@link isBorrowedItem}).
 */
function currentFormItems(actor) {
  return actor.items
    .filter(isFormOwned)
    .map(i => i.toObject());     // includes _id
}

/**
 * Damage currently taken: (effective max − current) + lethal, PLUS any damage hidden
 * by the switch-time 1-HP floor (flags.openlegend.formHpExcess). The feat sets HP to 1
 * when a switch would drop it below 1; the shortfall is stored as excess so the true
 * damage total survives the round trip (otherwise switching away and back would refund
 * the clamped-off damage). Healing while floored reduces true damage through `value`
 * as normal, so the invariant holds without ever touching the flag in-form.
 */
export function damageStateOf(actor) {
  const h = actor.system?.health ?? {};
  const maxBase = Number(h.maxBase ?? h.max ?? 0);
  const lethal = Math.max(0, Number(h.lethal ?? 0));
  const max = Math.max(0, maxBase - lethal);
  const value = Number(h.value ?? 0);
  const excess = Math.max(0, Number(actor.flags?.openlegend?.formHpExcess ?? 0));
  return { damage: Math.max(0, max - value) + excess, lethal, value };
}

/**
 * Re-express damage taken against the max HP the actor has NOW: the second half of
 * any change of shape (an Alternate Form switch, a Shapeshift starting or ending),
 * run once the new max HP is in place. `state` is {@link damageStateOf} as read
 * BEFORE the change.
 *
 * A change that would drop HP below `floor` sets it to `floor` instead, and the
 * damage hidden by that is banked in flags.openlegend.formHpExcess, so changing
 * back does not refund it: true damage = (max − value) + excess, and the excess
 * shrinks by itself as the character heals (healing raises `value` first).
 * @param {Actor} actor
 * @param {{damage: number, lethal: number}} state
 * @param {object} [opts]
 * @param {number} [opts.floor=1]  The lowest HP the change may leave.
 * @returns {Promise<void>}
 */
export async function carryDamage(actor, state, { floor = 1 } = {}) {
  const health = actor.system?.health ?? {};
  const maxBase = Number(health.maxBase ?? health.max ?? 0);
  const carriedLethal = Math.min(Math.max(0, Number(state?.lethal ?? 0)), maxBase);
  const newMax = Math.max(0, maxBase - carriedLethal);
  const rawValue = newMax - Math.max(0, Number(state?.damage ?? 0));
  const newValue = Math.max(floor, rawValue);
  const excess = Math.max(0, newValue - rawValue);
  const unchanged = (Number(health.value ?? 0) === newValue)
    && (Math.max(0, Number(health.lethal ?? 0)) === carriedLethal)
    && (Math.max(0, Number(actor.flags?.openlegend?.formHpExcess ?? 0)) === excess);
  if ( unchanged ) return;
  await actor.update({
    "system.health.value": newValue,
    "system.health.lethal": carriedLethal,
    "flags.openlegend.formHpExcess": excess
  });
}

/**
 * Token flag: the look a token had before it took a BORROWED shape (the Shapeshift
 * boon, see module/shapeshift.mjs), which it gets back when the Shapeshift ends.
 * While it is set, the token wears the borrowed shape and a change of form leaves
 * that alone: the form's image and settings are written into this remembered look
 * instead (see {@link applyFormToToken}), so the token comes out of the Shapeshift
 * looking like the form its actor is in by then.
 */
export const BORROWED_LOOK_FLAG = "shapeshiftPrior";

/**
 * The actor's stored forms, guaranteeing a Main Character entry at index 0 that
 * reflects the actor's CURRENT state when no forms have been created yet. Read-only:
 * does not write to the actor (callers persist via {@link writeForms}).
 * @param {Actor} actor
 * @returns {Array<{id:string,name:string,attributes:object,items:object[]}>}
 */
export function getForms(actor) {
  const stored = actor.flags?.openlegend?.forms;
  if ( Array.isArray(stored) && stored.length ) return foundry.utils.deepClone(stored);
  // No forms yet — the current actor IS the Main Character.
  return [{
    id: MAIN_FORM_ID,
    name: "Main Character",                 // tab label (distinct from profile.name)
    img: actor.img,
    tokenImg: actor.prototypeToken?.texture?.src ?? actor.img,
    profile: currentProfile(actor),         // per-form name/archetype/speed
    attributes: currentAttributes(actor),
    items: currentFormItems(actor),
    perksFlaws: true                        // its items are the actor's own
  }];
}

/** The id of the active form (defaults to Main). */
export function activeFormId(actor) {
  return actor.flags?.openlegend?.activeForm ?? MAIN_FORM_ID;
}

/** Persist the forms array + active id. */
async function writeForms(actor, forms, activeId) {
  await actor.update({
    "flags.openlegend.forms": forms,
    "flags.openlegend.activeForm": activeId
  });
}

/**
 * Snapshot the actor's CURRENT attributes + form-items into the active form entry,
 * returning the updated forms array (not yet persisted).
 * @param {Actor} actor
 * @param {Array} forms
 * @param {string} activeId
 * @returns {Array}
 */
function captureInto(forms, actor, activeId) {
  const idx = forms.findIndex(f => f.id === activeId);
  if ( idx < 0 ) return forms;
  forms[idx] = {
    ...forms[idx],
    // Main's portrait IS the actor's img (the shared sidebar identity), so keep it in
    // sync. Alternate forms own their portrait (`img`, edited via the sheet portrait
    // while that form is active → setFormImage), so preserve what the form holds.
    // tokenImg likewise is edited directly into the form (its own picker).
    img: (forms[idx].id === MAIN_FORM_ID) ? actor.img : (forms[idx].img ?? actor.img),
    tokenImg: forms[idx].tokenImg ?? actor.img,
    profile: currentProfile(actor),         // name / archetype / base speed
    attributes: currentAttributes(actor),
    items: currentFormItems(actor),
    perksFlaws: true                        // the live perks & flaws ARE this form's
  };
  return forms;
}

/**
 * Give the forms saved while perks and flaws were shared by every form their own
 * copy of them, so no form loses what it had. Pure: returns the new forms array and
 * how many items were copied, or null when every form already has its own.
 *
 * The ACTIVE form needs no copy — the live perks and flaws are its own, captured
 * the next time it is saved. Copies get fresh ids: a stored item is told apart from
 * a live one by its id, so two forms must never hold the same one.
 * @param {Array}    forms      An actor's `flags.openlegend.forms`.
 * @param {string}   activeId   The id of the active form.
 * @param {object[]} liveItems  The actor's perk and flaw items, serialized.
 * @param {Function} newId      () → a fresh item id.
 * @returns {{forms: Array, copied: number}|null}
 */
export function withOwnPerksFlaws(forms, activeId, liveItems, newId) {
  if ( !Array.isArray(forms) || !forms.length ) return null;
  if ( forms.every(f => !f || (typeof f !== "object") || f.perksFlaws) ) return null;
  let copied = 0;
  const next = forms.map(form => {
    if ( !form || (typeof form !== "object") || form.perksFlaws ) return form;
    const items = [...(form.items ?? [])];
    if ( (form.id !== activeId) && !items.some(i => PERK_FLAW_TYPES.includes(i?.type)) ) {
      for ( const item of (liveItems ?? []) ) {
        items.push({ ...JSON.parse(JSON.stringify(item)), _id: newId() });
        copied++;
      }
    }
    return { ...form, items, perksFlaws: true };
  });
  return { forms: next, copied };
}

/**
 * Make sure every form of the actor has its own perks and flaws (see
 * {@link withOwnPerksFlaws}), writing the forms when one did not. Runs before
 * anything that shows or loads another form: the world migration reaches most
 * actors, this covers the rest (an import from an old export, a compendium the
 * migration could not open).
 * @param {Actor} actor
 * @returns {Promise<{copied: number}|null>}  Null when nothing was written.
 */
export async function ensureFormPerksFlaws(actor) {
  const stored = actor?.flags?.openlegend?.forms;
  if ( !Array.isArray(stored) || !stored.length ) return null;
  if ( !game.user?.isGM && !actor.isOwner ) return null;
  const live = actor.items.filter(i => PERK_FLAW_TYPES.includes(i.type)).map(i => i.toObject());
  const result = withOwnPerksFlaws(stored, activeFormId(actor), live, () => foundry.utils.randomID());
  if ( !result ) return null;
  await actor.update({ "flags.openlegend.forms": result.forms });
  return { copied: result.copied };
}

/**
 * Switch the actor to the form `targetId`: capture the current form, then load the
 * target's attributes + items onto the actor, carrying damage-taken across.
 * @param {Actor} actor
 * @param {string} targetId
 * @param {object} [opts]
 * @param {boolean} [opts.syncToken=true]  Give the token the new form's image and name.
 * @returns {Promise<boolean>}
 */
export async function switchToForm(actor, targetId, { syncToken = true } = {}) {
  if ( !game.user?.isGM && !actor.isOwner ) {
    ui.notifications?.warn("You don't have permission to change this actor's form.");
    return false;
  }
  const activeId = activeFormId(actor);
  if ( targetId === activeId ) return false;

  // A form saved before forms had their own perks and flaws gets its copy now —
  // before the live ones leave with the current form.
  await ensureFormPerksFlaws(actor);

  let forms = getForms(actor);
  const target = forms.find(f => f.id === targetId);
  if ( !target ) {
    ui.notifications?.warn("That form no longer exists.");
    return false;
  }

  // 1) Capture the current state into the active form.
  forms = captureInto(forms, actor, activeId);

  // 2) Damage carried to the target, computed before mutation.
  const { damage, lethal } = damageStateOf(actor);

  // 3) Replace the form-owned items (feats, actions, perks, flaws): delete the
  //    current ones, recreate the target's. Actions borrowed with a Shapeshift
  //    are not the form's: they stay, whatever form the actor is in.
  const removeIds = actor.items.filter(isFormOwned).map(i => i.id);
  if ( removeIds.length ) await actor.deleteEmbeddedDocuments("Item", removeIds);
  const addItems = foundry.utils.deepClone(target.items ?? []);
  // keepId: restore each item with its stored _id so external references (macros,
  // weapon→action links) survive the switch. Ids are unique per form and the form's
  // items were just deleted, so there's no collision.
  if ( addItems.length ) await actor.createEmbeddedDocuments("Item", addItems, { keepId: true });

  // 4) Write the target's attributes + per-form profile (archetype / base speed;
  //    initiative is derived from Agility, so it follows the attributes). The actor's
  //    NAME and PORTRAIT are shared identity — never swapped, so the Actors directory
  //    entry stays the same character. A form's own name and imagery reach the
  //    TOKEN only (step 6).
  const attrUpdate = {};
  for ( const [key, a] of Object.entries(target.attributes ?? {}) ) {
    attrUpdate[`system.attributes.${key}.value`] = Number(a?.value ?? 0);
  }
  const profile = target.profile ?? {};
  const profileUpdate = {};
  if ( profile.archetype !== undefined ) profileUpdate["system.archetype"] = profile.archetype;
  if ( profile.speed !== undefined ) profileUpdate["system.speed.value"] = Number(profile.speed) || 0;
  Object.assign(profileUpdate, speedModeUpdates(actor, profile));
  // An NPC's max HP and defenses are set by hand, so the target form brings its
  // own. (One the form lacks stays as the actor has it, and is captured with the
  // form next time.)
  if ( storesFormStats(actor) ) {
    const targetHpMax = formHpMax(target);
    if ( targetHpMax !== null ) profileUpdate["system.health.max"] = targetHpMax;
    for ( const [key, value] of Object.entries(formDefenses(target) ?? {}) ) {
      profileUpdate[`system.defenses.${key}.value`] = value;
    }
  }
  await actor.update({
    ...attrUpdate,
    ...profileUpdate,
    "flags.openlegend.forms": forms,
    "flags.openlegend.activeForm": targetId
  });

  // 5) Carry damage onto the new max. Health max is worked out in prepareDerivedData
  //    from what we just wrote (the attributes, or an NPC form's own max HP), so
  //    read it back here.
  //    Per the feat, a switch that would drop HP below 1 sets it to 1 instead — but
  //    the damage hidden by that floor is remembered (formHpExcess), so switching
  //    back doesn't refund it: true damage = (max − value) + excess, and the excess
  //    shrinks naturally as the character heals (healing raises `value` first).
  await carryDamage(actor, { damage, lethal });

  // 6) The token becomes the new form: its token image and its name. Here rather
  //    than in the caller, so every way of changing form (Transform, deleting the
  //    active form, a macro) leaves the token matching the form the actor is in.
  if ( syncToken ) await applyFormToToken(actor);

  // 7) Tell whoever cares that this actor is now another form: a Shapeshift it is
  //    under stays on, and re-fits itself to the form's own scores and feats.
  //    Called on this client only, the one that made the switch.
  Hooks.callAll("openlegend.formSwitched", actor, { from: activeId, to: targetId });

  actor.sheet?.render(false);
  return true;
}

/**
 * Add a new, EMPTY alternate form (blank attributes, no feats, actions, perks or
 * flaws) and switch to
 * it. The current form is captured first so nothing is lost. When `formName` is given
 * (e.g. from the Alternate Form feat's "Form name" choice), it becomes both the tab
 * label AND the form's character name; otherwise an auto label is used.
 * @param {Actor} actor
 * @param {object} [opts]
 * @param {string} [opts.formName]   Name for the new form (tab label + character name).
 * @param {boolean} [opts.switch]    Switch into the new form (default true).
 * @param {string} [opts.featId]     The Alternate Form feat id this form is linked to.
 * @returns {Promise<string|null>}  The new form's id.
 */
export async function addForm(actor, { formName = "", switch: doSwitch = true, featId = "" } = {}) {
  if ( !game.user?.isGM && !actor.isOwner ) return null;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));

  const n = forms.filter(f => f.id !== MAIN_FORM_ID).length + 1;
  const id = foundry.utils.randomID?.() ?? `form-${n}`;
  const label = String(formName || "").trim() || `Alternate Form ${n}`;
  // Empty form: its name = the given form name (or "<actor> (label)"), no archetype,
  // default speed. An NPC's new form starts with the max HP and defenses the NPC has
  // now, for the GM to change on the form's own tab.
  const profile = { name: label || `${actor.name} (Alternate Form ${n})`, archetype: "", speed: 30 };
  if ( storesFormStats(actor) ) {
    profile.hpMax = storedHpMax(actor);
    profile.defenses = storedDefenses(actor);
  }
  // Like its speed, a new form's climb / fly / swim speeds start from scratch: none.
  if ( actor.hasSpeedOverrides ) profile.speedModes = Object.fromEntries(SPEED_MODES.map(mode => [mode, null]));
  const entry = {
    id, name: label, tier: 1, featId,
    img: actor.img,
    tokenImg: actor.prototypeToken?.texture?.src ?? actor.img,
    profile,
    attributes: blankAttributes(actor), items: [],
    perksFlaws: true                        // a different character: no perks or flaws yet
  };
  // Once forms have token settings of their own, a new one starts from Main's.
  const mainLook = forms.find(f => f.id === MAIN_FORM_ID)?.token;
  if ( mainLook ) entry.token = foundry.utils.deepClone(mainLook);
  forms.push(entry);

  await writeForms(actor, forms, activeFormId(actor));
  if ( doSwitch ) await switchToForm(actor, id);
  return id;
}

/**
 * The id of the alternate form LINKED to a given Alternate Form feat — by the feat's
 * stored `flags.openlegend.formId`, falling back to a form whose `featId` matches the
 * feat's id. Null if none.
 * @param {Actor} actor
 * @param {Item} feat
 * @returns {string|null}
 */
export function formIdForFeat(actor, feat) {
  const direct = feat?.flags?.openlegend?.formId;
  if ( direct ) return direct;
  const byFeat = (actor?.flags?.openlegend?.forms ?? []).find(f => f.featId && (f.featId === feat?.id));
  return byFeat?.id ?? null;
}

/**
 * Remove an item (by id) from EVERY stored form's serialized items, so a feat/action
 * deleted from the live actor doesn't get resurrected by a later form switch (keepId
 * recreation). No-op when no forms are stored.
 * @param {Actor} actor
 * @param {string} itemId
 * @returns {Promise<void>}
 */
export async function removeItemFromStoredForms(actor, itemId) {
  const stored = actor?.flags?.openlegend?.forms;
  if ( !itemId || !Array.isArray(stored) || !stored.length ) return;
  let changed = false;
  const next = stored.map(f => {
    const items = (f.items ?? []).filter(i => i._id !== itemId);
    if ( items.length !== (f.items ?? []).length ) changed = true;
    return { ...f, items };
  });
  if ( changed ) await actor.update({ "flags.openlegend.forms": next });
}

/**
 * Delete a single alternate form (by id). Main cannot be deleted. If the deleted form
 * is the active one, revert to Main first so the live actor isn't left as that form.
 * When the LAST alternate form is removed, also clear the now-empty forms flags so the
 * bar disappears cleanly. Other forms and ALL feats are left untouched.
 * @param {Actor} actor
 * @param {string} formId
 * @returns {Promise<boolean>}
 */
export async function deleteForm(actor, formId) {
  if ( formId === MAIN_FORM_ID ) {
    ui.notifications?.warn("The Main Character form can't be deleted.");
    return false;
  }
  if ( !game.user?.isGM && !actor.isOwner ) return false;

  if ( activeFormId(actor) === formId ) await switchToForm(actor, MAIN_FORM_ID);

  const remaining = getForms(actor).filter(f => f.id !== formId);
  const stillHasAlternate = remaining.some(f => f.id !== MAIN_FORM_ID);
  if ( stillHasAlternate ) {
    await writeForms(actor, remaining, activeFormId(actor));
  } else {
    // No alternate forms left — drop the flags entirely (clean slate, bar hides).
    await actor.update({ "flags.openlegend.-=forms": null, "flags.openlegend.-=activeForm": null });
  }
  actor.sheet?.render(false);
  return true;
}

/**
 * Rename a form. An alternate form's name is its tab label, the name its sheet
 * shows in place of the actor's, and the name its token carries; so when the
 * ACTIVE alternate form is renamed, the token is renamed with it. (Main's name
 * here is only its tab label: the character's own name is the actor's.) An empty
 * name is ignored.
 * @param {Actor} actor
 * @param {string} formId
 * @param {string} name
 */
export async function renameForm(actor, formId, name) {
  if ( !game.user?.isGM && !actor.isOwner ) return;
  const forms = getForms(actor);
  const f = forms.find(x => x.id === formId);
  const next = String(name || "").trim();
  if ( !f || !next || (next === f.name) ) return;
  f.name = next;
  await writeForms(actor, forms, activeFormId(actor));
  if ( (formId !== MAIN_FORM_ID) && (formId === activeFormId(actor)) ) {
    await applyFormToToken(actor, { image: false, notify: false });
  }
}

/** The tier (1 or 2) of a form; Main has no tier (returns 0). */
export function formTier(form) {
  if ( !form || (form.id === MAIN_FORM_ID) ) return 0;
  return Math.max(1, Math.min(2, Math.floor(Number(form.tier) || 1)));
}

/**
 * Set an alternate form's tier (1 or 2). Main has no tier. Captures the current form
 * first so a tier change while editing the form doesn't lose unsaved edits. The tier
 * is 1:1 with the linked Alternate Form feat's purchased tier, so it's synced back
 * onto the feat — the LIVE item when present, and the feat's serialized copy in any
 * stored form snapshot (the feat lives on Main's items, so while an alternate form
 * is loaded it only exists serialized).
 * @param {Actor} actor
 * @param {string} formId
 * @param {number} tier
 */
export async function setFormTier(actor, formId, tier) {
  if ( formId === MAIN_FORM_ID ) return;
  if ( !game.user?.isGM && !actor.isOwner ) return;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  if ( !f ) return;
  f.tier = Math.max(1, Math.min(2, Math.floor(Number(tier) || 1)));

  // Mirror the tier onto the linked feat's serialized copies BEFORE persisting.
  if ( f.featId ) {
    for ( const fm of forms ) {
      const it = (fm.items ?? []).find(i => i._id === f.featId);
      if ( it ) foundry.utils.setProperty(it, "system.purchasedTier", f.tier);
    }
  }
  await writeForms(actor, forms, activeFormId(actor));

  // Mirror onto the live feat item (present while Main is loaded). Guarded so the
  // feat-raise/lower path — which already wrote the feat and then calls here — no-ops.
  const live = f.featId ? actor.items.get(f.featId) : null;
  if ( live && (Number(live.system?.purchasedTier) !== f.tier) ) {
    await live.update({ "system.purchasedTier": f.tier });
  }
  actor.sheet?.render(false);
}

/**
 * The PORTRAIT the sheet should display for the active form: the form's own stored
 * `img` for an alternate form, the actor's img for Main (and as fallback). Never
 * written to `actor.img` — the actor's portrait/sidebar identity stays the Main one.
 * @param {Actor} actor
 * @returns {string}
 */
export function activeFormImage(actor) {
  const forms = getForms(actor);
  const f = forms.find(x => x.id === activeFormId(actor)) ?? forms[0];
  if ( !f || (f.id === MAIN_FORM_ID) ) return actor.img;
  return f.img || actor.img;
}

/**
 * Set the PORTRAIT image for a specific form (edited via the sheet portrait while
 * that form is active). Captures the current form first so concurrent attribute/feat
 * edits aren't lost. Main's portrait is actor.img (edited via core editImage), not here.
 * @param {Actor} actor
 * @param {string} formId
 * @param {string} src
 */
export async function setFormImage(actor, formId, src) {
  if ( formId === MAIN_FORM_ID ) return;
  if ( !game.user?.isGM && !actor.isOwner ) return;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  if ( !f || !src ) return;
  f.img = src;
  await writeForms(actor, forms, activeFormId(actor));
  actor.sheet?.render(false);
}

/**
 * The active form's stored token image (defaults to the actor's portrait).
 * @param {Actor} actor
 * @returns {string}
 */
export function activeTokenImage(actor) {
  const forms = getForms(actor);
  const f = forms.find(x => x.id === activeFormId(actor)) ?? forms[0];
  return f?.tokenImg || f?.img || actor.img;
}

/**
 * Set the token image for a specific form (its own picker on the sheet). Captures the
 * current form first so concurrent attribute/feat edits aren't lost.
 * @param {Actor} actor
 * @param {string} formId
 * @param {string} src
 */
export async function setFormTokenImage(actor, formId, src) {
  if ( !game.user?.isGM && !actor.isOwner ) return;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  if ( !f ) return;
  f.tokenImg = src || f.tokenImg;
  await writeForms(actor, forms, activeFormId(actor));
  actor.sheet?.render(false);
}

/** How a token image can be fitted to the token's size (core's TextureData modes). */
export const TOKEN_FIT_MODES = ["fill", "contain", "cover", "width", "height"];

/**
 * Whether tokens have a Z size (`depth`, beside `width` = X and `height` = Y).
 * Foundry added it in v14; before that there is nothing to set.
 * @returns {boolean}
 */
export function tokenHasDepth() {
  return !!CONFIG.Token?.documentClass?.schema?.fields?.depth;
}

/**
 * A form's token settings, tidied: every key present and within what a token
 * accepts. Anything missing or unusable falls back to a new token's default.
 * The size is the token's X (`width`), Y (`height`) and Z (`depth`) in grid
 * spaces, as on Foundry's token configuration.
 * @param {object} [look]
 * @returns {{width:number, height:number, depth:number, fit:string, anchorX:number,
 *            anchorY:number, scale:number, mirrorX:boolean, mirrorY:boolean, alpha:number}}
 */
export function normalizeTokenLook(look = {}) {
  const num = (value, fallback) => {
    if ( (value === "") || (value === null) || (value === undefined) ) return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const size = value => {
    const n = num(value, 1);
    return (n > 0) ? Math.round(n * 100) / 100 : 1;      // a token's size must be positive
  };
  return {
    width: size(look.width),
    height: size(look.height),
    depth: Math.round(Math.max(0, num(look.depth, 1)) * 100) / 100,   // may be 0, unlike X and Y
    fit: TOKEN_FIT_MODES.includes(look.fit) ? look.fit : "contain",
    anchorX: num(look.anchorX, 0.5),
    anchorY: num(look.anchorY, 0.5),
    scale: clamp(Math.abs(num(look.scale, 1)) || 1, 0.2, 3),
    mirrorX: !!look.mirrorX,
    mirrorY: !!look.mirrorY,
    alpha: clamp(num(look.alpha, 1), 0, 1)
  };
}

/**
 * Read the same settings off a token (a placed TokenDocument or a prototype
 * token). A token stores scale and mirroring together, as a signed scale per axis.
 * @param {TokenDocument|PrototypeToken} token
 * @returns {object}  See {@link normalizeTokenLook}.
 */
export function tokenLookOf(token) {
  const texture = token?.texture ?? {};
  const scaleX = Number(texture.scaleX ?? 1);
  const scaleY = Number(texture.scaleY ?? 1);
  return normalizeTokenLook({
    width: token?.width, height: token?.height, depth: token?.depth,
    fit: texture.fit, anchorX: texture.anchorX, anchorY: texture.anchorY,
    scale: Math.abs(scaleX), mirrorX: scaleX < 0, mirrorY: scaleY < 0,
    alpha: token?.alpha
  });
}

/** The token whose look stands for "what this actor's token looks like now". */
function referenceToken(actor) {
  return (actor.isToken && actor.token) ? actor.token : actor.prototypeToken;
}

/**
 * The token settings to show for a form: its own once saved, else Main's, else
 * what the actor's token looks like now (forms share one look until told apart).
 * @param {Actor} actor
 * @param {string} formId
 * @returns {object}  See {@link normalizeTokenLook}.
 */
export function formTokenLook(actor, formId) {
  const forms = getForms(actor);
  const look = forms.find(f => f.id === formId)?.token ?? forms.find(f => f.id === MAIN_FORM_ID)?.token;
  const current = tokenLookOf(referenceToken(actor));
  // Settings saved before a key existed (the Z size) show the token's own value for it.
  return look ? normalizeTokenLook({ ...current, ...look }) : current;
}

/**
 * The changes that give one token a form's look.
 * @param {object} look       The form's `token` settings.
 * @param {string} [prefix]   Path prefix of the keys ("prototypeToken." on an actor update).
 * @returns {object}          Flat update data.
 */
export function tokenLookChanges(look, prefix = "") {
  const l = normalizeTokenLook(look);
  const changes = {
    [`${prefix}width`]: l.width,
    [`${prefix}height`]: l.height,
    [`${prefix}texture.fit`]: l.fit,
    [`${prefix}texture.anchorX`]: l.anchorX,
    [`${prefix}texture.anchorY`]: l.anchorY,
    [`${prefix}texture.scaleX`]: l.scale * (l.mirrorX ? -1 : 1),
    [`${prefix}texture.scaleY`]: l.scale * (l.mirrorY ? -1 : 1),
    [`${prefix}alpha`]: l.alpha
  };
  // The Z size only where tokens have one, and only once the form has been given
  // one: settings saved before leave the token's own.
  if ( tokenHasDepth() && (look?.depth !== undefined) && (look?.depth !== null) ) {
    changes[`${prefix}depth`] = l.depth;
  }
  return changes;
}

/**
 * Save a form's own token settings. Until this is first used every form shares
 * the look the token happens to have, and nothing stores it; so the first save
 * also gives every OTHER form that look as its own, or transforming back would
 * leave the token looking like the form just edited. When the form is the one
 * the actor is in, its token takes the new look at once.
 * @param {Actor} actor
 * @param {string} formId
 * @param {object} look   See {@link normalizeTokenLook}.
 * @returns {Promise<boolean>}
 */
export async function setFormTokenLook(actor, formId, look) {
  if ( !game.user?.isGM && !actor.isOwner ) {
    ui.notifications?.warn("You don't have permission to change this actor's token.");
    return false;
  }
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const form = forms.find(f => f.id === formId);
  if ( !form ) return false;
  const current = tokenLookOf(referenceToken(actor));
  const shared = forms.find(f => f.id === MAIN_FORM_ID)?.token ?? current;
  for ( const other of forms ) {
    if ( !other.token ) other.token = foundry.utils.deepClone(shared);
    // The same for one setting added later: forms saved before there was a Z size
    // all share the token's, and need it as their own before one of them changes it.
    if ( (other.token.depth === undefined) || (other.token.depth === null) ) other.token.depth = current.depth;
  }
  form.token = normalizeTokenLook(look);
  await writeForms(actor, forms, activeFormId(actor));
  if ( formId === activeFormId(actor) ) {
    await applyFormToToken(actor, { image: false, name: false, notify: false });
  }
  actor.sheet?.render(false);
  return true;
}

/**
 * Token flag: the name a token had before an alternate form renamed it, so going
 * back to the Main form gives it that name again (a token is often not named
 * after its actor: "Captain", or "Goblin (3)").
 */
const MAIN_TOKEN_NAME_FLAG = "mainTokenName";

/**
 * The changes that give one token (a placed TokenDocument, or the actor's
 * prototype token) the name of a form: an alternate form's own name, remembering
 * what the token was called before; for Main, the remembered name back. A token no
 * alternate form has renamed is left alone on Main, whatever it is called.
 * @param {TokenDocument|PrototypeToken} token
 * @param {object} form       The form entry.
 * @param {string} [prefix]   Path prefix of the keys ("prototypeToken." on an actor update).
 * @returns {object}          Flat update data; empty when there is nothing to change.
 */
function tokenNameChanges(token, form, prefix = "") {
  const remembered = token?.flags?.openlegend?.[MAIN_TOKEN_NAME_FLAG];
  const hasRemembered = (typeof remembered === "string") && (remembered !== "");
  const changes = {};
  if ( form.id === MAIN_FORM_ID ) {
    if ( !hasRemembered ) return changes;
    changes[`${prefix}name`] = remembered;
    changes[`${prefix}flags.openlegend.-=${MAIN_TOKEN_NAME_FLAG}`] = null;
    return changes;
  }
  const name = String(form.name ?? "").trim();
  if ( !name ) return changes;
  if ( token.name === name ) return changes;
  changes[`${prefix}name`] = name;
  // Only the first alternate form remembers: from then on the token's name is a
  // form's, not the character's.
  if ( !hasRemembered ) changes[`${prefix}flags.openlegend.${MAIN_TOKEN_NAME_FLAG}`] = token.name;
  return changes;
}

/**
 * Make the actor's token look like a form: push the form's token image, its name
 * and its token settings (size, image fit, anchor, scale, mirroring, opacity —
 * once the form has any) onto the placed token(s) on the current scene AND the
 * prototype token (so tokens placed later match too). Runs on every form switch,
 * and from the sheet's "Apply to token" button. Defaults to the ACTIVE form; pass
 * formId for another (the sheet passes the previewed form while one is displayed).
 *
 * A token wearing a BORROWED shape (the Shapeshift boon) keeps that shape's image
 * and settings: the form's go to the look the token remembers as its own
 * ({@link BORROWED_LOOK_FLAG}) and show once the Shapeshift ends. Only its name
 * follows the form straight away.
 * @param {Actor} actor
 * @param {object} [opts]
 * @param {string|null} [opts.formId]
 * @param {boolean} [opts.image=true]   Apply the form's token image.
 * @param {boolean} [opts.name=true]    Apply the form's name (see {@link tokenNameChanges}).
 * @param {boolean} [opts.look=true]    Apply the form's token settings (see {@link setFormTokenLook}).
 * @param {boolean} [opts.notify=true]  Say what was updated.
 * @returns {Promise<boolean>}
 */
export async function applyFormToToken(actor, { formId = null, image = true, name = true, look = true, notify = true } = {}) {
  if ( !game.user?.isGM && !actor.isOwner ) {
    ui.notifications?.warn("You don't have permission to change this actor's token.");
    return false;
  }
  const forms = getForms(actor);
  const form = forms.find(f => f.id === (formId ?? activeFormId(actor))) ?? forms[0];
  if ( !form ) return false;
  const src = image ? (form.tokenImg || form.img || actor.img) : null;
  const hasLook = look && !!form.token;

  // Prototype token (future placements).
  const proto = {
    ...(name ? tokenNameChanges(actor.prototypeToken, form, "prototypeToken.") : {}),
    ...(hasLook ? tokenLookChanges(form.token, "prototypeToken.") : {})
  };
  if ( src ) proto["prototypeToken.texture.src"] = src;
  if ( !foundry.utils.isEmpty(proto) ) await actor.update(proto);

  // Placed token documents on the active scene.
  const tokens = (actor.getActiveTokens?.(true, true) ?? [])
    .filter(t => t.parent === canvas?.scene);
  let borrowed = 0;
  for ( const t of tokens ) {
    const changes = name ? tokenNameChanges(t, form) : {};
    const remembered = t.flags?.openlegend?.[BORROWED_LOOK_FLAG];
    if ( remembered ) {
      // The token wears a borrowed shape (Shapeshift) and keeps it. The form's
      // image and settings become the look it remembers as its own, the one it
      // gets back when the Shapeshift ends. Its name is not borrowed: it follows
      // the form at once, as always.
      const own = hasLook ? normalizeTokenLook({ ...remembered, ...form.token }) : {};
      if ( src ) own.src = src;
      if ( !foundry.utils.isEmpty(own) ) changes[`flags.openlegend.${BORROWED_LOOK_FLAG}`] = own;
      borrowed++;
    } else {
      if ( hasLook ) Object.assign(changes, tokenLookChanges(form.token));
      if ( src ) changes["texture.src"] = src;
    }
    if ( !foundry.utils.isEmpty(changes) ) await t.update(changes);
  }

  if ( notify ) {
    if ( borrowed ) {
      const shape = actor.system?.shapeshift?.formName || "the borrowed shape";
      ui.notifications?.info(`${actor.name} is shapeshifted: its token keeps the look of ${shape}, and takes ${form.name}'s when the Shapeshift ends.`);
    } else {
      ui.notifications?.info(tokens.length
        ? `Updated ${tokens.length} token${tokens.length === 1 ? "" : "s"} to ${form.name}.`
        : `Prototype token updated to ${form.name} (no token on this scene).`);
    }
  }
  return true;
}

/**
 * Write a PATCH into a stored form entry (dotted keys ok, e.g.
 * "attributes.agility.value" or "profile.speed") WITHOUT touching the live
 * actor's own data. The active form is captured first so live edits aren't
 * lost. This is how the sheet's editable form preview persists field edits.
 * @param {Actor} actor
 * @param {string} formId
 * @param {object} patch
 */
export async function updateStoredForm(actor, formId, patch) {
  if ( !game.user?.isGM && !actor.isOwner ) return;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  if ( !f || foundry.utils.isEmpty(patch ?? {}) ) return;
  foundry.utils.mergeObject(f, patch, { performDeletions: true });
  await writeForms(actor, forms, activeFormId(actor));
  actor.sheet?.render(false);
}

/**
 * Add a serialized item (feat/action) to a stored form's snapshot, assigning a
 * fresh _id (snapshot ids must be unique — they're recreated with keepId on a
 * real switch). Returns the new id, or null.
 * @param {Actor} actor
 * @param {string} formId
 * @param {object} itemData
 * @returns {Promise<string|null>}
 */
export async function addItemToForm(actor, formId, itemData) {
  if ( !game.user?.isGM && !actor.isOwner ) return null;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  if ( !f || !itemData ) return null;
  const data = foundry.utils.deepClone(itemData);
  data._id = foundry.utils.randomID();
  f.items = [...(f.items ?? []), data];
  await writeForms(actor, forms, activeFormId(actor));
  actor.sheet?.render(false);
  return data._id;
}

/**
 * Merge CHANGES (dotted keys ok) into one serialized item inside a stored form's
 * snapshot. Used by the preview's feat tier steppers and the patched item sheets.
 * @param {Actor} actor
 * @param {string} formId
 * @param {string} itemId
 * @param {object} changes
 */
export async function updateItemInForm(actor, formId, itemId, changes) {
  if ( !game.user?.isGM && !actor.isOwner ) return;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  const item = (f?.items ?? []).find(i => i._id === itemId);
  if ( !item || foundry.utils.isEmpty(changes ?? {}) ) return;
  const clean = { ...changes };
  delete clean._id;
  foundry.utils.mergeObject(item, clean, { performDeletions: true });
  await writeForms(actor, forms, activeFormId(actor));
  actor.sheet?.render(false);
}

/**
 * Remove one serialized item from a stored form's snapshot.
 * @param {Actor} actor
 * @param {string} formId
 * @param {string} itemId
 */
export async function removeItemFromForm(actor, formId, itemId) {
  if ( !game.user?.isGM && !actor.isOwner ) return;
  let forms = getForms(actor);
  forms = captureInto(forms, actor, activeFormId(actor));
  const f = forms.find(x => x.id === formId);
  if ( !f ) return;
  f.items = (f.items ?? []).filter(i => i._id !== itemId);
  await writeForms(actor, forms, activeFormId(actor));
  actor.sheet?.render(false);
}

/**
 * Build an EPHEMERAL, fully-prepared Actor showing what the actor WOULD look like
 * in the given form, WITHOUT touching the real actor. The form's attributes,
 * profile (archetype / base speed) and its feat, action, perk and flaw items are
 * laid over a clone; shared data (inventory, name, portrait) comes through unchanged.
 * The clone belongs to no collection — it cannot be updated and is never the
 * document combat resolution reads, so viewing a form this way has ZERO effect
 * on defenses, rolls, or anything else. The sheet renders from it while a form
 * tab is being viewed/edited; edits persist via the updateStoredForm/
 * addItemToForm/updateItemInForm/removeItemFromForm write-through helpers.
 * @param {Actor} actor
 * @param {object} form   A form entry from {@link getForms}.
 * @returns {Actor|null}
 */
export function previewActorForForm(actor, form) {
  if ( !form ) return null;
  // A form not yet given its own perks and flaws (see ensureFormPerksFlaws, which
  // needs write access) shows the actor's, which is what it will be given.
  const shared = form.perksFlaws ? [] : PERK_FLAW_TYPES;
  const items = actor.items
    .filter(i => !isFormOwned(i) || shared.includes(i.type))
    .map(i => i.toObject())
    .concat(foundry.utils.deepClone(form.items ?? []));
  const updates = { items };
  for ( const [key, a] of Object.entries(form.attributes ?? {}) ) {
    updates[`system.attributes.${key}.value`] = Number(a?.value ?? 0);
  }
  const profile = form.profile ?? {};
  if ( profile.archetype !== undefined ) updates["system.archetype"] = profile.archetype;
  if ( profile.speed !== undefined ) updates["system.speed.value"] = Number(profile.speed) || 0;
  Object.assign(updates, speedModeUpdates(actor, profile));
  if ( storesFormStats(actor) ) {            // an NPC form's own max HP and defenses
    const hpMax = formHpMax(form);
    if ( hpMax !== null ) updates["system.health.max"] = hpMax;
    for ( const [key, value] of Object.entries(formDefenses(form) ?? {}) ) {
      updates[`system.defenses.${key}.value`] = value;
    }
  }
  const clone = actor.clone(updates, { keepId: true });

  // Show the HP this form would have after a real transform: the same
  // damage-carry math as switchToForm, against the clone's derived max.
  const { damage, lethal } = damageStateOf(actor);
  const maxBase = Number(clone.system?.health?.maxBase ?? clone.system?.health?.max ?? 0);
  const carriedLethal = Math.min(lethal, maxBase);
  const newMax = Math.max(0, maxBase - carriedLethal);
  clone.updateSource({
    "system.health.value": Math.max(1, newMax - damage),
    "system.health.lethal": carriedLethal
  });
  clone.prepareData();
  return clone;
}

/**
 * The attribute- and feat-point ALLOWANCES for an alternate form, derived from the
 * MAIN form's level budget and the form's tier (SRD: Alternate Form):
 *   Tier 1 — ⌈main attribute points ÷ 2⌉, and 3 feat points.
 *   Tier 2 — same attribute points as main, and (main feat points − 3).
 * Main's allowances mirror what the Main sheet itself shows: characters budget by XP
 * (budgetForXp — points for EVERY XP, not only at level breakpoints), while actors
 * without XP (NPCs) budget by level (budgetForLevel). Returns null for the Main form
 * (it uses its own budget, not a derived one).
 * @param {Actor} actor
 * @param {object} form   A form entry from {@link getForms}.
 * @returns {{attributePoints:number, featPoints:number, tier:number}|null}
 */
export function formBudget(actor, form) {
  const tier = formTier(form);
  if ( !tier ) return null;                       // Main — no derived budget
  const cfg = CONFIG.OPENLEGEND ?? {};
  const byXp = (actor.type === "character") && cfg.budgetForXp && (actor.system?.xp !== undefined);
  const main = byXp
    ? cfg.budgetForXp(actor.system.xp)
    : (cfg.budgetForLevel
        ? cfg.budgetForLevel(Number(actor.system?.level ?? 1))
        : { attributePoints: 0, featPoints: 0 });
  if ( tier >= 2 ) {
    return { tier, attributePoints: main.attributePoints, featPoints: Math.max(0, main.featPoints - 3) };
  }
  return { tier, attributePoints: Math.ceil(main.attributePoints / 2), featPoints: 3 };
}
